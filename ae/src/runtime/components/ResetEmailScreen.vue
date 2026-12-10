<template>
  <!-- "I have a reset code": the email first, then the code on the next screen -->
  <AuthView
    :title="auth.text('resetEmail.title')"
    :body="auth.text('resetEmail.body')"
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
        autofocus
        @update:model-value="flow.clearEmailError"
      />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('common.continue')"
      />
    </form>
    <template #footer>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('common.back')"
        @click="flow.go('lost-passkeys')"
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
const flow = useSignInFlowFromParent("ResetEmailScreen");
const { inputProps, buttonProps } = useUi();
const emailInput = useTemplateRef<QInput>("emailInput");

function submit() {
  flow.enterResetEmail();
  if (flow.error?.code === "INVALID_EMAIL") emailInput.value?.focus();
}
</script>
