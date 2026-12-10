<template>
  <div :class="rootClass" :style="rootStyle">
    <!-- e.g. your logo; stays in place while the screens change -->
    <slot name="header" />

    <Transition name="ba-step" mode="out-in">
      <SignInScreen
        v-if="flow.step === 'sign-in' || flow.step === 'sign-up'"
        :key="flow.step"
      >
        <template v-if="$slots.terms" #terms><slot name="terms" /></template>
        <template v-if="$slots.footer" #footer
          ><slot name="footer" :step="flow.step" :go="flow.go"
        /></template>
      </SignInScreen>
      <PasscodeScreen
        v-else-if="
          flow.step === 'verify-email' || flow.step === 'recovery-verify'
        "
        :key="flow.step"
      />
      <!-- New accounts: passkey, backup key, backup code -->
      <PasskeySetupScreen
        v-else-if="
          flow.step === 'create-passkey' || flow.step === 'create-backup-key'
        "
        :key="flow.step"
      />
      <PasskeyNameScreen
        v-else-if="
          flow.step === 'name-passkey' || flow.step === 'name-backup-key'
        "
        :key="flow.step"
      />
      <BackupCodeScreen
        v-else-if="flow.step === 'backup-code'"
        key="backup-code"
      />
      <!-- Lost your passkeys? -->
      <RecoveryEmailScreen
        v-else-if="flow.step === 'recovery-email'"
        key="recovery-email"
      />
      <RecoveryCodeScreen
        v-else-if="
          flow.step === 'recovery-backup-code' || flow.step === 'reset-code'
        "
        :key="flow.step"
      />
      <RecoveryResultScreen
        v-else-if="
          flow.step === 'recovery-submitted' || flow.step === 'recovery-failed'
        "
        :key="flow.step"
      />
    </Transition>
  </div>
</template>

<script setup lang="ts">
import type { UiOptions } from "../options";
import BackupCodeScreen from "./BackupCodeScreen.vue";
import PasscodeScreen from "./PasscodeScreen.vue";
import PasskeyNameScreen from "./PasskeyNameScreen.vue";
import PasskeySetupScreen from "./PasskeySetupScreen.vue";
import RecoveryCodeScreen from "./RecoveryCodeScreen.vue";
import RecoveryEmailScreen from "./RecoveryEmailScreen.vue";
import RecoveryResultScreen from "./RecoveryResultScreen.vue";
import SignInScreen from "./SignInScreen.vue";
import { useSignInFlow, type SignInStep } from "./use-sign-in-flow";
import { provideUi } from "./use-ui";

const props = withDefaults(
  defineProps<{
    /** The first screen to show. */
    view?: "sign-in" | "sign-up";
    /**
     * Go to the next page when done (the page that asked for sign-in, or `routes.afterSignIn`).
     * Set to false to handle the `signed-in` event yourself, e.g. inside a dialog.
     */
    redirect?: boolean;
    /** Social providers for the create account screen, e.g. ["google", "apple"]. Default: `signInMethods.socialProviders`. */
    providers?: string[] | undefined;
    /** How it looks. Overrides the app's `ui` option for this component. */
    ui?: UiOptions | undefined;
  }>(),
  { view: "sign-in", redirect: true }
);

const emit = defineEmits<{
  /** The user is signed in and has finished setting up. */
  "signed-in": [];
}>();

defineSlots<{
  /** Above every screen, e.g. your logo. */
  header?: () => unknown;
  /** On the create account screen, above the button, e.g. a terms of service notice. */
  terms?: () => unknown;
  /** Replaces the "New here? Create an account" line. */
  footer?: (props: {
    step: SignInStep;
    /** Show another screen, e.g. go("sign-up"). */
    go: (step: SignInStep) => void;
  }) => unknown;
}>();

const { rootClass, rootStyle } = provideUi(() => props.ui);

const flow = useSignInFlow({
  view: () => props.view,
  redirect: () => props.redirect,
  providers: () => props.providers,
  onSignedIn: () => emit("signed-in")
});
</script>
