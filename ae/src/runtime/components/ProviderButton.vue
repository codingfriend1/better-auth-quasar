<template>
  <q-btn
    v-bind="buttonProps('provider')"
    :loading="flow.busy === provider"
    @click="flow.signInWithProvider(provider)"
  >
    <!-- eslint-disable-next-line vue/no-v-html -- static, trusted SVG from providers.ts -->
    <span v-if="look.logo" class="ba-provider__logo" v-html="look.logo" />
    <span>{{ auth.text("signIn.withProvider", { provider: look.name }) }}</span>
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
}>();

const auth = useBetterAuthStore();
const flow = useSignInFlowFromParent("ProviderButton");
const { buttonProps } = useUi();
const look = computed(() => providerLook(props.provider));
</script>
