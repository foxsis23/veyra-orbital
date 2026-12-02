import type { ReservationInput } from "@veyra/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../api";

const input: ReservationInput = {
  missionId: "6f1c2b9e-1d1a-4c55-9a43-0d5f6f0c9a11",
  cabin: "orbit",
  guests: [{ fullName: "Ada Lovelace", dateOfBirth: "1990-01-01" }],
  contact: { email: "ada@example.com", phone: "+442071234567", country: "GB", consent: true },
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("api", () => {
  it("returns data from a success envelope", async () => {
    const missions = [
      {
        id: "m1",
        code: "VO-031",
        departureDate: "2031-03-01",
        returnDate: "2031-03-08",
        cabins: [],
      },
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { success: true, data: missions }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.getMissions()).resolves.toEqual(missions);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/missions",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("sends the idempotency key and JSON body when creating a reservation", async () => {
    const created = {
      reference: "VO-31-ABC234",
      missionCode: "VO-031",
      cabin: "orbit",
      departureDate: "2031-03-01",
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(201, { success: true, data: created }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.createReservation(input, "key-123")).resolves.toEqual(created);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/reservations");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Idempotency-Key")).toBe("key-123");
    expect(JSON.parse(init.body as string)).toEqual(input);
  });

  it("maps 422 envelope to ApiError with fields", async () => {
    const fields = { "contact.email": "Invalid email", "guests.0.dateOfBirth": "Too young" };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(422, {
          success: false,
          error: { code: "INVALID", message: "Check the form", fields },
        }),
      ),
    );

    const error = await api.createReservation(input, "key-1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "INVALID",
      message: "Check the form",
      fields,
    });
  });

  it("maps 409 envelope to ApiError SOLD_OUT", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(409, { success: false, error: { code: "SOLD_OUT", message: "Sold out" } }),
        ),
    );
    await expect(api.createReservation(input, "k")).rejects.toMatchObject({
      status: 409,
      code: "SOLD_OUT",
    });
  });

  it("maps fetch rejection to NETWORK", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const error = await api.getMissions().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: "NETWORK" });
  });

  it("maps a non-JSON response to NETWORK", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("<html>Bad gateway</html>", { status: 502 })),
    );
    await expect(api.getMissions()).rejects.toMatchObject({ status: 0, code: "NETWORK" });
  });

  it("aborts after the 15s timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
          }),
      ),
    );

    const pending = api.getMissions().catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(pending).resolves.toMatchObject({ status: 0, code: "TIMEOUT" });
  });

  it("ping fires a health request and swallows failures", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
    vi.stubGlobal("fetch", fetchMock);

    expect(() => api.ping()).not.toThrow();
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.anything());
  });
});
