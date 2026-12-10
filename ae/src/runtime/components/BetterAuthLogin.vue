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
      <!-- Returning user with a passkey on this device, or with email passcodes off -->
      <ChooseMethodScreen
        v-else-if="flow.step === 'choose-method'"
        key="choose-method"
      />
      <LostPasskeysScreen
        v-else-if="flow.step === 'lost-passkeys'"
        key="lost-passkeys"
      />
      <PasscodeScreen v-else-if="flow.step === 'passcode'" key="passcode" />
      <LinkSentScreen v-else-if="flow.step === 'link-sent'" key="link-sent" />
      <!-- Offer a passkey after the first sign-in -->
      <PasskeySetupScreen
        v-else-if="flow.step === 'passkey-setup'"
        key="passkey-setup"
      />
    </Transition>
  </div>
</template>

<script setup lang="ts">
import type { UiOptions } from "../options";
import ChooseMethodScreen from "./ChooseMethodScreen.vue";
import LinkSentScreen from "./LinkSentScreen.vue";
import LostPasskeysScreen from "./LostPasskeysScreen.vue";
import PasscodeScreen from "./PasscodeScreen.vue";
import PasskeySetupScreen from "./PasskeySetupScreen.vue";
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
    /** Social providers to show here, e.g. ["google", "apple"]. Default: `signInMethods.socialProviders`. */
    providers?: string[] | undefined;
    /** How it looks. Overrides the app's `ui` option for this component. */
    ui?: UiOptions | undefined;
  }>(),
  { view: "sign-in", redirect: true }
);

const emit = defineEmits<{
  /** The user is signed in and has finished any optional steps. */
  "signed-in": [];
}>();

defineSlots<{
  /** Above every screen, e.g. your logo. */
  header?: () => unknown;
  /** On the create account screen, above the button, e.g. a terms of service notice. */
  terms?: () => unknown;
  /** Replaces the "Need an account? Sign up" line. */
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
