<template>
  <AuthView
    :title="auth.text(backup ? 'backupKey.title' : 'passkeyCreate.title')"
    :body="auth.text(backup ? 'backupKey.body' : 'passkeyCreate.body')"
    :error="flow.error"
  >
    <template #header>
      <p class="ba-step">{{
        auth.text("common.step", { step: flow.setupStep ?? 1, total: 3 })
      }}</p>
    </template>
    <div class="ba-actions">
      <q-btn
        v-bind="buttonProps('main')"
        :label="auth.text(backup ? 'backupKey.submit' : 'passkeyCreate.submit')"
        :loading="flow.busy === 'passkey'"
        @click="flow.createPasskey"
      />
    </div>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { computed } from "vue";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("PasskeySetupScreen");
const { buttonProps } = useUi();
/** The second passkey: the backup key. */
const backup = computed(() => flow.step === "create-backup-key");
</script>
