<template>
  <div v-if="error" class="ba-alert ba-alert--error" role="alert">
    <span>{{ error.message }}</span>
    <!-- Sensitive changes need a recent passkey check: offer it right here -->
    <q-btn
      v-if="error.code === 'SESSION_NOT_FRESH'"
      v-bind="buttonProps('link')"
      :label="auth.text('account.confirmWithPasskey')"
      @click="auth.confirmWithPasskey()"
    />
  </div>
  <div v-else-if="notice" class="ba-alert ba-alert--notice" role="status">{{
    notice
  }}</div>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";

import type { AuthError } from "../errors";
import { useBetterAuthStore } from "../store";
import { useUi } from "./use-ui";

defineProps<{
  error?: AuthError | null | undefined;
  notice?: string | null | undefined;
}>();

const auth = useBetterAuthStore();
const { buttonProps } = useUi();
</script>
