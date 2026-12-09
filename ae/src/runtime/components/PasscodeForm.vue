<template>
  <AuthView
    :title="auth.text('passcode.title')"
    :body="auth.text('passcode.body')"
    :error="action.error.value"
    :notice="action.notice.value"
    :focus-title="false"
  >
    <template #header>
      <div class="ba-email">
        <span>{{ email }}</span>
        <q-btn
          flat
          dense
          no-caps
          color="primary"
          class="ba-link"
          :label="auth.text('passcode.changeEmail')"
          @click="emit('back')"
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
        unelevated
        no-caps
        color="primary"
        class="ba-button"
        :label="auth.text('passcode.submit')"
        :loading="action.busy.value === 'verify'"
        :disable="code.length < length"
      />

      <q-btn
        outline
        no-caps
        color="primary"
        class="ba-button"
        :label="
          cooldown > 0
            ? auth.text('passcode.resendIn', { seconds: cooldown })
            : auth.text('passcode.resend')
        "
        :loading="action.busy.value === 'resend'"
        :disable="cooldown > 0"
        @click="resendCode"
      />
    </form>

    <template #footer>
      <slot name="footer" />
    </template>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import {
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
import { useAuthAction } from "./use-auth-action";

const props = defineProps<{
  email: string;
  /** Checks the code. Resolve with an error to show it and let the user retry. */
  verify: (code: string) => Promise<AuthResult>;
  /** Sends a new code. */
  resend: () => Promise<AuthResult>;
}>();

const emit = defineEmits<{ back: [] }>();

/** Seconds to wait before another code can be sent. Protects the inbox and the rate limit. */
const RESEND_COOLDOWN = 30;

const auth = useBetterAuthStore();
const action = useAuthAction();
const length = auth.options.passcodeLength;
const inputId = useId();
const input = useTemplateRef<HTMLInputElement>("input");
const code = shallowRef("");
const cooldown = shallowRef(RESEND_COOLDOWN);
let timer: ReturnType<typeof setInterval> | undefined;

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
  if (code.value.length === length) void submit();
}

async function submit() {
  if (code.value.length < length) return;
  const result = await action.run("verify", () => props.verify(code.value));
  if (result?.error) {
    code.value = "";
    await nextTick();
    input.value?.focus();
  }
}

async function resendCode() {
  const result = await action.run("resend", props.resend);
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
