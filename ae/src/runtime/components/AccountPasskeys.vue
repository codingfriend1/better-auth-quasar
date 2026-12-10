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
          @click="
            openDialog(passkeys.length > 2 ? 'remove' : 'replace', passkey)
          "
        />
      </li>
    </ul>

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

  <!-- Accounts keep two passkeys: removing one of the last two means creating its replacement first -->
  <q-dialog
    :model-value="dialog?.kind === 'replace'"
    @update:model-value="closeDialog"
  >
    <q-card
      :class="[rootClass, 'ba-dialog']"
      :style="rootStyle"
      :dark="ui.dark ?? undefined"
    >
      <AuthView
        :title="auth.text('account.replacePasskeyTitle')"
        :body="
          dialog
            ? auth.text('account.replacePasskeyBody', {
                name: nameOf(dialog.passkey)
              })
            : undefined
        "
        :error="dialogAction.error.value"
        :level="2"
      >
        <div class="ba-actions">
          <q-btn
            v-bind="buttonProps('main')"
            :label="auth.text('account.replacePasskeyConfirm')"
            :loading="dialogAction.busy.value !== null"
            @click="replace"
          />
          <q-btn
            v-bind="buttonProps('secondary')"
            :label="auth.text('account.keepPasskey')"
            :disable="dialogAction.busy.value !== null"
            @click="closeDialog"
          />
        </div>
      </AuthView>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { QBtn, QCard, QDialog, QInput } from "quasar";
import { onMounted, shallowRef } from "vue";

import { useBetterAuthStore, type Passkey } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import AuthView from "./AuthView.vue";
import { useAuthAction } from "./use-auth-action";
import { usePasskeysAvailable } from "./use-passkeys-available";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const action = useAuthAction();
const dialogAction = useAuthAction();
const { ui, inputProps, buttonProps, rootClass, rootStyle } = useUi();
const available = usePasskeysAvailable();

const passkeys = shallowRef<Passkey[]>([]);
const dialog = shallowRef<{
  kind: "rename" | "remove" | "replace";
  passkey: Passkey;
} | null>(null);
const newName = shallowRef("");

async function load() {
  const result = await auth.listPasskeys();
  if (result.data) passkeys.value = result.data;
}

async function add() {
  const result = await action.run("add", () => auth.addPasskey());
  if (result && !result.error) {
    await load();
    action.notice.value = auth.text("account.passkeyAdded");
    newName.value = "";
    dialog.value = { kind: "rename", passkey: result.data };
  }
}

function openDialog(kind: "rename" | "remove" | "replace", passkey: Passkey) {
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

/** Creates the new passkey first, then removes the old one, then offers to name the new one. */
async function replace() {
  if (!dialog.value) return;
  const old = dialog.value.passkey;
  const result = await dialogAction.run("replace", () =>
    auth.replacePasskey(old.id)
  );
  if (result && !result.error) {
    await load();
    action.notice.value = auth.text("account.passkeyReplaced", {
      name: nameOf(old)
    });
    newName.value = "";
    dialogAction.clear();
    dialog.value = { kind: "rename", passkey: result.data };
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
