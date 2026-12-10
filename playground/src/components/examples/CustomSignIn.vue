<template>
  <!-- Your own layout: a two-part card, with the library's screens inside -->
  <q-card flat bordered class="custom-sign-in">
    <aside class="custom-sign-in__aside">
      <div class="text-h6">Acme Notes</div>
      <p
        >Your notes, on every device. Sign in with your email, a passkey, or
        Google.</p
      >
      <!-- Your own progress indicator, driven by the flow's state -->
      <q-linear-progress
        :value="progress"
        color="white"
        track-color="transparent"
        rounded
      />
    </aside>

    <div class="custom-sign-in__main">
      <SignInScreen v-if="flow.step === 'sign-in' || flow.step === 'sign-up'" />
      <ChooseMethodScreen v-else-if="flow.step === 'choose-method'" />
      <LostPasskeysScreen v-else-if="flow.step === 'lost-passkeys'" />
      <PasscodeScreen v-else-if="flow.step === 'passcode'" />
      <LinkSentScreen v-else-if="flow.step === 'link-sent'" />
      <PasskeySetupScreen v-else-if="flow.step === 'passkey-setup'" />
    </div>
  </q-card>
</template>

<script setup lang="ts">
import {
  ChooseMethodScreen,
  LinkSentScreen,
  LostPasskeysScreen,
  PasscodeScreen,
  PasskeySetupScreen,
  SignInScreen,
  useSignInFlow
} from "quasar-app-extension-better-auth-quasar";
import { useQuasar } from "quasar";
import { computed } from "vue";

const $q = useQuasar();

const flow = useSignInFlow({
  redirect: false,
  onSignedIn: () =>
    $q.notify({
      type: "positive",
      message: "Signed in from the custom layout."
    })
});

const order = ["sign-in", "choose-method", "passcode", "passkey-setup"];
const progress = computed(
  () => (Math.max(order.indexOf(flow.step), 0) + 1) / order.length
);
</script>

<style scoped>
.custom-sign-in {
  display: grid;
  grid-template-columns: 1fr;
  max-width: 760px;
  margin-inline: auto;
  overflow: hidden;
  border-radius: 16px;
}

@media (min-width: 720px) {
  .custom-sign-in {
    grid-template-columns: 280px 1fr;
  }
}

.custom-sign-in__aside {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  padding: 28px;
  background: var(--q-secondary);
  color: white;
}

.custom-sign-in__main {
  padding: 28px;
}
</style>
