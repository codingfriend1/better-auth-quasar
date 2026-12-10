<template>
  <AccountSection
    :title="auth.text('account.emailHeading')"
    :body="auth.text('account.emailBody')"
    :notice="notice"
  >
    <div class="ba-account-email">{{ auth.user?.email }}</div>
    <span
      v-if="auth.user?.emailVerified"
      class="ba-status ba-status--ok"
      :title="auth.text('account.verifiedBody')"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"
        />
      </svg>
      {{ auth.text("account.verified") }}
      <span class="ba-sr-only">{{ auth.text("account.verifiedBody") }}</span>
    </span>
    <span v-else class="ba-status ba-status--warn">{{
      auth.text("account.unverified")
    }}</span>

    <template #actions>
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('account.changeEmail')"
        @click="open"
      />
    </template>
  </AccountSection>

  <!-- Change email: 1. confirm with a passkey, 2. the new address, 3. the code sent to it -->
  <AuthDialog
    v-model="dialogOpen"
    :title="step === 'code' ? undefined : auth.text('changeEmail.title')"
    :body="
      step === 'confirm'
        ? auth.text('changeEmail.confirmBody')
        : auth.text('changeEmail.body')
    "
    :error="action.error.value"
    :focus-title="false"
  >
    <q-btn
      v-if="step === 'confirm'"
      v-bind="buttonProps('main')"
      :label="auth.text('account.confirmWithPasskey')"
      :loading="action.busy.value === 'passkey'"
      @click="confirmIdentity"
    />
    <form
      v-else-if="step === 'enter'"
      class="ba-form"
      novalidate
      @submit.prevent="sendCode"
    >
      <q-input
        v-model="newEmail"
        v-bind="inputProps"
        :error="action.error.value?.code === 'INVALID_EMAIL'"
        no-error-icon
        hide-bottom-space
        type="email"
        inputmode="email"
        autocomplete="email"
        autocapitalize="none"
        spellcheck="false"
        :label="auth.text('changeEmail.newEmail')"
        autofocus
      />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('changeEmail.submit')"
        :loading="action.busy.value === 'email'"
      />
    </form>
    <PasscodeScreen
      v-else
      :level="2"
      :email="newEmail"
      :verify="confirm"
      :resend="() => auth.sendEmailChangeCode(newEmail)"
      @back="step = 'enter'"
    >
      <template #footer>
        <q-btn
          v-close-popup
          v-bind="buttonProps('link')"
          :label="auth.text('common.cancel')"
        />
      </template>
    </PasscodeScreen>
  </AuthDialog>
</template>

<script setup lang="ts">
import { ClosePopup, QBtn, QInput } from "quasar";
import { shallowRef, watch } from "vue";

import { useBetterAuthStore } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import PasscodeScreen from "./PasscodeScreen.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

const vClosePopup = ClosePopup;
const auth = useBetterAuthStore();
const action = useAuthAction();
const { inputProps, buttonProps } = useUi();

const dialogOpen = shallowRef(false);
const step = shallowRef<"confirm" | "enter" | "code">("confirm");
const newEmail = shallowRef("");
const notice = shallowRef<string | null>(null);

function open() {
  notice.value = null;
  step.value = "confirm";
  newEmail.value = "";
  action.clear();
  dialogOpen.value = true;
}

watch(dialogOpen, isOpen => {
  if (!isOpen) action.clear();
});

/** A passkey check first, so a stolen session alone can't move the account's email. */
async function confirmIdentity() {
  const result = await action.run("passkey", () => auth.confirmWithPasskey());
  if (result && !result.error) step.value = "enter";
}

async function sendCode() {
  const result = await action.run("email", () =>
    auth.sendEmailChangeCode(newEmail.value)
  );
  if (result && !result.error) step.value = "code";
}

async function confirm(code: string) {
  const result = await auth.changeEmail(newEmail.value, code);
  if (!result.error) {
    dialogOpen.value = false;
    notice.value = auth.text("changeEmail.done", {
      email: newEmail.value.trim().toLowerCase()
    });
  }
  return result;
}
</script>
