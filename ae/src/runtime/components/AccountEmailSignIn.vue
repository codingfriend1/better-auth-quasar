<template>
  <AccountSection
    :title="auth.text('emailSignIn.heading')"
    :body="
      auth.text(
        auth.emailSignInEnabled ? 'emailSignIn.bodyOn' : 'emailSignIn.bodyOff'
      )
    "
    :error="action.error.value"
    :notice="action.notice.value"
  >
    <q-toggle
      :model-value="auth.emailSignInEnabled"
      :label="auth.text('emailSignIn.label')"
      :color="ui.color"
      :dense="ui.dense"
      :dark="ui.dark ?? undefined"
      :disable="action.busy.value !== null"
      @update:model-value="change"
    />
  </AccountSection>

  <AuthDialog
    v-model="confirmOpen"
    :title="auth.text('emailSignIn.offTitle')"
    :body="auth.text('emailSignIn.offBody')"
    :error="dialogAction.error.value"
  >
    <q-btn
      v-bind="buttonProps('danger')"
      :label="auth.text('emailSignIn.offConfirm')"
      :loading="dialogAction.busy.value !== null"
      @click="turnOff"
    />
  </AuthDialog>
</template>

<script setup lang="ts">
import { QBtn, QToggle } from "quasar";
import { shallowRef } from "vue";

import { useBetterAuthStore } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

/**
 * "Allow one-time passcodes sent to your email". Turning it off makes the account
 * passkey-only; support can turn it back on.
 */
const auth = useBetterAuthStore();
const action = useAuthAction();
const dialogAction = useAuthAction();
const { ui, buttonProps } = useUi();
const confirmOpen = shallowRef(false);

async function change(enabled: boolean) {
  action.clear();
  if (!enabled) {
    // Explain what turning it off means before doing it
    dialogAction.clear();
    confirmOpen.value = true;
    return;
  }
  const result = await action.run("on", () => auth.setEmailSignIn(true));
  if (result && !result.error)
    action.notice.value = auth.text("emailSignIn.turnedOn");
}

async function turnOff() {
  const result = await dialogAction.run("off", () =>
    auth.setEmailSignIn(false)
  );
  if (result && !result.error) {
    confirmOpen.value = false;
    action.notice.value = auth.text("emailSignIn.turnedOff");
  }
}
</script>
