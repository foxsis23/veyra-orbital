import type { ApiResponse } from "@veyra/shared";

export function ok<T>(data: T): ApiResponse<T> {
  return { success: true, data };
}

export function fail(
  code: string,
  message: string,
  fields?: Record<string, string>,
): ApiResponse<never> {
  return { success: false, error: fields ? { code, message, fields } : { code, message } };
}
