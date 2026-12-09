<template>
  <div class="ba-root">
    <Transition name="ba-step" mode="out-in">
      <!-- Sign in / Create account -->
      <AuthView
        v-if="step === 'sign-in' || step === 'sign-up'"
        :key="step"
        :title="
          step === 'sign-in'
            ? auth.text('signIn.title')
            : auth.text('signUp.title')
        "
        :error="action.error.value"
        :focus-title="false"
      >
        <form class="ba-form" novalidate @submit.prevent="continueWithEmail">
          <q-input
            ref="emailInput"
            v-model="email"
            :error="action.error.value?.code === 'INVALID_EMAIL'"
            no-error-icon
            hide-bottom-space
            @update:model-value="clearEmailError"
            outlined
            class="ba-input"
            type="email"
            name="email"
            inputmode="email"
            autocapitalize="none"
            spellcheck="false"
            :autocomplete="
              step === 'sign-in' && offerPasskey ? 'username webauthn' : 'email'
            "
            :label="auth.text('common.email')"
            :disable="action.busy.value !== null"
            autofocus
          />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            class="ba-button"
            :label="
              step === 'sign-in'
                ? auth.text('signIn.continue')
                : auth.text('signUp.submit')
            "
            :loading="action.busy.value === 'email'"
          />
        </form>

        <template
          v-if="(step === 'sign-in' && offerPasskey) || providers.length > 0"
        >
          <div class="ba-divider">{{ auth.text("common.or") }}</div>
          <div class="ba-actions">
            <!-- New users have no passkey yet; they're offered one after signing up -->
            <q-btn
              v-if="step === 'sign-in' && offerPasskey"
              outline
              no-caps
              color="primary"
              class="ba-button"
              :label="auth.text('signIn.withPasskey')"
              :loading="action.busy.value === 'passkey'"
              @click="passkeySignIn"
            />
            <q-btn
              v-for="provider in providers"
              :key="provider"
              outline
              no-caps
              class="ba-button ba-provider"
              :loading="action.busy.value === provider"
              @click="
                action.run(provider, () =>
                  auth.signInWithProvider(provider, redirectTo)
                )
              "
            >
              <!-- eslint-disable-next-line vue/no-v-html -- static, trusted SVG from providers.ts -->
              <span
                v-if="providerLook(provider).logo"
                class="ba-provider__logo"
                v-html="providerLook(provider).logo"
              />
              <span>{{
                auth.text("signIn.withProvider", {
                  provider: providerLook(provider).name
                })
              }}</span>
            </q-btn>
          </div>
        </template>

        <template #footer>
          <slot name="footer" :step="step">
            <span>{{
              step === "sign-in"
                ? auth.text("signIn.toSignUp")
                : auth.text("signUp.toSignIn")
            }}</span>
            <q-btn
              flat
              dense
              no-caps
              color="primary"
              class="ba-link"
              :label="
                step === 'sign-in'
                  ? auth.text('signIn.toSignUpLink')
                  : auth.text('signUp.toSignInLink')
              "
              @click="go(step === 'sign-in' ? 'sign-up' : 'sign-in')"
            />
          </slot>
        </template>
      </AuthView>

      <!-- Returning user with a passkey on this device -->
      <AuthView
        v-else-if="step === 'choose-method'"
        key="choose-method"
        :title="auth.text('chooseMethod.title')"
        :body="auth.text('chooseMethod.body')"
        :error="action.error.value"
      >
        <div class="ba-actions">
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('chooseMethod.passkey')"
            :loading="action.busy.value === 'passkey'"
            @click="passkeySignIn"
          />
          <q-btn
            outline
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('chooseMethod.passcode')"
            :loading="action.busy.value === 'email'"
            @click="sendCode"
          />
        </div>
        <template #footer>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            class="ba-link"
            :label="auth.text('common.back')"
            @click="go('sign-in')"
          />
        </template>
      </AuthView>

      <!-- Passcode entry -->
      <PasscodeForm
        v-else-if="step === 'passcode'"
        key="passcode"
        :email="email"
        :verify="verifyCode"
        :resend="() => auth.sendSignInCode(email)"
        @back="go(lastEmailStep)"
      >
        <template v-if="auth.options.signInMethods.magicLink" #footer>
          <q-btn
            flat
            no-caps
            color="primary"
            class="ba-link"
            :label="auth.text('passcode.useLink')"
            :loading="action.busy.value === 'link'"
            @click="sendLink"
          />
        </template>
      </PasscodeForm>

      <!-- Magic link sent -->
      <AuthView
        v-else-if="step === 'link-sent'"
        key="link-sent"
        :title="auth.text('link.title')"
        :body="auth.text('link.body')"
        :error="action.error.value"
        :notice="action.notice.value"
      >
        <template #header>
          <div class="ba-email">
            <span>{{ email }}</span>
          </div>
        </template>
        <div class="ba-actions">
          <q-btn
            outline
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('link.resend')"
            :loading="action.busy.value === 'link'"
            @click="resendLink"
          />
        </div>
        <template #footer>
          <q-btn
            flat
            no-caps
            color="primary"
            class="ba-link"
            :label="auth.text('link.usePasscode')"
            @click="go('passcode')"
          />
        </template>
      </AuthView>

      <!-- Offer a passkey after the first sign-in -->
      <AuthView
        v-else-if="step === 'passkey-setup'"
        key="passkey-setup"
        :title="auth.text('passkeySetup.title')"
        :body="auth.text('passkeySetup.body')"
        :error="action.error.value"
      >
        <div class="ba-actions">
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('passkeySetup.create')"
            :loading="action.busy.value === 'passkey'"
            @click="createPasskey"
          />
          <q-btn
            flat
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('passkeySetup.skip')"
            :disable="action.busy.value !== null"
            @click="finish"
          />
        </div>
      </AuthView>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  useTemplateRef,
  watch
} from "vue";
import { useRoute, useRouter } from "vue-router";

