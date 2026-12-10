<template>
  <div :class="rootClass" :style="rootStyle">
    <slot name="header" />
    <AuthView :title="auth.text('account.title')" :focus-title="false">
      <slot name="before-sections" />
      <AccountEmail />
      <AccountPasskeys />
      <AccountEmailSignIn />
      <AccountData />
      <slot name="after-sections" />
      <AccountActions />
    </AuthView>
  </div>
</template>

<script setup lang="ts">
import type { UiOptions } from "../options";
import { useBetterAuthStore } from "../store";
import AccountActions from "./AccountActions.vue";
import AccountData from "./AccountData.vue";
import AccountEmail from "./AccountEmail.vue";
import AccountEmailSignIn from "./AccountEmailSignIn.vue";
import AccountPasskeys from "./AccountPasskeys.vue";
import AuthView from "./AuthView.vue";
import { provideUi } from "./use-ui";

const props = defineProps<{
  /** How it looks. Overrides the app's `ui` option for this component. */
  ui?: UiOptions | undefined;
}>();

defineSlots<{
  /** Above the page title, e.g. your logo. */
  header?: () => unknown;
  /** Your own sections, above the built-in ones. Wrap each in <AccountSection>. */
  "before-sections"?: () => unknown;
  /** Your own sections, above "Sign out" and "Delete account". */
  "after-sections"?: () => unknown;
}>();

const auth = useBetterAuthStore();
const { rootClass, rootStyle } = provideUi(() => props.ui);
</script>
