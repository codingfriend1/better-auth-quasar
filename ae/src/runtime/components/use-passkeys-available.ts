import { computed, onMounted, shallowRef } from "vue";

import { useBetterAuthStore } from "../store";

/**
 * True when this browser supports passkeys.
 * Stays false until the component is mounted, because the server can't know
 * what the browser supports, and SSR and the browser must render the same thing first.
 */
export function usePasskeysAvailable() {
  const auth = useBetterAuthStore();
  const mounted = shallowRef(false);
  onMounted(() => (mounted.value = true));
  return computed(() => mounted.value && auth.passkeysSupported);
}
