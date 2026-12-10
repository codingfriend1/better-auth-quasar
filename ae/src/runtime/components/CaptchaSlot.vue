<template>
  <div v-if="auth.captchaEnabled" ref="slot" class="ba-captcha" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";

import { useBetterAuthStore } from "../store";

/**
 * Where the bot check (the `captcha` option) shows when it needs a click. Every built-in
 * screen has one; add it to your own sign-in form to keep the check inside it.
 * Empty, and takes no space, while nothing is showing.
 */
const auth = useBetterAuthStore();
const slot = useTemplateRef<HTMLElement>("slot");
let detach: (() => void) | undefined;

onMounted(() => {
  if (slot.value) detach = auth.attachCaptcha(slot.value);
});
onBeforeUnmount(() => detach?.());
</script>
