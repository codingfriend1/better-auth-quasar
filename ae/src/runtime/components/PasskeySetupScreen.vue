<template>
  <AuthView
    :title="auth.text('passkeySetup.title')"
    :body="auth.text('passkeySetup.body')"
    :error="flow.error"
  >
    <div class="ba-actions">
      <q-btn
        v-bind="buttonProps('main')"
        :label="auth.text('passkeySetup.create')"
        :loading="flow.busy === 'passkey'"
        @click="flow.createPasskey"
      />
      <q-btn
        v-bind="buttonProps('quiet')"
        :label="auth.text('passkeySetup.skip')"
        :disable="flow.busy !== null"
        @click="flow.finish"
      />
    </div>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("PasskeySetupScreen");
const { buttonProps } = useUi();
</script>
