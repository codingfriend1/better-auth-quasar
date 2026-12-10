<template>
  <AccountSection :error="action.error.value" :notice="action.notice.value">
    <div v-if="deleteAfter" class="ba-banner" role="status">
      <span>{{
        auth.text("account.deletionScheduled", { date: deleteAfter })
      }}</span>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('account.cancelDeletion')"
        :loading="action.busy.value === 'cancel'"
        @click="cancelDeletion"
      />
    </div>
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

  <!-- Delete now, or on a date. Either way a passkey check comes first. -->
  <AuthDialog
    v-model="dialogOpen"
    :title="auth.text('deleteAccount.title')"
    :body="auth.text('deleteAccount.body')"
    :error="dialogAction.error.value"
  >
    <div class="ba-actions">
      <q-btn
        v-bind="buttonProps('danger')"
        :label="auth.text('deleteAccount.submit')"
        :loading="dialogAction.busy.value === 'delete'"
        :disable="dialogAction.busy.value !== null"
        @click="deleteNow"
      />
      <div class="ba-divider">{{ auth.text("common.or") }}</div>
      <q-input
        v-model="date"
        v-bind="inputProps"
        type="date"
        stack-label
        :min="tomorrow"
        :label="auth.text('deleteAccount.dateLabel')"
      />
      <q-btn
        v-bind="buttonProps('danger-quiet')"
        :label="auth.text('deleteAccount.onDate')"
        :loading="dialogAction.busy.value === 'schedule'"
        :disable="!date || dialogAction.busy.value !== null"
        @click="deleteOnDate"
      />
    </div>
  </AuthDialog>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { computed, shallowRef } from "vue";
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
const { inputProps, buttonProps } = useUi();
const dialogOpen = shallowRef(false);
const date = shallowRef("");

const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);

const deleteAfter = computed(() => {
  const value = auth.user?.deleteAfter;
  return value
    ? new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric"
      })
    : null;
});

function open() {
  dialogAction.clear();
  date.value = "";
  dialogOpen.value = true;
}

async function signOut() {
  const result = await action.run("sign-out", () => auth.signOut());
  if (result && !result.error)
    void router.replace(auth.options.routes.afterSignOut);
}

async function deleteNow() {
  const result = await dialogAction.run("delete", async () => {
    const confirmed = await auth.confirmWithPasskey();
    return confirmed.error ? confirmed : auth.deleteAccount();
  });
  if (result && !result.error) {
    dialogOpen.value = false;
    void router.replace(auth.options.routes.afterSignOut);
  }
}

async function deleteOnDate() {
  // Midday local time, so the chosen day doesn't shift in other time zones
  const at = new Date(`${date.value}T12:00:00`);
  const result = await dialogAction.run("schedule", async () => {
    const confirmed = await auth.confirmWithPasskey();
    return confirmed.error ? confirmed : auth.scheduleDeletion(at);
  });
  if (result && !result.error) dialogOpen.value = false;
}

async function cancelDeletion() {
  const result = await action.run("cancel", () => auth.cancelDeletion());
  if (result && !result.error)
    action.notice.value = auth.text("account.deletionCancelled");
}
</script>