import { toAuthError } from "../errors";
import { afterSignInPath } from "../guards";
import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import PasscodeForm from "./PasscodeForm.vue";
import { providerLook } from "./providers";
import { useAuthAction } from "./use-auth-action";
import { usePasskeysAvailable } from "./use-passkeys-available";

type Step =
  | "sign-in"
  | "sign-up"
  | "choose-method"
  | "passcode"
  | "link-sent"
  | "passkey-setup";

const props = withDefaults(
  defineProps<{
    /** The first screen to show. */
    view?: "sign-in" | "sign-up";
    /**
     * Go to the next page when done (the page that asked for sign-in, or `routes.afterSignIn`).
     * Set to false to handle the `signed-in` event yourself, e.g. inside a dialog.
     */
    redirect?: boolean;
  }>(),
  { view: "sign-in", redirect: true }
);

const emit = defineEmits<{
  /** The user is signed in and has finished any optional steps. */
  "signed-in": [];
}>();

const auth = useBetterAuthStore();
const router = useRouter();
const route = useRoute();
const action = useAuthAction();

const step = shallowRef<Step>(initialStep());
const email = shallowRef("");
/** Where "Use a different email" returns to. */
const lastEmailStep = shallowRef<"sign-in" | "sign-up">(props.view);

const offerPasskey = usePasskeysAvailable();
const providers = auth.options.signInMethods.socialProviders;
const redirectTo = computed(() => afterSignInPath(route, auth.options));

function initialStep(): Step {
  // A new user arriving from a magic link or social sign-in
  if (route.query.step === "passkey-setup" && auth.isAuthenticated)
    return "passkey-setup";
  return props.view;
}

const emailInput = useTemplateRef<QInput>("emailInput");

function clearEmailError() {
  if (action.error.value?.code === "INVALID_EMAIL") action.clear();
}

function go(next: Step) {
  action.clear();
  if (next === "sign-in" || next === "sign-up") lastEmailStep.value = next;
  step.value = next;
}

// ── Sign in ──────────────────────────────────────────────────────────────

function continueWithEmail() {
  // Catch typos here, while the email field is still on screen
  const checked = auth.checkEmail(email.value);
  if (checked.error) {
    action.error.value = checked.error;
    emailInput.value?.focus();
    return;
  }
  email.value = checked.data;
  action.clear();

  // A passkey was used on this device before: offer it first
  if (
    step.value === "sign-in" &&
    offerPasskey.value &&
    auth.hasPasskeyOnThisDevice
  ) {
    go("choose-method");
    return;
  }
  void sendCode();
}

async function sendCode() {
  const result = await action.run("email", () =>
    auth.sendSignInCode(email.value)
  );
  if (result && !result.error) go("passcode");
}

async function verifyCode(code: string) {
  const result = await auth.signInWithCode(email.value, code);
  if (!result.error) await afterPasscodeSignIn();
  return result;
}

/** New users, and users without a passkey, are offered one. */
async function afterPasscodeSignIn() {
  if (offerPasskey.value) {
    const passkeys = await auth.listPasskeys();
    if (passkeys.data?.length === 0) {
      go("passkey-setup");
      return;
    }
  }
  finish();
}

async function passkeySignIn() {
  const result = await action.run("passkey", () => auth.signInWithPasskey());
  if (result && !result.error) finish();
}

async function sendLink() {
  const result = await action.run("link", () =>
    auth.sendSignInLink(email.value, redirectTo.value)
  );
  if (result && !result.error) go("link-sent");
}

async function resendLink() {
  const result = await action.run("link", () =>
    auth.sendSignInLink(email.value, redirectTo.value)
  );
  if (result && !result.error) action.notice.value = auth.text("link.resent");
}

async function createPasskey() {
  const result = await action.run("passkey", () => auth.addPasskey());
  if (result && !result.error) finish();
}

function finish() {
  emit("signed-in");
  if (props.redirect) void router.replace(redirectTo.value);
}

// ── Passkey suggestions in the email field (browser autofill) ─────────────

let autoFillActive = false;

async function startPasskeyAutoFill() {
  if (!offerPasskey.value || autoFillActive) return;
  const available =
    await window.PublicKeyCredential.isConditionalMediationAvailable?.();
  if (!available) return;
  autoFillActive = true;
  // Waits quietly until the user picks a passkey from the email field's suggestions
  const result = await auth.signInWithPasskey({ autoFill: true });
  autoFillActive = false;
  if (!result.error) finish();
}

// ── Errors coming back from a magic link or social sign-in (?error=CODE) ──

onMounted(async () => {
  // Already signed in (e.g. opened the sign-in page from a bookmark): move on
  if (step.value === "sign-in" || step.value === "sign-up") {
    await auth.ready();
    if (auth.isAuthenticated && props.redirect) {
      void router.replace(redirectTo.value);
      return;
    }
  }
  const code = route.query.error;
  if (typeof code === "string" && code) {
    action.error.value = toAuthError({ code }, auth.options.messages);
    // Remove it from the address bar so a refresh doesn't show it again
    const { error: _removed, ...query } = route.query;
    void router.replace({ query });
  }
  if (step.value === "sign-in") void startPasskeyAutoFill();
});

watch(step, next => {
  if (next === "sign-in") void startPasskeyAutoFill();
});

onBeforeUnmount(() => {
  autoFillActive = false;
});
</script>
