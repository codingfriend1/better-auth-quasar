<template>
  <AuthView
    :title="auth.text('recovery.title')"
    :body="auth.text('recovery.body')"
    :error="flow.error"
    :focus-title="false"
  >
    <form class="ba-form" novalidate @submit.prevent="submit">
      <q-input
        ref="emailInput"
        v-model="flow.email"
        v-bind="inputProps"
        :error="flow.error?.code === 'INVALID_EMAIL'"
        no-error-icon
        hide-bottom-space
        type="email"
        name="email"
        inputmode="email"
        autocapitalize="none"
        spellcheck="false"
        autocomplete="email"
        :label="auth.text('common.email')"
        :disable="flow.busy !== null"
        autofocus
        @update:model-value="flow.clearEmailError"
      />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('common.continue')"
        :loading="flow.busy === 'email'"
      />
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('recovery.haveResetCode')"
        :disable="flow.busy !== null"
        @click="flow.go('reset-code')"
      />
    </form>
    <template #footer>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('recovery.backToSignIn')"
        @click="flow.go('sign-in')"
      />
    </template>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { useTemplateRef } from "vue";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("RecoveryEmailScreen");
const { inputProps, buttonProps } = useUi();
const emailInput = useTemplateRef<QInput>("emailInput");

async function submit() {
  await flow.sendRecoveryCode();
  if (flow.error?.code === "INVALID_EMAIL") emailInput.value?.focus();
}
</script>
