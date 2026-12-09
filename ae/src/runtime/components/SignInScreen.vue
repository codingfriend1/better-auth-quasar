<template>
  <AuthView
    :title="isSignUp ? auth.text('signUp.title') : auth.text('signIn.title')"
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
        :autocomplete="
          !isSignUp && flow.offerPasskey ? 'username webauthn' : 'email'
        "
        :label="auth.text('common.email')"
        :disable="flow.busy !== null"
        autofocus
        @update:model-value="flow.clearEmailError"
      />
      <slot v-if="isSignUp" name="terms" />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="
          isSignUp ? auth.text('signUp.submit') : auth.text('signIn.continue')
        "
        :loading="flow.busy === 'email'"
      />
    </form>

    <template v-if="showPasskey || flow.providers.length > 0">
      <div class="ba-divider">{{ auth.text("common.or") }}</div>
      <div class="ba-actions">
        <!-- New users have no passkey yet; they're offered one after signing up -->
        <q-btn
          v-if="showPasskey"
          v-bind="buttonProps('secondary')"
          :label="auth.text('signIn.withPasskey')"
          :loading="flow.busy === 'passkey'"
          @click="flow.signInWithPasskey"
        />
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
        <span>{{
          isSignUp ? auth.text("signUp.toSignIn") : auth.text("signIn.toSignUp")
        }}</span>
        <q-btn
          v-bind="buttonProps('link')"
          :label="
            isSignUp
              ? auth.text('signUp.toSignInLink')
              : auth.text('signIn.toSignUpLink')
          "
          @click="flow.go(isSignUp ? 'sign-in' : 'sign-up')"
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
  /** Shown above the "Create account" button, e.g. a terms of service notice. */
  terms?: () => unknown;
  /** Replaces the "Need an account? Sign up" line. */
  footer?: () => unknown;
}>();

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("SignInScreen");
const { ui, inputProps, buttonProps } = useUi();

const isSignUp = computed(() => flow.step === "sign-up");
const showPasskey = computed(() => !isSignUp.value && flow.offerPasskey);
const emailInput = useTemplateRef<QInput>("emailInput");

async function submit() {
  await flow.continueWithEmail();
  if (flow.error?.code === "INVALID_EMAIL") emailInput.value?.focus();
}
</script>
