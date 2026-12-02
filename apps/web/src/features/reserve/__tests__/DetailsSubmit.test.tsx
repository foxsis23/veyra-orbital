import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReservationCreatedDTO } from "@veyra/shared";
import { domAnimation, LazyMotion } from "motion/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../../../lib/api";
import type { FlowState } from "../flowReducer";
import { STORAGE_KEY } from "../persistence";
import { ReservePage } from "../ReservePage";
import { MISSION_OPEN, MISSIONS } from "./fixtures";

vi.mock("../../../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/api")>();
  return {
    ...actual,
    api: { ...actual.api, getMissions: vi.fn(), createReservation: vi.fn(), ping: vi.fn() },
  };
});

const getMissions = vi.mocked(api.getMissions);
const createReservation = vi.mocked(api.createReservation);

const KEY = "0d7c8e3a-5b1f-4c2e-9a6d-3f8b2e1c4a70";
const ADA = { fullName: "Ada Lovelace", dateOfBirth: "1990-12-10" };
const CONTACT = {
  email: "ada@example.com",
  phone: "+442079460958",
  country: "GB",
  consent: true as const,
};
const CREATED: ReservationCreatedDTO = {
  reference: "VO-31-ABC234",
  missionCode: "VO-031",
  cabin: "orbit",
  departureDate: "2031-01-18",
};

type Persisted = Pick<
  FlowState,
  "step" | "missionId" | "cabin" | "guests" | "contact" | "idempotencyKey"
>;

function seed(overrides: Partial<Persisted>) {
  const state: Persisted = {
    step: 2,
    missionId: MISSION_OPEN.id,
    cabin: "orbit",
    guests: [],
    contact: {},
    idempotencyKey: KEY,
    ...overrides,
  };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state }));
}

function seedReview() {
  seed({ step: 3, guests: [ADA], contact: CONTACT });
}

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: "/reserve", element: <ReservePage /> },
      { path: "/", element: <p>Home</p> },
    ],
    { initialEntries: ["/reserve"] },
  );
  render(
    <LazyMotion features={domAnimation} strict>
      <RouterProvider router={router} />
    </LazyMotion>,
  );
  return router;
}

const change = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });

async function detailsForm() {
  return screen.findByRole("form", { name: /who is travelling/i });
}

function guestGroup(n: number) {
  return screen.getByRole("group", { name: new RegExp(`guest ${n}`, "i") });
}

function fillLeadGuest() {
  const guest = guestGroup(1);
  change(within(guest).getByLabelText(/full name/i), ADA.fullName);
  change(within(guest).getByLabelText(/date of birth/i), ADA.dateOfBirth);
  change(screen.getByLabelText(/^email/i), CONTACT.email);
  change(screen.getByLabelText(/^phone/i), "+44 20 7946 0958");
  fireEvent.change(screen.getByLabelText(/^country/i), { target: { value: "GB" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /i agree/i }));
}

function continueButton() {
  return screen.getByRole("button", { name: /^continue/i });
}

async function confirmButton() {
  return screen.findByRole("button", { name: /confirm reservation/i });
}

beforeEach(() => {
  sessionStorage.clear();
  getMissions.mockReset();
  getMissions.mockResolvedValue(MISSIONS);
  createReservation.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
});

