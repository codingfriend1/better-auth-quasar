<template>
  <AccountSection
    :title="auth.text('account.backupCodeHeading')"
    :body="
      createdAt
        ? auth.text('account.backupCodeBody', { date: createdAt })
        : undefined
    "
    :notice="notice"
  >
    <template #actions>
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('account.backupCodeNew')"
        @click="open"
      />
    </template>
  </AccountSection>

  <!-- 1. confirm with a passkey, 2. show the new code once -->
  <AuthDialog
    v-model="dialogOpen"
    :title="code ? undefined : auth.text('account.backupCodeConfirmTitle')"
    :body="auth.text('account.backupCodeConfirmBody')"
    :error="action.error.value"
  >
    <q-btn
      v-if="!code"
      v-bind="buttonProps('main')"
      :label="auth.text('account.confirmWithPasskey')"
      :loading="action.busy.value !== null"
      @click="create"
    />
    <BackupCodeScreen v-else :code="code" :level="2" @done="done" />
  </AuthDialog>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { computed, shallowRef, watch } from "vue";

import { useBetterAuthStore } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import BackupCodeScreen from "./BackupCodeScreen.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const action = useAuthAction();
const { buttonProps } = useUi();
const dialogOpen = shallowRef(false);
/** The new code: in memory only, and only while the dialog is open. */
const code = shallowRef<string | null>(null);
const notice = shallowRef<string | null>(null);

const createdAt = computed(() => {
  const value = auth.user?.backupCodeCreatedAt;
  return value
    ? new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
      })
    : null;
});

function open() {
  notice.value = null;
  code.value = null;
  action.clear();
  dialogOpen.value = true;
}

watch(dialogOpen, isOpen => {
  if (!isOpen) code.value = null;
});

/** A passkey check, then the server replaces the code and keeps only its hash. */
async function create() {
  const result = await action.run("create", async () => {
    const confirmed = await auth.confirmWithPasskey();
    if (confirmed.error) return { data: null, error: confirmed.error };
    return auth.createBackupCode();
  });
  if (result && !result.error) code.value = result.data;
}

function done() {
  dialogOpen.value = false;
  notice.value = auth.text("account.backupCodeDone");
}
</script>
