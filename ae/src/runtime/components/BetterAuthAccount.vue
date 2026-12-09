<template>
  <div class="ba-root">
    <Transition name="ba-step" mode="out-in">
      <!-- Account overview -->
      <AuthView
        v-if="view === 'overview'"
        key="overview"
        :title="auth.text('account.title')"
        :error="action.error.value"
        :focus-title="false"
      >
        <template v-if="action.error.value?.code === 'SESSION_NOT_FRESH'">
          <q-btn
            outline
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('deleteAccount.signInAgain')"
            @click="signInAgain"
          />
        </template>

        <section class="ba-section">
          <div class="ba-section__header">
            <h2 class="ba-section__title">{{
              auth.text("account.emailHeading")
            }}</h2>
            <p class="ba-section__body">{{ auth.text("account.emailBody") }}</p>
          </div>
          <div class="ba-account-email">{{ auth.user?.email }}</div>
          <span
            v-if="auth.user?.emailVerified"
            class="ba-status ba-status--ok"
            :title="auth.text('account.verifiedBody')"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"
              />
            </svg>
            {{ auth.text("account.verified") }}
            <span class="ba-sr-only">{{
              auth.text("account.verifiedBody")
            }}</span>
          </span>
          <span v-else class="ba-status ba-status--warn">{{
            auth.text("account.unverified")
          }}</span>
          <div
            v-if="notice?.section === 'email'"
            class="ba-alert ba-alert--notice"
            role="status"
            >{{ notice.message }}</div
          >
          <q-btn
            outline
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('account.changeEmail')"
            @click="go('change-email')"
          />
        </section>

        <section v-if="showPasskeys" class="ba-section">
          <div class="ba-section__header">
            <h2 class="ba-section__title">{{
              auth.text("account.passkeysHeading")
            }}</h2>
            <p class="ba-section__body">{{
              auth.text("account.passkeysBody")
            }}</p>
          </div>

          <ul v-if="passkeys.length > 0" class="ba-list">
            <li
              v-for="passkey in passkeys"
              :key="passkey.id"
              class="ba-list__item"
            >
              <div class="ba-list__text">
                <div class="ba-list__name">{{ passkeyName(passkey) }}</div>
                <div class="ba-list__meta">
                  {{
                    auth.text("account.passkeyCreated", {
                      date: formatDate(passkey.createdAt)
                    })
                  }}
                </div>
              </div>
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                class="ba-link"
                :label="auth.text('account.renamePasskey')"
                :aria-label="`${auth.text('account.renamePasskey')} ${passkeyName(passkey)}`"
                @click="openRename(passkey)"
              />
              <q-btn
                flat
                dense
                no-caps
                class="ba-link ba-danger"
                :label="auth.text('account.removePasskey')"
                :aria-label="`${auth.text('account.removePasskey')} ${passkeyName(passkey)}`"
                @click="dialog = { kind: 'remove-passkey', passkey }"
              />
            </li>
          </ul>
          <p v-else-if="passkeysLoaded" class="ba-section__body">{{
            auth.text("account.passkeysEmpty")
          }}</p>
          <div
            v-if="notice?.section === 'passkeys'"
            class="ba-alert ba-alert--notice"
            role="status"
            >{{ notice.message }}</div
          >

          <q-btn
            outline
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('account.addPasskey')"
            :loading="action.busy.value === 'add-passkey'"
            @click="addPasskey"
          />
        </section>

        <section v-if="auth.canExportData" class="ba-section">
          <h2 class="ba-section__title">{{
            auth.text("account.dataHeading")
          }}</h2>
          <div
            v-if="notice?.section === 'data'"
            class="ba-alert ba-alert--notice"
            role="status"
            >{{ notice.message }}</div
          >
          <q-btn
            outline
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('account.downloadData')"
            @click="dialog = { kind: 'export-data' }"
          />
        </section>

        <section class="ba-section">
          <div class="ba-actions">
            <q-btn
              outline
              no-caps
              color="primary"
              class="ba-button"
              :label="auth.text('account.signOut')"
              :loading="action.busy.value === 'sign-out'"
              @click="signOut"
            />
            <q-btn
              flat
              no-caps
              class="ba-button ba-danger"
              :label="auth.text('account.deleteAccount')"
              @click="dialog = { kind: 'delete-account' }"
            />
          </div>
        </section>
      </AuthView>

      <!-- Change email: enter the new address -->
      <AuthView
        v-else-if="view === 'change-email'"
        key="change-email"
        :title="auth.text('changeEmail.title')"
        :body="auth.text('changeEmail.body')"
        :error="action.error.value"
        :focus-title="false"
      >
        <form class="ba-form" novalidate @submit.prevent="sendEmailChangeCode">
          <q-input
            v-model="newEmail"
            outlined
            class="ba-input"
            type="email"
            inputmode="email"
            autocomplete="email"
            autocapitalize="none"
            spellcheck="false"
            :label="auth.text('changeEmail.newEmail')"
            autofocus
          />
          <q-btn
            type="submit"
            unelevated
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('changeEmail.submit')"
            :loading="action.busy.value === 'email'"
          />
        </form>
        <q-btn
          v-if="action.error.value?.code === 'SESSION_NOT_FRESH'"
          outline
          no-caps
          color="primary"
          class="ba-button"
          :label="auth.text('deleteAccount.signInAgain')"
          @click="signInAgain"
        />
        <template #footer>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            class="ba-link"
            :label="auth.text('common.cancel')"
            @click="go('overview')"
          />
        </template>
      </AuthView>

      <!-- Change email: enter the passcode sent to the new address -->
      <PasscodeForm
        v-else-if="view === 'change-email-code'"
        key="change-email-code"
        :email="newEmail"
        :verify="confirmEmailChange"
        :resend="() => auth.sendEmailChangeCode(newEmail)"
        @back="go('change-email')"
      />
    </Transition>

    <!-- Confirmations -->
    <q-dialog :model-value="dialog !== null" @update:model-value="closeDialog">
      <q-card v-if="dialog" class="ba-root ba-dialog">
        <AuthView
          v-if="dialog.kind === 'rename-passkey'"
          :title="auth.text('account.renamePasskeyTitle')"
          :error="dialogAction.error.value"
          :focus-title="false"
        >
          <form class="ba-form" novalidate @submit.prevent="renamePasskey">
            <q-input
              v-model="passkeyNewName"
              outlined
              class="ba-input"
              maxlength="64"
              :label="auth.text('account.passkeyName')"
              autofocus
            />
            <q-btn
              type="submit"
              unelevated
              no-caps
              color="primary"
              class="ba-button"
              :label="auth.text('account.save')"
              :loading="dialogAction.busy.value !== null"
              :disable="passkeyNewName.trim() === ''"
            />
          </form>
          <template #footer>
            <q-btn
              v-close-popup
              flat
              dense
              no-caps
              color="primary"
              class="ba-link"
              :label="auth.text('common.cancel')"
            />
          </template>
        </AuthView>

        <AuthView
          v-else-if="dialog.kind === 'remove-passkey'"
          :title="auth.text('account.removePasskeyTitle')"
          :body="
            auth.text('account.removePasskeyBody', {
              name: passkeyName(dialog.passkey)
            })
          "
          :error="dialogAction.error.value"
        >
          <q-btn
            unelevated
            no-caps
            color="negative"
            class="ba-button"
            :label="auth.text('account.removePasskeyConfirm')"
            :loading="dialogAction.busy.value !== null"
            @click="removePasskey(dialog.passkey)"
          />
          <template #footer>
            <q-btn
              v-close-popup
              flat
              dense
              no-caps
              color="primary"
              class="ba-link"
              :label="auth.text('common.cancel')"
            />
          </template>
        </AuthView>

        <AuthView
          v-else-if="dialog.kind === 'export-data'"
          :title="auth.text('dataExport.title')"
          :body="auth.text('dataExport.body')"
          :error="dialogAction.error.value"
        >
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('dataExport.submit')"
            :loading="dialogAction.busy.value !== null"
            @click="requestDataExport"
          />
          <template #footer>
            <q-btn
              v-close-popup
              flat
              dense
              no-caps
              color="primary"
              class="ba-link"
              :label="auth.text('common.cancel')"
            />
          </template>
        </AuthView>

        <AuthView
          v-else-if="dialog.kind === 'delete-account'"
          :title="auth.text('deleteAccount.title')"
          :body="auth.text('deleteAccount.body')"
          :error="dialogAction.error.value"
        >
          <q-btn
            v-if="dialogAction.error.value?.code === 'SESSION_NOT_FRESH'"
            unelevated
            no-caps
            color="primary"
            class="ba-button"
            :label="auth.text('deleteAccount.signInAgain')"
            @click="signInAgain"
          />
          <q-btn
            v-else
            unelevated
            no-caps
            color="negative"
            class="ba-button"
            :label="auth.text('deleteAccount.submit')"
            :loading="dialogAction.busy.value !== null"
            @click="deleteAccount"
          />
          <template #footer>
            <q-btn
              v-close-popup
              flat
              dense
              no-caps
              color="primary"
              class="ba-link"
              :label="auth.text('common.cancel')"
            />
          </template>
        </AuthView>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ClosePopup, QBtn, QCard, QDialog, QInput } from "quasar";
