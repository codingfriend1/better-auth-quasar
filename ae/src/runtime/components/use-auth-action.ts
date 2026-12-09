import { shallowRef } from "vue";

import type { AuthError, AuthResult } from "../errors";

/**
 * Tracks one screen's pending action, error and notice.
 * Ignores new actions while one is running, so double clicks and
 * double submits never send two requests.
 */
export function useAuthAction() {
  /** Name of the action in progress, so only its button shows a spinner. */
  const busy = shallowRef<string | null>(null);
  const error = shallowRef<AuthError | null>(null);
  /** A short confirmation, e.g. "We sent a new passcode." */
  const notice = shallowRef<string | null>(null);

  async function run<T>(
    name: string,
    action: () => Promise<AuthResult<T>>
  ): Promise<AuthResult<T> | null> {
    if (busy.value) return null;
    busy.value = name;
    error.value = null;
    notice.value = null;
    try {
      const result = await action();
      error.value = result.error;
      return result;
    } finally {
      busy.value = null;
    }
  }

  function clear() {
    error.value = null;
    notice.value = null;
  }

  return { busy, error, notice, run, clear };
}
