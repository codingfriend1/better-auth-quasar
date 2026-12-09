<template>
  <section
    :class="['ba-section', ownRootClass]"
    :style="ownRootStyle"
    :aria-labelledby="title ? headingId : undefined"
  >
    <div v-if="title || body" class="ba-section__header">
      <h2 v-if="title" :id="headingId" class="ba-section__title">{{
        title
      }}</h2>
      <p v-if="body" class="ba-section__body">{{ body }}</p>
    </div>
    <slot />
    <AuthAlert :error="error" :notice="notice" />
    <slot name="actions" />
  </section>
</template>

<script setup lang="ts">
import { useId } from "vue";

import type { AuthError } from "../errors";
import AuthAlert from "./AuthAlert.vue";
import { useUi } from "./use-ui";
import "./auth.css";

defineProps<{
  title?: string | undefined;
  body?: string | undefined;
  /** Shown inside the section, right where the user is looking. */
  error?: AuthError | null | undefined;
  notice?: string | null | undefined;
}>();

const headingId = useId();
const { ownRootClass, ownRootStyle } = useUi();
</script>