describe("Reserve flow: guest details", () => {
  it("shows field errors for empty submit", async () => {
    seed({});
    renderPage();
    await detailsForm();
    fireEvent.click(continueButton());

    const name = within(guestGroup(1)).getByLabelText(/full name/i);
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAccessibleDescription(/enter at least 2 characters/i);
    expect(name).toHaveFocus();
    expect(screen.getByLabelText(/^email/i)).toHaveAccessibleDescription(/valid email address/i);
    expect(screen.getByLabelText(/^phone/i)).toHaveAccessibleDescription(/valid phone number/i);
    expect(screen.getByLabelText(/^country/i)).toHaveAccessibleDescription(/select your country/i);
    expect(screen.getByRole("checkbox", { name: /i agree/i })).toHaveAccessibleDescription(
      /please confirm/i,
    );
    // Still on the details step.
    expect(screen.getByRole("form", { name: /who is travelling/i })).toBeInTheDocument();
  });

  it("applies the age-at-departure rule client-side", async () => {
    seed({});
    renderPage();
    await detailsForm();
    fillLeadGuest();
    change(within(guestGroup(1)).getByLabelText(/date of birth/i), "2014-01-01");
    fireEvent.click(continueButton());

    const dob = within(guestGroup(1)).getByLabelText(/date of birth/i);
    await waitFor(() => expect(dob).toHaveAttribute("aria-invalid", "true"));
    expect(dob).toHaveAccessibleDescription(/18-80 years old at departure/i);
    expect(dob).toHaveFocus();
  });

  it("adds second guest block", async () => {
    seed({});
    renderPage();
    await detailsForm();
    expect(screen.queryByRole("group", { name: /guest 2/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /2 guests/i }));
    const second = guestGroup(2);
    change(within(second).getByLabelText(/full name/i), "Charles Babbage");

    // Removing guest 2 drops its values.
    fireEvent.click(screen.getByRole("radio", { name: /1 guest/i }));
    expect(screen.queryByRole("group", { name: /guest 2/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /2 guests/i }));
    expect(within(guestGroup(2)).getByLabelText(/full name/i)).toHaveValue("");
  });

  it("keeps typed input across a refresh", async () => {
    seed({});
    renderPage();
    await detailsForm();
    change(within(guestGroup(1)).getByLabelText(/full name/i), "Ada Lovelace");
    await waitFor(() => expect(sessionStorage.getItem(STORAGE_KEY)).toContain("Ada Lovelace"));

    // A refresh straight after typing (before the debounce) still keeps it.
    change(screen.getByLabelText(/^email/i), "ada@example.com");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(sessionStorage.getItem(STORAGE_KEY)).toContain("ada@example.com");
  });

  it("continues to a review of every choice, then submits them", async () => {
    seed({});
    createReservation.mockResolvedValue(CREATED);
    renderPage();
    await detailsForm();
    fillLeadGuest();
    change(screen.getByLabelText(/^notes/i), "Window seat, please.");
    fireEvent.click(continueButton());

    const review = await screen.findByRole("region", { name: /review and confirm/i });
    expect(review).toHaveTextContent("VO-031");
    expect(review).toHaveTextContent("18 January 2031");
    expect(review).toHaveTextContent("Orbit");
    expect(review).toHaveTextContent("Ada Lovelace");
    expect(review).toHaveTextContent("10 December 1990");
    expect(review).toHaveTextContent("ada@example.com");
    expect(review).toHaveTextContent("United Kingdom");
    expect(review).toHaveTextContent("Window seat, please.");

    fireEvent.click(await confirmButton());
    await screen.findByText(CREATED.reference);
    expect(createReservation).toHaveBeenCalledWith(
      {
        missionId: MISSION_OPEN.id,
        cabin: "orbit",
        guests: [ADA],
        contact: { ...CONTACT, notes: "Window seat, please." },
        website: "",
      },
      KEY,
    );
  });

  it("edit links jump back to the relevant step", async () => {
    seedReview();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /edit cabin/i }));
    expect(
      await screen.findByRole("radiogroup", { name: /choose your cabin/i }),
    ).toBeInTheDocument();
  });
});

