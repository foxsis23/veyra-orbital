import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../../../lib/api";
import { createInitialState, flowReducer } from "../flowReducer";
import { STORAGE_KEY } from "../persistence";
import { ReservePage } from "../ReservePage";
import { MISSION_NO_ORBIT, MISSION_OPEN, MISSION_SOLD_OUT, MISSIONS } from "./fixtures";

vi.mock("../../../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../lib/api")>();
  return { ...actual, api: { ...actual.api, getMissions: vi.fn(), ping: vi.fn() } };
});

const getMissions = vi.mocked(api.getMissions);

function renderAt(path = "/reserve") {
  const router = createMemoryRouter([{ path: "/reserve", element: <ReservePage /> }], {
    initialEntries: [path],
  });
  render(
    <LazyMotion features={domAnimation} strict>
      <RouterProvider router={router} />
    </LazyMotion>,
  );
  return router;
}

async function missionGroup() {
  return screen.findByRole("radiogroup", { name: /choose your departure/i });
}

function nextButton() {
  return screen.getByRole("button", { name: /^continue/i });
}

async function goToCabinStep(missionLabel: RegExp) {
  fireEvent.click(within(await missionGroup()).getByRole("radio", { name: missionLabel }));
  fireEvent.click(nextButton());
  return screen.findByRole("radiogroup", { name: /choose your cabin/i });
}

beforeEach(() => {
  sessionStorage.clear();
  getMissions.mockReset();
  getMissions.mockResolvedValue(MISSIONS);
});

afterEach(() => {
  sessionStorage.clear();
});

