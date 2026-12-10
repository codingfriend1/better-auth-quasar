<template>
  <!-- Your own layout: a two-part card, with the library's screens inside -->
  <q-card flat bordered class="custom-sign-in">
    <aside class="custom-sign-in__aside">
      <div class="text-h6">Acme Notes</div>
      <p
        >Your notes, on every device. Sign in with a passkey: no passwords, no
        codes.</p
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
      <PasscodeScreen
        v-else-if="flow.step === 'verify-email' || flow.step === 'reset-verify'"
        :key="flow.step"
      />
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
      <LostPasskeysScreen v-else-if="flow.step === 'lost-passkeys'" />
      <ResetEmailScreen v-else-if="flow.step === 'reset-email'" />
    </div>
  </q-card>
</template>

<script setup lang="ts">
import {
  LostPasskeysScreen,
  PasscodeScreen,
  PasskeyNameScreen,
  PasskeySetupScreen,
  ResetEmailScreen,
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

// Sign-up has two setup steps after the email: passkey, then backup key
const progress = computed(() =>
  flow.setupStep
    ? (flow.setupStep + 1) / 3
    : flow.step === "verify-email" || flow.step === "reset-verify"
      ? 1 / 3
      : 0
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
