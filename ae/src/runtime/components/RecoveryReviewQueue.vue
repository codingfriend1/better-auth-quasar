<template>
  <div :class="['ba-view', ownRootClass]" :style="ownRootStyle">
    <AccountSection
      :title="auth.text('review.lockHeading')"
      :body="auth.text('review.lockBody')"
      :error="action.error.value"
      :notice="action.notice.value"
    >
      <form class="ba-form" novalidate @submit.prevent="confirming = 'lock'">
        <q-input
          v-model="email"
          v-bind="inputProps"
          type="email"
          autocomplete="off"
          :label="auth.text('common.email')"
        />
        <q-btn
          type="submit"
          v-bind="buttonProps('secondary')"
          color="negative"
          :label="auth.text('review.lockSubmit')"
          :loading="action.busy.value === 'lock'"
          :disable="email.trim() === ''"
        />
      </form>
    </AccountSection>

    <AccountSection :title="auth.text('review.title')">
      <ul v-if="accounts.length > 0" class="ba-list">
        <li
          v-for="account in accounts"
          :key="account.id"
          class="ba-list__item"
          data-testid="locked-account"
        >
          <div class="ba-list__text">
            <div class="ba-list__name">{{ account.email }}</div>
            <div class="ba-list__meta">
              {{
                auth.text("review.lockedOn", { date: format(account.lockedAt) })
              }}
            </div>
            <div class="ba-list__meta">
              {{
                isApproved(account)
                  ? auth.text("review.codeSent", {
                      date: format(account.resetApprovedUntil!)
                    })
                  : auth.text("review.resetFrom", {
                      date: format(account.resetAllowedAt)
                    })
              }}
              ·
              {{
                auth.text("review.deleteFrom", {
                  date: format(account.deleteAllowedAt)
                })
              }}
            </div>
          </div>
          <q-btn
            v-bind="buttonProps('link')"
            :label="
              auth.text(
                isApproved(account) ? 'review.resendCode' : 'review.sendCode'
              )
            "
            :disable="!isPast(account.resetAllowedAt)"
            :loading="action.busy.value === `reset-${account.id}`"
            @click="sendCode(account)"
          />
          <q-btn
            v-bind="buttonProps('link')"
            color="negative"
            :label="auth.text('review.delete')"
            :disable="!isPast(account.deleteAllowedAt)"
            :loading="action.busy.value === `delete-${account.id}`"
            @click="toDelete = account"
          />
        </li>
      </ul>
      <p v-else-if="loaded" class="ba-section__body">{{
        auth.text("review.empty")
      }}</p>
    </AccountSection>

    <AuthDialog
      :model-value="confirming === 'lock'"
      :title="auth.text('review.lockConfirmTitle')"
      :body="auth.text('review.lockConfirmBody', { email: email.trim() })"
      @update:model-value="confirming = null"
    >
      <div class="ba-actions">
        <q-btn
          v-bind="buttonProps('danger')"
          :label="auth.text('review.lockSubmit')"
          @click="lock"
        />
      </div>
    </AuthDialog>
    <AuthDialog
      :model-value="toDelete !== null"
      :title="auth.text('review.deleteConfirmTitle')"
      :body="
        auth.text('review.deleteConfirmBody', { email: toDelete?.email ?? '' })
      "
      @update:model-value="toDelete = null"
    >
      <div class="ba-actions">
        <q-btn
          v-bind="buttonProps('danger')"
          :label="auth.text('review.delete')"
          @click="remove"
        />
      </div>
    </AuthDialog>
  </div>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { onMounted, shallowRef } from "vue";

import { useBetterAuthStore, type LockedAccount } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

/**
 * For the support team: lock an account (remove its passkeys right away), then after
 * the waits send a reset code or delete the account. Needs the reviewer role on your
 * server (by default: admin). Put it on a page with `meta: { roles: ["admin"] }`.
 */
const auth = useBetterAuthStore();
const action = useAuthAction();
const { inputProps, buttonProps, ownRootClass, ownRootStyle } = useUi();
const accounts = shallowRef<LockedAccount[]>([]);
const loaded = shallowRef(false);
const email = shallowRef("");
const confirming = shallowRef<"lock" | null>(null);
const toDelete = shallowRef<LockedAccount | null>(null);

async function load() {
  const result = await auth.listLockedAccounts();
  if (result.data) accounts.value = result.data;
  else action.error.value = result.error;
  loaded.value = true;
}

const isPast = (value: string | null | undefined) =>
  !!value && new Date(value).getTime() <= Date.now();

const isApproved = (account: LockedAccount) =>
  !!account.resetApprovedUntil && !isPast(account.resetApprovedUntil);

async function lock() {
  confirming.value = null;
  const address = email.value.trim().toLowerCase();
  const result = await action.run("lock", () => auth.lockAccount(address));
  if (result && !result.error) {
    action.notice.value = auth.text("review.lockDone", { email: address });
    email.value = "";
    await load();
  }
}

async function sendCode(account: LockedAccount) {
  const result = await action.run(`reset-${account.id}`, () =>
    auth.sendResetCode(account.email)
  );
  if (result && !result.error) {
    action.notice.value = auth.text("review.codeDone", {
      email: account.email
    });
    await load();
  }
}

async function remove() {
  const account = toDelete.value;
  toDelete.value = null;
  if (!account) return;
  const result = await action.run(`delete-${account.id}`, () =>
    auth.deleteLockedAccount(account.id)
  );
  if (result && !result.error) {
    action.notice.value = auth.text("review.deleteDone", {
      email: account.email
    });
    await load();
  }
}

function format(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

onMounted(load);
</script>