import { onMounted, shallowRef } from "vue";
import { useRouter } from "vue-router";

import { useBetterAuthStore, type Passkey } from "../store";
import AuthView from "./AuthView.vue";
import PasscodeForm from "./PasscodeForm.vue";
import { useAuthAction } from "./use-auth-action";
import { usePasskeysAvailable } from "./use-passkeys-available";

type View = "overview" | "change-email" | "change-email-code";
type Dialog =
  | { kind: "rename-passkey"; passkey: Passkey }
  | { kind: "remove-passkey"; passkey: Passkey }
  | { kind: "export-data" }
  | { kind: "delete-account" };

const vClosePopup = ClosePopup;

const auth = useBetterAuthStore();
const router = useRouter();
const action = useAuthAction();
const dialogAction = useAuthAction();

const view = shallowRef<View>("overview");
const dialog = shallowRef<Dialog | null>(null);
const newEmail = shallowRef("");
const passkeys = shallowRef<Passkey[]>([]);
const passkeysLoaded = shallowRef(false);
const passkeyNewName = shallowRef("");
/** A confirmation shown inside the section it belongs to, so it's seen where the user is looking. */
const notice = shallowRef<{
  section: "email" | "passkeys" | "data";
  message: string;
} | null>(null);

const showPasskeys = usePasskeysAvailable();

