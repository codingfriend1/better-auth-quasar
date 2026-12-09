<template>
  <AccountSection
    v-if="available"
    :title="auth.text('account.passkeysHeading')"
    :body="auth.text('account.passkeysBody')"
    :error="action.error.value"
    :notice="action.notice.value"
  >
    <ul v-if="passkeys.length > 0" class="ba-list">
      <li v-for="passkey in passkeys" :key="passkey.id" class="ba-list__item">
        <div class="ba-list__text">
          <div class="ba-list__name">{{ nameOf(passkey) }}</div>
          <div class="ba-list__meta">
            {{
              auth.text("account.passkeyCreated", {
                date: formatDate(passkey.createdAt)
              })
            }}
          </div>
        </div>
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('account.renamePasskey')"
          :aria-label="`${auth.text('account.renamePasskey')} ${nameOf(passkey)}`"
          @click="openDialog('rename', passkey)"
        />
        <q-btn
          v-bind="buttonProps('link')"
          color="negative"
          :label="auth.text('account.removePasskey')"
          :aria-label="`${auth.text('account.removePasskey')} ${nameOf(passkey)}`"
          @click="openDialog('remove', passkey)"
        />
      </li>
    </ul>
    <p v-else-if="loaded" class="ba-section__body">{{
      auth.text("account.passkeysEmpty")
    }}</p>

    <template #actions>
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('account.addPasskey')"
        :loading="action.busy.value === 'add'"
        @click="add"
      />
    </template>
  </AccountSection>

  <AuthDialog
    :model-value="dialog?.kind === 'rename'"
    :title="auth.text('account.renamePasskeyTitle')"
    :error="dialogAction.error.value"
    :focus-title="false"
    @update:model-value="closeDialog"
  >
    <form class="ba-form" novalidate @submit.prevent="rename">
      <q-input
        v-model="newName"
        v-bind="inputProps"
        maxlength="64"
        :label="auth.text('account.passkeyName')"
        autofocus
      />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('account.save')"
        :loading="dialogAction.busy.value !== null"
        :disable="newName.trim() === ''"
      />
    </form>
  </AuthDialog>

  <AuthDialog
    :model-value="dialog?.kind === 'remove'"
    :title="auth.text('account.removePasskeyTitle')"
    :body="
      dialog
        ? auth.text('account.removePasskeyBody', {
            name: nameOf(dialog.passkey)
          })
        : undefined
    "
    :error="dialogAction.error.value"
    @update:model-value="closeDialog"
  >
    <q-btn
      v-bind="buttonProps('danger')"
      :label="auth.text('account.removePasskeyConfirm')"
      :loading="dialogAction.busy.value !== null"
      @click="remove"
    />
  </AuthDialog>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { onMounted, shallowRef } from "vue";

import { useBetterAuthStore, type Passkey } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import { useAuthAction } from "./use-auth-action";
import { usePasskeysAvailable } from "./use-passkeys-available";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const action = useAuthAction();
const dialogAction = useAuthAction();
const { inputProps, buttonProps } = useUi();
const available = usePasskeysAvailable();

const passkeys = shallowRef<Passkey[]>([]);
const loaded = shallowRef(false);
const dialog = shallowRef<{
  kind: "rename" | "remove";
  passkey: Passkey;
} | null>(null);
const newName = shallowRef("");

async function load() {
  const result = await auth.listPasskeys();
  if (result.data) passkeys.value = result.data;
  loaded.value = true;
}

async function add() {
  const result = await action.run("add", () => auth.addPasskey());
  if (result && !result.error) {
    action.notice.value = auth.text("account.passkeyAdded");
    await load();
  }
}

function openDialog(kind: "rename" | "remove", passkey: Passkey) {
  action.clear();
  newName.value = passkey.name ?? "";
  dialog.value = { kind, passkey };
}

function closeDialog() {
  dialog.value = null;
  dialogAction.clear();
}

async function rename() {
  if (!dialog.value) return;
  const { id } = dialog.value.passkey;
  const result = await dialogAction.run("rename", () =>
    auth.renamePasskey(id, newName.value)
  );
  if (result && !result.error) {
    closeDialog();
    await load();
  }
}

async function remove() {
  if (!dialog.value) return;
  const { id } = dialog.value.passkey;
  const result = await dialogAction.run("remove", () => auth.removePasskey(id));
  if (result && !result.error) {
    closeDialog();
    await load();
  }
}

function nameOf(passkey: Passkey) {
  return passkey.name?.trim() || auth.text("account.passkeyUnnamed");
}

function formatDate(value: Date | string) {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

onMounted(() => {
  if (available.value) void load();
});
</script>