describe("Reserve flow: mission and cabin", () => {
  it("missions loading shows skeleton, failure shows retry", async () => {
    let reject: (error: unknown) => void = () => undefined;
    getMissions.mockReturnValueOnce(
      new Promise((_, r) => {
        reject = r;
      }),
    );
    renderAt();
    expect(screen.getByRole("status", { name: /loading departures/i })).toBeInTheDocument();

    await act(async () => reject(new ApiError(500, "INTERNAL", "We couldn't reach mission control.")));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/couldn't reach mission control/i);

    fireEvent.click(within(alert).getByRole("button", { name: /try again/i }));
    expect(await missionGroup()).toBeInTheDocument();
    expect(getMissions).toHaveBeenCalledTimes(2);
  });

  it('sold-out missions rendered disabled with "Fully booked"', async () => {
    renderAt();
    const group = await missionGroup();
    const soldOut = within(group).getByRole("radio", { name: /14 June 2031/ });
    expect(soldOut).toBeDisabled();
    expect(soldOut).toHaveAccessibleName(/fully booked/i);
    expect(within(group).getByRole("radio", { name: /18 January 2031/ })).toBeEnabled();
  });

  it("formats departures and prices", async () => {
    renderAt();
    const open = within(await missionGroup()).getByRole("radio", { name: /18 January 2031/ });
    expect(open).toHaveAccessibleName(/VO-031/);
    expect(open).toHaveAccessibleName(/from \$1,250,000/);
  });

  it("keeps Continue disabled until a mission is chosen, then moves focus to the cabin heading", async () => {
    renderAt();
    await missionGroup();
    expect(nextButton()).toBeDisabled();
    // No focus steal on first mount.
    expect(
      screen.getByRole("heading", { level: 2, name: /choose your departure/i }),
    ).not.toHaveFocus();

    const group = await goToCabinStep(/18 January 2031/);
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 2, name: /choose your cabin/i })).toHaveFocus(),
    );
    expect(within(group).getAllByRole("radio")).toHaveLength(3);
    expect(nextButton()).toBeDisabled();
  });

  it("marks the current step and lets completed steps be revisited", async () => {
    renderAt();
    await goToCabinStep(/18 January 2031/);
    const progress = screen.getByRole("navigation", { name: /reservation progress/i });
    expect(within(progress).getByText("Cabin").closest("[aria-current]")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(within(progress).queryByRole("button", { name: /guests/i })).not.toBeInTheDocument();

    fireEvent.click(within(progress).getByRole("button", { name: /date/i }));
    const group = await missionGroup();
    expect(within(group).getByRole("radio", { name: /18 January 2031/ })).toBeChecked();
  });

  it("ignores invalid tier param", async () => {
    renderAt("/reserve?tier=deluxe");
    const group = await goToCabinStep(/18 January 2031/);
    for (const radio of within(group).getAllByRole("radio")) expect(radio).not.toBeChecked();
    expect(nextButton()).toBeDisabled();
  });

  it("valid tier param preselects cabin", async () => {
    renderAt("/reserve?tier=orbit");
    const group = await goToCabinStep(/18 January 2031/);
    expect(within(group).getByRole("radio", { name: /orbit/i })).toBeChecked();
    expect(nextButton()).toBeEnabled();
  });

  it("clears a preselected cabin that is sold out on the chosen mission", async () => {
    renderAt("/reserve?tier=orbit");
    const group = await goToCabinStep(/8 March 2031/);
    const orbit = within(group).getByRole("radio", { name: /orbit/i });
    expect(orbit).toBeDisabled();
    expect(orbit).not.toBeChecked();
    expect(orbit).toHaveAccessibleName(/fully booked/i);
    expect(within(group).getByRole("radio", { name: /zenith/i })).toHaveAccessibleName(
      /few cabins left/i,
    );
  });

  it("selecting a cabin enables Continue and shows it in the summary", async () => {
    renderAt();
    const group = await goToCabinStep(/18 January 2031/);
    fireEvent.click(within(group).getByRole("radio", { name: /zenith/i }));
    expect(nextButton()).toBeEnabled();
    const summary = screen.getByRole("complementary", { name: /your reservation/i });
    expect(summary).toHaveTextContent("Zenith");
    expect(summary).toHaveTextContent("18 January 2031");
  });

  it("persists progress to sessionStorage", async () => {
    renderAt();
    await goToCabinStep(/18 January 2031/);
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as {
      v: number;
      state: { step: number; missionId: string };
    };
    expect(stored.v).toBe(1);
    expect(stored.state).toMatchObject({ step: 1, missionId: MISSION_OPEN.id });
  });

  it("restores state from sessionStorage", async () => {
    let state = createInitialState();
    state = flowReducer(state, { type: "selectMission", mission: MISSION_NO_ORBIT });
    state = flowReducer(state, { type: "goTo", step: 1 });
    state = flowReducer(state, { type: "selectCabin", cabin: MISSION_NO_ORBIT.cabins[0]! });
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state }));

    renderAt();
    const group = await screen.findByRole("radiogroup", { name: /choose your cabin/i });
    expect(within(group).getByRole("radio", { name: /ascent/i })).toBeChecked();
    expect(nextButton()).toBeEnabled();
  });

  it("keeps Continue disabled until restored choices are checked against loaded availability", async () => {
    let state = createInitialState();
    state = flowReducer(state, { type: "selectMission", mission: MISSION_OPEN });
    state = flowReducer(state, { type: "goTo", step: 1 });
    state = flowReducer(state, { type: "selectCabin", cabin: MISSION_OPEN.cabins[1]! });
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state }));
    getMissions.mockRejectedValueOnce(new ApiError(500, "INTERNAL", "offline"));

    renderAt();
    const alert = await screen.findByRole("alert");
    expect(nextButton()).toBeDisabled();
    expect(screen.getByText(/availability/i)).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole("button", { name: /try again/i }));
    await screen.findByRole("radiogroup", { name: /choose your cabin/i });
    expect(nextButton()).toBeEnabled();
  });

  it("shows why Continue is disabled", async () => {
    renderAt();
    await missionGroup();
    expect(nextButton()).toHaveAccessibleDescription(/select a departure to continue/i);
  });

  it("drops a restored mission that has since sold out", async () => {
    let state = createInitialState();
    state = flowReducer(state, { type: "selectMission", mission: MISSION_OPEN });
    state = flowReducer(state, { type: "goTo", step: 1 });
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, state }));
    getMissions.mockResolvedValue([{ ...MISSION_OPEN, cabins: MISSION_SOLD_OUT.cabins }]);

    renderAt();
    const group = await missionGroup();
    expect(within(group).getByRole("radio", { name: /18 January 2031/ })).not.toBeChecked();
  });
});
