<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <q-card
      :class="[rootClass, 'ba-dialog']"
      :style="rootStyle"
      :dark="ui.dark ?? undefined"
    >
      <!-- With a title: a standard confirmation with a Cancel link -->
      <AuthView
        v-if="title"
        :title="title"
        :body="body"
        :error="error"
        :level="2"
        :focus-title="focusTitle"
      >
        <slot />
        <template #footer>
          <q-btn
            v-close-popup
            v-bind="buttonProps('link')"
            :label="auth.text('common.cancel')"
          />
        </template>
      </AuthView>
      <!-- Without a title: the content brings its own screen -->
      <slot v-else />
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ClosePopup, QBtn, QCard, QDialog } from "quasar";

import type { AuthError } from "../errors";
import { useBetterAuthStore } from "../store";
import AuthView from "./AuthView.vue";
import { useUi } from "./use-ui";

defineProps<{
  modelValue: boolean;
  title?: string | undefined;
  body?: string | undefined;
  error?: AuthError | null | undefined;
  focusTitle?: boolean | undefined;
}>();

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

const vClosePopup = ClosePopup;
const auth = useBetterAuthStore();
const { ui, buttonProps, rootClass, rootStyle } = useUi();
</script>
