import { type RefObject, useLayoutEffect, useRef } from "react";

/**
 * A ref that always holds the latest `value`. Per-frame three.js updates
 * (uniforms, transforms) go through refs so render stays pure for React.
 */
export function useSyncedRef<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
