<template>
  <AccountSection
    v-if="auth.canExportData"
    :title="auth.text('account.dataHeading')"
    :notice="notice"
  >
    <template #actions>
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('account.downloadData')"
        @click="open"
      />
    </template>
  </AccountSection>

  <AuthDialog
    v-model="dialogOpen"
    :title="auth.text('dataExport.title')"
    :body="auth.text('dataExport.body')"
    :error="action.error.value"
  >
    <q-btn
      v-bind="buttonProps('main')"
      :label="auth.text('dataExport.submit')"
      :loading="action.busy.value !== null"
      @click="request"
    />
  </AuthDialog>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { shallowRef } from "vue";

import { useBetterAuthStore } from "../store";
import AccountSection from "./AccountSection.vue";
import AuthDialog from "./AuthDialog.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

/** Shown only when the app sets the `onDataExportRequest` option. */
const auth = useBetterAuthStore();
const action = useAuthAction();
const { buttonProps } = useUi();
const dialogOpen = shallowRef(false);
const notice = shallowRef<string | null>(null);

function open() {
  notice.value = null;
  action.clear();
  dialogOpen.value = true;
}

async function request() {
  const result = await action.run("export", () => auth.requestDataExport());
  if (result && !result.error) {
    dialogOpen.value = false;
    notice.value = auth.text("dataExport.done");
  }
}
</script>
