<template>
  <section
    :class="['ba-view', ownRootClass]"
    :style="ownRootStyle"
    :aria-labelledby="headingId"
  >
    <header class="ba-view__header">
      <component
        :is="`h${level ?? 1}`"
        :id="headingId"
        ref="heading"
        class="ba-view__title"
        tabindex="-1"
      >
        {{ title }}
      </component>
      <p v-if="body" class="ba-view__body">{{ body }}</p>
      <slot name="header" />
    </header>

    <AuthAlert :error="error" :notice="notice" />

    <slot />

    <footer v-if="$slots.footer" class="ba-view__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<script setup lang="ts">
import { onMounted, useId, useTemplateRef } from "vue";

import type { AuthError } from "../errors";
import AuthAlert from "./AuthAlert.vue";
import { useUi } from "./use-ui";
import "./auth.css";

const props = defineProps<{
  title: string;
  body?: string | undefined;
  error?: AuthError | null | undefined;
  notice?: string | null | undefined;
  /** Heading level of the title. Default: 1. */
  level?: 1 | 2 | 3 | undefined;
  /** Move keyboard and screen reader focus to the title when shown. Default: true. */
  focusTitle?: boolean | undefined;
}>();

const { ownRootClass, ownRootStyle } = useUi();
const headingId = useId();
const heading = useTemplateRef<HTMLElement>("heading");

onMounted(() => {
  // Screen readers announce the new step; skipped when an input takes focus instead
  if (props.focusTitle !== false) heading.value?.focus({ preventScroll: true });
});
</script>
