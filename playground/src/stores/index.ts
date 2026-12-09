import { defineStore } from "#q-app";
import { createPinia } from "pinia";

/**
 * Pinia for the whole app. Quasar creates one per request in SSR,
 * so signed-in users never share state.
 */
export default defineStore(() => createPinia());
