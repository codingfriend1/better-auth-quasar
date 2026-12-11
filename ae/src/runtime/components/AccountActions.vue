<template>
  <AccountSection :error="action.error.value" :notice="notice">
    <template #actions>
      <div class="ba-actions">
        <q-btn
          v-bind="buttonProps('secondary')"
          :label="auth.text('account.signOut')"
          :loading="action.busy.value === 'sign-out'"
          @click="signOut"
        />
        <q-btn
          v-bind="buttonProps('danger-quiet')"
          :label="auth.text('account.deleteAccount')"
          @click="open"
        />
      </div>
    </template>
  </AccountSection>

  <AuthDialog
    v-model="dialogOpen"
    :title="auth.text('deleteAccount.title')"
    :body="auth.text('deleteAccount.body')"
    :error="dialogAction.error.value"
  >
    <!-- A stale session can't delete: the alert above offers "Sign in again" instead -->
    <q-btn
      v-if="dialogAction.error.value?.code !== 'SESSION_NOT_FRESH'"
      v-bind="buttonProps('danger')"
      :label="auth.text('deleteAccount.submit')"
      :loading="dialogAction.busy.value !== null"
      @click="deleteAccount"
    />
  </AuthDialog>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { shallowRef } from "vue";
import { useRouter } from "vue-router";

import { useBetterAuthStore } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const router = useRouter();
const action = useAuthAction();
const dialogAction = useAuthAction();
const { buttonProps } = useUi();
const dialogOpen = shallowRef(false);
const notice = shallowRef<string | null>(null);

function open() {
  notice.value = null;
  dialogAction.clear();
  dialogOpen.value = true;
}

async function signOut() {
  const result = await action.run("sign-out", () => auth.signOut());
  if (result && !result.error)
    void router.replace(auth.options.routes.afterSignOut);
}

async function deleteAccount() {
  // Where the emailed confirmation link sends them once the account is gone
  const callbackURL = new URL(
    router.resolve(auth.options.routes.afterSignOut).href,
    window.location.href
  ).href;
  const result = await dialogAction.run("delete", () =>
    auth.deleteAccount({ callbackURL })
  );
  if (!result || result.error) return;
  dialogOpen.value = false;
  if (result.data.emailSent) {
    notice.value = auth.text("deleteAccount.emailSent");
    return;
  }
  void router.replace(auth.options.routes.afterSignOut);
}
</script>
