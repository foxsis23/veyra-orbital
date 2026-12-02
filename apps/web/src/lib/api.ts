import type {
  ApiResponse,
  MissionDTO,
  ReservationCreatedDTO,
  ReservationInput,
} from "@veyra/shared";

export const REQUEST_TIMEOUT_MS = 15_000;

const BASE_URL: string = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Readonly<Record<string, string>>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function isEnvelope(value: unknown): value is ApiResponse<unknown> {
  return typeof value === "object" && value !== null && "success" in value;
}

async function parseEnvelope<T>(response: Response): Promise<T> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(0, "NETWORK", "We couldn't reach mission control. Please try again.");
  }
  if (!isEnvelope(body)) {
    throw new ApiError(0, "NETWORK", "Unexpected response from mission control.");
  }
  if (body.success) return body.data as T;
  const { code, message, fields } = body.error;
  throw new ApiError(response.status, code, message, fields);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}${path}`, { ...init, signal: controller.signal });
    } catch {
      if (timedOut) {
        throw new ApiError(0, "TIMEOUT", "Mission control is taking too long to respond.");
      }
      throw new ApiError(0, "NETWORK", "We couldn't reach mission control. Check your connection.");
    }
    return await parseEnvelope<T>(response);
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  getMissions(): Promise<MissionDTO[]> {
    return request<MissionDTO[]>("/api/missions", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  },

  createReservation(
    input: ReservationInput,
    idempotencyKey: string,
  ): Promise<ReservationCreatedDTO> {
    return request<ReservationCreatedDTO>("/api/reservations", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(input),
    });
  },

  /** Fire-and-forget warm-up for a cold API host. Never throws. */
  ping(): void {
    request<unknown>("/api/health", { method: "GET" }).catch(() => undefined);
  },
};
