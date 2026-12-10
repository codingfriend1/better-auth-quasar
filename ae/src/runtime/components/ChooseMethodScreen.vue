<template>
  <AuthView
    :title="auth.text('chooseMethod.title')"
    :body="auth.text('chooseMethod.body')"
    :error="flow.error"
  >
    <div class="ba-actions">
      <q-btn
        v-bind="buttonProps('main')"
        :label="auth.text('chooseMethod.passkey')"
        :loading="flow.busy === 'passkey'"
        @click="flow.signInWithPasskey"
      />
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('chooseMethod.passcode')"
        :loading="flow.busy === 'email'"
        @click="flow.sendCode"
      />
      <CaptchaSlot />
    </div>
    <template #footer>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('common.back')"
        @click="flow.back"
      />
    </template>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import CaptchaSlot from "./CaptchaSlot.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("ChooseMethodScreen");
const { buttonProps } = useUi();
</script>
