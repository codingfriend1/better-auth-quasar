<template>
  <AuthView
    :title="auth.text('passcode.title')"
    :body="auth.text('passcode.body')"
    :error="action.error.value ?? flow?.error"
    :notice="action.notice.value ?? flow?.notice"
    :level="level"
    :focus-title="false"
  >
    <template #header>
      <div class="ba-email">
        <span>{{ shownEmail }}</span>
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('passcode.changeEmail')"
          @click="back"
        />
      </div>
    </template>

    <form class="ba-form" novalidate @submit.prevent="submit">
      <label :for="inputId" class="ba-sr-only">{{
        auth.text("passcode.label")
      }}</label>
      <input
        :id="inputId"
        ref="input"
        v-model="code"
        class="ba-passcode"
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        enterkeyhint="go"
        :maxlength="length"
        :placeholder="'·'.repeat(length)"
        :aria-invalid="action.error.value ? 'true' : 'false'"
        :disabled="action.busy.value === 'verify'"
        @input="onInput"
      />

      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('passcode.submit')"
        :loading="action.busy.value === 'verify'"
        :disable="code.length < length"
      />

      <q-btn
        v-bind="buttonProps('secondary')"
        :label="
          cooldown > 0
            ? auth.text('passcode.resendIn', { seconds: cooldown })
            : auth.text('passcode.resend')
        "
        :loading="action.busy.value === 'resend'"
        :disable="cooldown > 0"
        @click="resendCode"
      />
      <CaptchaSlot />
    </form>

    <template v-if="$slots.footer || offerLink" #footer>
      <slot name="footer">
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('passcode.useLink')"
          :loading="flow?.busy === 'link'"
          @click="flow?.sendLink()"
        />
      </slot>
    </template>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useId,
  useTemplateRef
} from "vue";

import type { AuthResult } from "../errors";
import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import CaptchaSlot from "./CaptchaSlot.vue";
import { useAuthAction } from "./use-auth-action";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

/**
 * Inside <BetterAuthLogin> or useSignInFlow() it needs no props.
 * Elsewhere, pass `email`, `verify` and `resend` to confirm any emailed passcode.
 */
const props = defineProps<{
  /** The address the passcode was sent to. */
  email?: string | undefined;
  /** Checks the code. Resolve with an error to show it and let the user retry. */
  verify?: ((code: string) => Promise<AuthResult>) | undefined;
  /** Sends a new code. */
  resend?: (() => Promise<AuthResult>) | undefined;
  /** Heading level of the title. Default: 1. */
  level?: 1 | 2 | 3 | undefined;
}>();

const emit = defineEmits<{
  /** "Use a different email" was clicked. */
  back: [];
}>();

defineSlots<{
  /** Below the form. In the sign-in flow it holds "Email me a sign-in link instead". */
  footer?: () => unknown;
}>();

/** Seconds to wait before another code can be sent. Protects the inbox and the rate limit. */
const RESEND_COOLDOWN = 30;

const auth = useBetterAuthStore();
const flow = props.verify ? null : useSignInFlowFromParent("PasscodeScreen");
const { buttonProps } = useUi();
const action = useAuthAction();
const length = auth.options.passcodeLength;
const inputId = useId();
const input = useTemplateRef<HTMLInputElement>("input");
const code = shallowRef("");
const cooldown = shallowRef(RESEND_COOLDOWN);
let timer: ReturnType<typeof setInterval> | undefined;

const shownEmail = computed(() => props.email ?? flow?.email ?? "");
const offerLink = computed(
  () => flow !== null && auth.options.signInMethods.magicLink
);

function back() {
  if (flow) flow.back();
  else emit("back");
}

function startCooldown() {
  cooldown.value = RESEND_COOLDOWN;
  clearInterval(timer);
  timer = setInterval(() => {
    cooldown.value -= 1;
    if (cooldown.value <= 0) clearInterval(timer);
  }, 1000);
}

/** Keeps digits only (handles pasted "123 456" or "Code: 123456") and submits when complete. */
function onInput() {
  code.value = code.value.replace(/\D/g, "").slice(0, length);
  if (action.error.value) action.clear();
  if (flow?.error) flow.error = null;
  if (code.value.length === length) void submit();
}

async function submit() {
  if (code.value.length < length) return;
  const verify = props.verify ?? flow!.verifyCode;
  const result = await action.run("verify", () => verify(code.value));
  if (result?.error) {
    code.value = "";
    await nextTick();
    input.value?.focus();
  }
}

async function resendCode() {
  const resend = props.resend ?? flow!.resendCode;
  const result = await action.run("resend", resend);
  if (result && !result.error) {
    action.notice.value = auth.text("passcode.resent");
    code.value = "";
    startCooldown();
    input.value?.focus();
  }
}

onMounted(() => {
  startCooldown();
  input.value?.focus();
});

onBeforeUnmount(() => clearInterval(timer));
</script>