describe("Reserve flow: submission", () => {
  it("success shows reference VO-31-…", async () => {
    seedReview();
    createReservation.mockResolvedValue(CREATED);
    renderPage();
    fireEvent.click(await confirmButton());

    const reference = await screen.findByText(/^VO-31-[A-Z2-9]{6}$/);
    expect(reference).toHaveTextContent("VO-31-ABC234");
    const confirmation = screen.getByRole("region", { name: /reservation received/i });
    expect(confirmation).toHaveTextContent("VO-031");
    expect(confirmation).toHaveTextContent("18 January 2031");
    expect(confirmation).toHaveTextContent("Orbit");
    expect(within(confirmation).getByRole("link", { name: /return home/i })).toHaveAttribute(
      "href",
      "/",
    );
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    // No emails are sent: the copy promises a concierge call, not a confirmation email.
    expect(confirmation).not.toHaveTextContent(/on its way/i);
    expect(confirmation).toHaveTextContent(
      "Our concierge will contact you at ada@example.com within two working days",
    );
  });

  it("fresh mount after success gets a new idempotency key", async () => {
    seedReview();
    createReservation.mockResolvedValue(CREATED);
    renderPage();
    fireEvent.click(await confirmButton());
    await screen.findByText(CREATED.reference);
    expect(createReservation.mock.calls[0]?.[1]).toBe(KEY);
    cleanup();

    renderPage();
    await screen.findByRole("radiogroup", { name: /choose your departure/i });
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as {
      state: { idempotencyKey: string; guests: unknown[] };
    } | null;
    expect(saved?.state.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(saved?.state.idempotencyKey).not.toBe(KEY);
    expect(saved?.state.guests).toEqual([]);
  });

  it("cannot double submit", async () => {
    seedReview();
    createReservation.mockReturnValue(new Promise(() => undefined));
    renderPage();
    const button = await confirmButton();
    // Both clicks land before React re-renders the disabled button.
    act(() => {
      button.click();
      button.click();
    });
    expect(createReservation).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
  });

  it("shows mission-control message after 2s", async () => {
    seedReview();
    createReservation.mockReturnValue(new Promise(() => undefined));
    renderPage();
    const button = await confirmButton();

    vi.useFakeTimers();
    fireEvent.click(button);
    const status = screen.getByRole("status", { name: /submission status/i });
    expect(status).toHaveTextContent(/sending your reservation/i);
    act(() => vi.advanceTimersByTime(1999));
    expect(status).not.toHaveTextContent(/connecting to mission control/i);
    act(() => vi.advanceTimersByTime(1));
    expect(status).toHaveTextContent("Connecting to mission control…");
  });

  it("keeps input and shows retry on network error", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(0, "NETWORK", "We couldn't reach mission control. Check your connection."),
    );
    renderPage();
    fireEvent.click(await confirmButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/couldn't reach mission control/i);
    expect(within(alert).getByRole("button", { name: /retry/i })).toBeEnabled();
    expect(screen.getByRole("region", { name: /review and confirm/i })).toHaveTextContent(
      "Ada Lovelace",
    );

    fireEvent.click(screen.getByRole("button", { name: /edit guests/i }));
    await detailsForm();
    expect(within(guestGroup(1)).getByLabelText(/full name/i)).toHaveValue("Ada Lovelace");
    expect(screen.getByLabelText(/^email/i)).toHaveValue("ada@example.com");
  });

  it("retry reuses idempotency key", async () => {
    seedReview();
    createReservation
      .mockRejectedValueOnce(new ApiError(503, "INTERNAL", "Mission control is busy."))
      .mockResolvedValueOnce(CREATED);
    renderPage();
    fireEvent.click(await confirmButton());
    const alert = await screen.findByRole("alert");
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));

    await screen.findByText(CREATED.reference);
    expect(createReservation).toHaveBeenCalledTimes(2);
    expect(createReservation.mock.calls[0]?.[1]).toBe(KEY);
    expect(createReservation.mock.calls[1]?.[1]).toBe(KEY);
  });

  it("asks the visitor to wait when rate limited", async () => {
    seedReview();
    createReservation.mockRejectedValue(new ApiError(429, "RATE_LIMITED", "Too many requests"));
    renderPage();
    fireEvent.click(await confirmButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Too many attempts — please wait a minute");
    expect(within(alert).getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("maps server 422 fields onto inputs", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(422, "INVALID", "Please check the highlighted fields.", {
        "contact.email": "This address cannot receive mail",
      }),
    );
    renderPage();
    fireEvent.click(await confirmButton());

    await detailsForm();
    const email = screen.getByLabelText(/^email/i);
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
    expect(email).toHaveAccessibleDescription(/cannot receive mail/i);
    expect(email).toHaveValue("ada@example.com");
    expect(email).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent(/check the highlighted fields/i);
  });

  it("maps 422 guests.0.dateOfBirth onto guest 1 DOB field", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(422, "INVALID", "Please check the highlighted fields.", {
        "guests.0.dateOfBirth": "Guests must be 18-80 years old at departure",
      }),
    );
    renderPage();
    fireEvent.click(await confirmButton());

    await detailsForm();
    const dob = within(guestGroup(1)).getByLabelText(/date of birth/i);
    await waitFor(() => expect(dob).toHaveAttribute("aria-invalid", "true"));
    expect(dob).toHaveAccessibleDescription(/18-80 years old/i);
    expect(dob).toHaveFocus();
  });

  it("maps 409 to cabin step", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(409, "SOLD_OUT", "That cabin has just sold out on this departure."),
    );
    renderPage();
    await confirmButton();
    expect(getMissions).toHaveBeenCalledTimes(1);
    fireEvent.click(await confirmButton());

    expect(
      await screen.findByRole("radiogroup", { name: /choose your cabin/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/just sold out/i);
    expect(getMissions).toHaveBeenCalledTimes(2);
  });

  it("sends the visitor back to the date step when the mission is rejected", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(422, "INVALID", "Please check the highlighted fields.", {
        missionId: "This mission does not exist",
      }),
    );
    renderPage();
    fireEvent.click(await confirmButton());
    expect(
      await screen.findByRole("radiogroup", { name: /choose your departure/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/mission does not exist/i);
  });

  it("sends the honeypot as website under a name autofill won't recognise", async () => {
    seed({});
    createReservation.mockResolvedValue(CREATED);
    renderPage();
    const form = await detailsForm();
    expect(form.querySelector('input[name="website"]')).toBeNull();
    const trap = form.querySelector<HTMLInputElement>('input[name="vo_hp"]');
    expect(trap).not.toBeNull();
    expect(trap).toHaveAttribute("tabindex", "-1");
    fillLeadGuest();
    change(trap!, "https://spam.example");
    fireEvent.click(continueButton());
    fireEvent.click(await confirmButton());
    await waitFor(() => expect(createReservation).toHaveBeenCalled());
    expect(createReservation.mock.calls[0]?.[0]).toMatchObject({ website: "https://spam.example" });
  });

  it("explains an INVALID rejection with no fields and offers Retry", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(422, "INVALID", "Please check the highlighted fields."),
    );
    renderPage();
    fireEvent.click(await confirmButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "We couldn't process this reservation. Please review your details and try again.",
    );
    expect(within(alert).getByRole("button", { name: /retry/i })).toBeInTheDocument();
  });

  it("shows server field messages that match no input on the step", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(422, "INVALID", "Please check the highlighted fields.", {
        guests: "Up to two guests per cabin",
        "contact.email": "This address cannot receive mail",
      }),
    );
    renderPage();
    fireEvent.click(await confirmButton());
    await detailsForm();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Up to two guests per cabin");
    expect(alert).not.toHaveTextContent("cannot receive mail");
    await waitFor(() =>
      expect(screen.getByLabelText(/^email/i)).toHaveAccessibleDescription(/cannot receive mail/i),
    );
  });

  it("shows unroutable field messages on the review step", async () => {
    seedReview();
    createReservation.mockRejectedValue(
      new ApiError(422, "INVALID", "Please check the highlighted fields.", {
        "payment.method": "Payment details are not accepted here",
      }),
    );
    renderPage();
    fireEvent.click(await confirmButton());
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Payment details are not accepted here");
    expect(screen.getByRole("region", { name: /review and confirm/i })).toBeInTheDocument();
  });
});
