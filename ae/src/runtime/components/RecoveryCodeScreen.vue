<template>
  <!-- One screen for the two codes typed during recovery: the backup code and the reset code -->
  <AuthView
    :title="auth.text(isReset ? 'resetCode.title' : 'recoveryBackupCode.title')"
    :body="auth.text(isReset ? 'resetCode.body' : 'recoveryBackupCode.body')"
    :error="flow.error"
    :focus-title="false"
  >
    <form class="ba-form" novalidate @submit.prevent="submit">
      <q-input
        v-if="isReset"
        v-model="flow.email"
        v-bind="inputProps"
        :error="flow.error?.code === 'INVALID_EMAIL'"
        no-error-icon
        hide-bottom-space
        type="email"
        inputmode="email"
        autocapitalize="none"
        spellcheck="false"
        autocomplete="email"
        :label="auth.text('common.email')"
        :disable="flow.busy !== null"
        @update:model-value="flow.clearEmailError"
      />
      <q-input
        v-model="code"
        v-bind="inputProps"
        autocapitalize="characters"
        autocomplete="off"
        spellcheck="false"
        :label="
          auth.text(isReset ? 'resetCode.label' : 'recoveryBackupCode.label')
        "
        :disable="flow.busy !== null"
        autofocus
      />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('common.continue')"
        :loading="flow.busy === 'recover' || flow.busy === 'reset'"
        :disable="code.trim() === ''"
      />
      <q-btn
        v-if="!isReset"
        v-bind="buttonProps('link')"
        :label="auth.text('recoveryBackupCode.missing')"
        :disable="flow.busy !== null"
        @click="flow.noBackupCode"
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
import { computed, shallowRef } from "vue";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("RecoveryCodeScreen");
const { inputProps, buttonProps } = useUi();
const isReset = computed(() => flow.step === "reset-code");
// A code from the emailed link is filled in, so the user only taps Continue
const code = shallowRef(isReset.value ? flow.resetCode : "");

function submit() {
  return isReset.value
    ? flow.redeemResetCode(code.value)
    : flow.submitBackupCode(code.value);
}
</script>
