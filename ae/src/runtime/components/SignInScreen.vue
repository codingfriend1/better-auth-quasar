<template>
  <!-- Sign in: passkeys only. No email field, so nobody can probe which emails have accounts. -->
  <AuthView
    v-if="!isSignUp"
    :title="auth.text('signIn.title')"
    :body="auth.text('signIn.body')"
    :error="flow.error"
  >
    <div class="ba-actions">
      <q-btn
        v-bind="buttonProps('main')"
        :label="auth.text('signIn.withPasskey')"
        :loading="flow.busy === 'passkey'"
        @click="flow.signInWithPasskey"
      />
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('signIn.lostPasskeys')"
        :disable="flow.busy !== null"
        @click="flow.startRecovery"
      />
    </div>

    <template #footer>
      <slot name="footer">
        <span>{{ auth.text("signIn.toSignUp") }}</span>
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('signIn.toSignUpLink')"
          @click="flow.go('sign-up')"
        />
      </slot>
    </template>
  </AuthView>

  <!-- Create an account: email (then a code), or a social provider -->
  <AuthView
    v-else
    :title="auth.text('signUp.title')"
    :body="auth.text('signUp.body')"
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
        :autocomplete="flow.offerPasskey ? 'username webauthn' : 'email'"
        :label="auth.text('common.email')"
        :disable="flow.busy !== null"
        autofocus
        @update:model-value="flow.clearEmailError"
      />
      <slot name="terms" />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('signUp.submit')"
        :loading="flow.busy === 'email'"
      />
    </form>

    <template v-if="flow.providers.length > 0">
      <div class="ba-divider">{{ auth.text("common.or") }}</div>
      <div class="ba-actions">
        <div v-if="ui.socialButtons === 'icons'" class="ba-provider-row">
          <ProviderButton
            v-for="provider in flow.providers"
            :key="provider"
            :provider="provider"
            icon-only
          />
        </div>
        <template v-else>
          <ProviderButton
            v-for="provider in flow.providers"
            :key="provider"
            :provider="provider"
          />
        </template>
      </div>
    </template>

    <template #footer>
      <slot name="footer">
        <span>{{ auth.text("signUp.toSignIn") }}</span>
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('signUp.toSignInLink')"
          @click="flow.go('sign-in')"
        />
      </slot>
    </template>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { computed, useTemplateRef } from "vue";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import ProviderButton from "./ProviderButton.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

defineSlots<{
  /** Shown above the create account button, e.g. a terms of service notice. */
  terms?: () => unknown;
  /** Replaces the "New here? Create an account" line. */
  footer?: () => unknown;
}>();

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("SignInScreen");
const { ui, inputProps, buttonProps } = useUi();

const isSignUp = computed(() => flow.step === "sign-up");
const emailInput = useTemplateRef<QInput>("emailInput");

async function submit() {
  await flow.continueWithEmail();
  if (flow.error?.code === "INVALID_EMAIL") emailInput.value?.focus();
}
</script>
