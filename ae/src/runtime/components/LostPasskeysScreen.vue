<template>
  <!-- For accounts that turned off email passcodes: only support can turn them back on -->
  <AuthView
    :title="auth.text('lostPasskeys.title')"
    :body="
      support
        ? auth.text('lostPasskeys.body', { email: support })
        : auth.text('lostPasskeys.bodyNoEmail')
    "
    :error="flow.error"
    :notice="flow.notice"
  >
    <div class="ba-actions">
      <q-btn
        v-if="support"
        v-bind="buttonProps('main')"
        type="a"
        :href="mailto"
        :label="auth.text('lostPasskeys.emailSupport')"
      />
      <q-btn
        v-bind="buttonProps('secondary')"
        :label="auth.text('lostPasskeys.sendCode')"
        :loading="flow.busy === 'email'"
        @click="flow.sendCode"
      />
    </div>
    <template #footer>
      <q-btn
        v-bind="buttonProps('link')"
        :label="auth.text('common.back')"
        @click="flow.go('choose-method')"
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
const mailto = computed(() => {
  const subject = encodeURIComponent(auth.text("lostPasskeys.emailSubject"));
  const body = encodeURIComponent(
    auth.text("lostPasskeys.emailBody", { email: flow.email })
  );
  return `mailto:${support}?subject=${subject}&body=${body}`;
});
</script>
