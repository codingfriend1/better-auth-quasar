<template>
  <section class="ba-view" :aria-labelledby="headingId">
    <header class="ba-view__header">
      <h1 :id="headingId" ref="heading" class="ba-view__title" tabindex="-1">{{
        title
      }}</h1>
      <p v-if="body" class="ba-view__body">{{ body }}</p>
      <slot name="header" />
    </header>

    <div v-if="error" class="ba-alert ba-alert--error" role="alert">{{
      error.message
    }}</div>
    <div v-else-if="notice" class="ba-alert ba-alert--notice" role="status">{{
      notice
    }}</div>

    <slot />

    <footer v-if="$slots.footer" class="ba-view__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<script setup lang="ts">
import { onMounted, useId, useTemplateRef } from "vue";

import type { AuthError } from "../errors";
import "./auth.css";

const props = defineProps<{
  title: string;
  body?: string | undefined;
  error?: AuthError | null | undefined;
  notice?: string | null | undefined;
  /** Move keyboard and screen reader focus to the title when shown. Default: true. */
  focusTitle?: boolean | undefined;
}>();

const headingId = useId();
const heading = useTemplateRef<HTMLElement>("heading");

onMounted(() => {
  // Screen readers announce the new step; skipped when an input takes focus instead
  if (props.focusTitle !== false) heading.value?.focus({ preventScroll: true });
});
</script>
