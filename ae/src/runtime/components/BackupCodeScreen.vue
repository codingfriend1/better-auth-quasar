<template>
  <AuthView
    :title="auth.text('backupCode.title')"
    :body="auth.text('backupCode.body')"
    :error="error ?? flow?.error"
    :notice="notice"
    :level="level"
  >
    <template v-if="flow" #header>
      <p class="ba-step">{{
        auth.text("common.step", { step: 3, total: 3 })
      }}</p>
    </template>

    <div class="ba-backup-code">
      <span class="ba-sr-only">{{ auth.text("backupCode.label") }}</span>
      <code class="ba-backup-code__value" data-testid="backup-code">{{
        shownCode
      }}</code>
      <div class="ba-backup-code__tools">
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('common.copy')"
          @click="copy"
        />
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('common.download')"
          @click="download"
        />
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('common.print')"
          @click="print"
        />
      </div>
    </div>

    <q-checkbox
      v-model="saved"
      :label="auth.text('backupCode.confirm')"
      :dark="ui.dark ?? undefined"
      :color="ui.color"
    />
    <q-btn
      v-bind="buttonProps('main')"
      :label="auth.text('backupCode.finish')"
      :loading="busy || flow?.busy === 'finish'"
      :disable="!saved"
      @click="done"
    />
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn, QCheckbox } from "quasar";
import { computed, shallowRef } from "vue";

import type { AuthError } from "../errors";
import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

/**
 * Shows a new backup code once, with copy, download and print, and asks the user
 * to confirm they wrote it down. Inside <BetterAuthLogin> it needs no props.
 */
const props = defineProps<{
  /** The code to show. Default: the one created during sign-up. */
  code?: string | undefined;
  error?: AuthError | null | undefined;
  /** Shows a spinner on Finish. */
  busy?: boolean | undefined;
  level?: 1 | 2 | 3 | undefined;
}>();

const emit = defineEmits<{
  /** The user confirmed they wrote it down. */
  done: [];
}>();

const auth = useBetterAuthStore();
const flow = props.code ? null : useSignInFlowFromParent("BackupCodeScreen");
const { ui, buttonProps } = useUi();
const saved = shallowRef(false);
const notice = shallowRef<string | null>(null);
const shownCode = computed(() => props.code ?? flow?.backupCode ?? "");

function fileText() {
  return auth.text("backupCode.fileText", {
    email: auth.user?.email ?? "",
    code: shownCode.value
  });
}

async function copy() {
  try {
    await navigator.clipboard.writeText(shownCode.value);
    notice.value = auth.text("common.copied");
  } catch {
    // Clipboard blocked: the code is still on screen to write down
  }
}

function download() {
  const url = URL.createObjectURL(
    new Blob([fileText()], { type: "text/plain" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = auth.text("backupCode.fileName");
  link.click();
  URL.revokeObjectURL(url);
}

function print() {
  const page = window.open("", "_blank", "width=480,height=320");
  if (!page) return;
  const pre = page.document.createElement("pre");
  pre.textContent = fileText();
  pre.style.font = "16px monospace";
  page.document.body.append(pre);
  page.print();
  page.close();
}

function done() {
  if (flow) void flow.finishSetup();
  else emit("done");
}
</script>
