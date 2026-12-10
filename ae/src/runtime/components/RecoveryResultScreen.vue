<template>
  <!-- After recovery: the request is waiting for review, or it failed and the user chooses what happens -->
  <div>
    <AuthView
      v-if="flow.step === 'recovery-submitted'"
      :title="auth.text('recoverySubmitted.title')"
      :body="
        auth.text('recoverySubmitted.body', {
          date: flow.reviewableAt ? flow.formatDate(flow.reviewableAt) : '',
          email: flow.email
        })
      "
    >
      <q-btn
        v-bind="buttonProps('main')"
        :label="auth.text('recoverySubmitted.done')"
        @click="flow.go('sign-in')"
      />
    </AuthView>

    <AuthView
      v-else
      :title="auth.text('recoveryFailed.title')"
      :body="auth.text('recoveryFailed.body')"
      :error="flow.error"
      :notice="flow.notice"
    >
      <div v-if="!deleted" class="ba-actions">
        <q-btn
          v-bind="buttonProps('danger-quiet')"
          :label="auth.text('recoveryFailed.delete')"
          :disable="flow.busy !== null"
          @click="confirming = true"
        />
        <q-btn
          v-bind="buttonProps('secondary')"
          :label="auth.text('recoveryFailed.cancelSubscription')"
          :loading="flow.busy === 'cancel-subscription'"
          @click="flow.giveUp('cancel-subscription')"
        />
        <q-btn
          v-bind="buttonProps('secondary')"
          :label="auth.text('recoveryFailed.wait')"
          :loading="flow.busy === 'wait'"
          @click="flow.giveUp('wait')"
        />
      </div>
      <template #footer>
        <q-btn
          v-bind="buttonProps('link')"
          :label="auth.text('recovery.backToSignIn')"
          @click="flow.go('sign-in')"
        />
      </template>
    </AuthView>

    <AuthDialog
      v-model="confirming"
      :title="auth.text('recoveryFailed.deleteConfirmTitle')"
      :body="auth.text('recoveryFailed.deleteConfirmBody')"
      :error="flow.error"
    >
      <q-btn
        v-bind="buttonProps('danger')"
        :label="auth.text('recoveryFailed.deleteConfirm')"
        :loading="flow.busy === 'delete'"
        @click="deleteNow"
      />
    </AuthDialog>
  </div>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { shallowRef } from "vue";

import { useBetterAuthStore } from "../store";
import AuthDialog from "./AuthDialog.vue";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("RecoveryResultScreen");
const { buttonProps } = useUi();
const confirming = shallowRef(false);
const deleted = shallowRef(false);

async function deleteNow() {
  await flow.giveUp("delete");
  if (!flow.error) {
    confirming.value = false;
    deleted.value = true;
  }
}
</script>
