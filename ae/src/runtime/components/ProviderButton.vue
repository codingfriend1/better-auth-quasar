<template>
  <q-btn
    v-bind="buttonProps('provider')"
    :class="{ 'ba-provider--icon': iconOnly }"
    :aria-label="iconOnly ? label : undefined"
    :title="iconOnly ? label : undefined"
    :loading="flow.busy === provider"
    @click="flow.signInWithProvider(provider)"
  >
    <!-- eslint-disable-next-line vue/no-v-html -- static, trusted SVG from providers.ts -->
    <span v-if="look.logo" class="ba-provider__logo" v-html="look.logo" />
    <span v-if="!iconOnly || !look.logo">{{
      iconOnly ? look.name : label
    }}</span>
  </q-btn>
</template>

<script setup lang="ts">
import { QBtn } from "quasar";
import { computed } from "vue";

import { useBetterAuthStore } from "../store";
import { providerLook } from "./providers";
import { useSignInFlowFromParent } from "./use-sign-in-flow";
import { useUi } from "./use-ui";

const props = defineProps<{
  /** A provider configured on your server, e.g. "google". */
  provider: string;
  /** Show only the logo. The full "Continue with Google" stays available to screen readers. */
  iconOnly?: boolean | undefined;
}>();

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("ProviderButton");
const { buttonProps } = useUi();
const look = computed(() => providerLook(props.provider));
const label = computed(() =>
  auth.text("signIn.withProvider", { provider: look.value.name })
);
</script>
