<template>
  <AuthView
    :title="auth.text(backup ? 'passkeyName.backupTitle' : 'passkeyName.title')"
    :body="auth.text(backup ? 'passkeyName.backupBody' : 'passkeyName.body')"
    :error="flow.error"
    :focus-title="false"
  >
    <template #header>
      <p class="ba-step">{{
        auth.text("common.step", { step: flow.setupStep ?? 1, total: 3 })
      }}</p>
    </template>
    <form class="ba-form" novalidate @submit.prevent="save">
      <q-input
        v-model="name"
        v-bind="inputProps"
        maxlength="64"
        :label="auth.text('passkeyName.label')"
        :disable="flow.busy !== null"
        autofocus
      />
      <q-btn
        type="submit"
        v-bind="buttonProps('main')"
        :label="auth.text('common.continue')"
        :loading="flow.busy === 'name' || flow.busy === 'backup-code'"
        :disable="name.trim() === ''"
      />
    </form>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { computed, shallowRef } from "vue";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("PasskeyNameScreen");
const { inputProps, buttonProps } = useUi();
const backup = computed(() => flow.step === "name-backup-key");
const name = shallowRef(
  flow.newPasskey?.name?.trim() ||
    (backup.value ? auth.text("passkeyName.defaultBackup") : guessDeviceName())
);

function save() {
  return flow.namePasskey(name.value);
}

/** "Chrome on Mac" and the like, as a starting point the user can change. */
function guessDeviceName(): string {
  if (typeof navigator === "undefined") return "";
  const agent = navigator.userAgent;
  const os = /iPhone/.test(agent)
    ? "iPhone"
    : /iPad/.test(agent)
      ? "iPad"
      : /Android/.test(agent)
        ? "Android"
        : /Mac/.test(agent)
          ? "Mac"
          : /Windows/.test(agent)
            ? "Windows"
            : /Linux/.test(agent)
              ? "Linux"
              : "";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Firefox\//.test(agent)
      ? "Firefox"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Safari\//.test(agent)
          ? "Safari"
          : "";
  return [browser, os].filter(Boolean).join(" on ");
}
</script>
