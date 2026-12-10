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

  <!-- Change email: 1. the new address, 2. the passcode sent to it -->
  <AuthDialog
    v-model="dialogOpen"
    :title="step === 'enter' ? auth.text('changeEmail.title') : undefined"
    :body="auth.text('changeEmail.body')"
    :error="action.error.value"
    :focus-title="false"
  >
    <form
      v-if="step === 'enter'"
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
import { onMounted, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import { useBetterAuthStore } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import PasscodeScreen from "./PasscodeScreen.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

const vClosePopup = ClosePopup;
const auth = useBetterAuthStore();
const action = useAuthAction();
const router = useRouter();
const route = useRoute();
const { inputProps, buttonProps } = useUi();

const dialogOpen = shallowRef(false);
const step = shallowRef<"enter" | "code">("enter");
const newEmail = shallowRef("");
const notice = shallowRef<string | null>(null);

function open() {
  notice.value = null;
  step.value = "enter";
  newEmail.value = "";
  action.clear();
  dialogOpen.value = true;
}

watch(dialogOpen, isOpen => {
  if (!isOpen) action.clear();
});

async function sendCode() {
  const result = await action.run("email", () =>
    auth.sendEmailChangeCode(newEmail.value)
  );
  if (result?.error?.code === "SESSION_NOT_FRESH") {
    // Sign in again the usual way, then come back here and send the code
    rememberPendingChange(newEmail.value);
    await auth.signOut();
    await router.replace({
      path: auth.options.routes.signIn,
      query: { redirect: route.fullPath }
    });
    return;
  }
  if (result && !result.error) step.value = "code";
}

// ── Picking up after "sign in again" ───────────────────────────────────────

/** The new address typed before the fresh sign-in, kept in this tab only. */
const PENDING_KEY = "better-auth-quasar:pending-email-change";
/** Ignore it if the sign-in took longer than this. */
const PENDING_MAX_AGE = 15 * 60 * 1000;

function rememberPendingChange(email: string) {
  try {
    sessionStorage.setItem(
      PENDING_KEY,
      JSON.stringify({ email, at: Date.now() })
    );
  } catch {
    // storage can be blocked; the user just types the address again
  }
}

function takePendingChange(): string | null {
  try {
    const saved = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    const parsed = saved
      ? (JSON.parse(saved) as { email?: unknown; at?: unknown })
      : null;
    if (
      typeof parsed?.email === "string" &&
      typeof parsed.at === "number" &&
      Date.now() - parsed.at < PENDING_MAX_AGE
    )
      return parsed.email;
  } catch {
    // ignore
  }
  return null;
}

onMounted(() => {
  if (!auth.isAuthenticated) return;
  const pending = takePendingChange();
  if (!pending) return;
  open();
  newEmail.value = pending;
  void sendCode();
});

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
