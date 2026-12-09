<template>
  <div v-if="error" class="ba-alert ba-alert--error" role="alert">
    <span>{{ error.message }}</span>
    <!-- Sensitive changes need a recent sign-in: offer the way out right here -->
    <q-btn
      v-if="error.code === 'SESSION_NOT_FRESH'"
      v-bind="buttonProps('link')"
      :label="auth.text('deleteAccount.signInAgain')"
      @click="signInAgain"
    />
  </div>
  <div v-else-if="notice" class="ba-alert ba-alert--notice" role="status">{{
    notice
  }}</div>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { useRouter } from "vue-router";

import type { AuthError } from "../errors";
import { useBetterAuthStore } from "../store";
import { useUi } from "./use-ui";

defineProps<{
  error?: AuthError | null | undefined;
  notice?: string | null | undefined;
}>();

const auth = useBetterAuthStore();
const router = useRouter();
const { buttonProps } = useUi();

/** Signs out, then comes back to the account page after signing in again. */
async function signInAgain() {
  await auth.signOut();
  await router.replace({
    path: auth.options.routes.signIn,
    query: { redirect: auth.options.routes.account }
  });
}
</script>
