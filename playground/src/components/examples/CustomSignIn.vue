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
        v-else-if="
          flow.step === 'verify-email' || flow.step === 'recovery-verify'
        "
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
      <BackupCodeScreen v-else-if="flow.step === 'backup-code'" />
      <RecoveryEmailScreen v-else-if="flow.step === 'recovery-email'" />
      <RecoveryCodeScreen
        v-else-if="
          flow.step === 'recovery-backup-code' || flow.step === 'reset-code'
        "
        :key="flow.step"
      />
      <RecoveryResultScreen v-else :key="flow.step" />
    </div>
  </q-card>
</template>

<script setup lang="ts">
import {
  BackupCodeScreen,
  PasscodeScreen,
  PasskeyNameScreen,
  PasskeySetupScreen,
  RecoveryCodeScreen,
  RecoveryEmailScreen,
  RecoveryResultScreen,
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

// Sign-up has three setup steps after the email: passkey, backup key, backup code
const progress = computed(() =>
  flow.setupStep
    ? (flow.setupStep + 1) / 4
    : flow.step === "verify-email"
      ? 1 / 4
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
