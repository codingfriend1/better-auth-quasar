<template>
  <AuthView
    :title="auth.text('link.title')"
    :body="auth.text('link.body')"
    :error="flow.error"
    :notice="flow.notice"
  >
    <template #header>
      <div class="ba-email">
        <span>{{ flow.email }}</span>
      </div>
    </template>
    <div class="ba-actions">
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('link.resend')"
        :loading="flow.busy === 'link'"
        @click="flow.resendLink"
      />
      <CaptchaSlot />
    </div>
    <template #footer>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('link.usePasscode')"
        @click="flow.go('passcode')"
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
const flow = useSignInFlowFromParent("LinkSentScreen");
const { buttonProps } = useUi();
</script>