function go(next: View) {
  action.clear();
  notice.value = null;
  view.value = next;
}

function closeDialog() {
  dialog.value = null;
  dialogAction.clear();
}

function closeDialogAndConfirm(section: "passkeys" | "data", message?: string) {
  closeDialog();
  notice.value = message ? { section, message } : null;
}

// ── Email ────────────────────────────────────────────────────────────────

async function sendEmailChangeCode() {
  const result = await action.run("email", () =>
    auth.sendEmailChangeCode(newEmail.value)
  );
  if (result && !result.error) go("change-email-code");
}

async function confirmEmailChange(code: string) {
  const result = await auth.changeEmail(newEmail.value, code);
  if (!result.error) {
    go("overview");
    notice.value = {
      section: "email",
      message: auth.text("changeEmail.done", {
        email: newEmail.value.trim().toLowerCase()
      })
    };
    newEmail.value = "";
  }
  return result;
}

// ── Passkeys ─────────────────────────────────────────────────────────────

async function loadPasskeys() {
  const result = await auth.listPasskeys();
  if (result.data) passkeys.value = result.data;
  passkeysLoaded.value = true;
}

async function addPasskey() {
  const result = await action.run("add-passkey", () => auth.addPasskey());
  if (result && !result.error) {
    notice.value = {
      section: "passkeys",
      message: auth.text("account.passkeyAdded")
    };
    await loadPasskeys();
  }
}

function openRename(passkey: Passkey) {
  passkeyNewName.value = passkey.name ?? "";
  dialog.value = { kind: "rename-passkey", passkey };
}

async function renamePasskey() {
  if (dialog.value?.kind !== "rename-passkey") return;
  const { id } = dialog.value.passkey;
  const result = await dialogAction.run("rename", () =>
    auth.renamePasskey(id, passkeyNewName.value)
  );
  if (result && !result.error) {
    closeDialogAndConfirm("passkeys");
    await loadPasskeys();
  }
}

async function removePasskey(passkey: Passkey) {
  const result = await dialogAction.run("remove", () =>
    auth.removePasskey(passkey.id)
  );
  if (result && !result.error) {
    closeDialogAndConfirm("passkeys");
    await loadPasskeys();
  }
}

function passkeyName(passkey: Passkey) {
  return passkey.name?.trim() || auth.text("account.passkeyUnnamed");
}

function formatDate(value: Date | string) {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

// ── Data, sign out, delete ───────────────────────────────────────────────

async function requestDataExport() {
  const result = await dialogAction.run("export", () =>
    auth.requestDataExport()
  );
  if (result && !result.error)
    closeDialogAndConfirm("data", auth.text("dataExport.done"));
}

async function signOut() {
  await action.run("sign-out", () => auth.signOut());
  void router.replace(auth.options.routes.afterSignOut);
}

async function deleteAccount() {
  const result = await dialogAction.run("delete", () => auth.deleteAccount());
  if (result && !result.error) {
    closeDialog();
    void router.replace(auth.options.routes.afterSignOut);
  }
}

/** Sensitive changes need a recent sign-in. Sign out and come back here afterwards. */
async function signInAgain() {
  closeDialog();
  await auth.signOut();
  void router.replace({
    path: auth.options.routes.signIn,
    query: { redirect: auth.options.routes.account }
  });
}

onMounted(() => {
  if (showPasskeys.value) void loadPasskeys();
});
</script>
