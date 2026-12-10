<template>
  <!-- Lost your passkeys? Recovery goes through the support team, never self-service. -->
  <AuthView
    :title="auth.text('lostPasskeys.title')"
    :body="
      support
        ? auth.text('lostPasskeys.body', { email: support })
        : auth.text('lostPasskeys.bodyNoEmail')
    "
    :error="flow.error"
  >
    <ol class="ba-steps">
      <li>{{ auth.text("lostPasskeys.stepWrite") }}</li>
      <li>{{ auth.text("lostPasskeys.stepStolen") }}</li>
      <li>{{ auth.text("lostPasskeys.stepWait") }}</li>
      <li>{{ auth.text("lostPasskeys.stepCode") }}</li>
    </ol>
    <div class="ba-actions">
      <q-btn
        v-if="support"
        v-bind="buttonProps('main')"
        :label="auth.text('lostPasskeys.emailSupport')"
        :href="mailto"
        type="a"
      />
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('lostPasskeys.haveCode')"
        @click="flow.go('reset-email')"
      />
    </div>
    <template #footer>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('lostPasskeys.backToSignIn')"
        @click="flow.go('sign-in')"
      />
    </template>
  </AuthView>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { computed } from "vue";

import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("LostPasskeysScreen");
const { buttonProps } = useUi();
const support = auth.options.supportEmail;
const mailto = computed(
  () =>
    `mailto:${support}?subject=${encodeURIComponent(auth.text("lostPasskeys.emailSubject"))}`
);
</script>
