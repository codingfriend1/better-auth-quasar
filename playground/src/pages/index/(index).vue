<template>
  <q-page class="flex flex-center">
    <div v-if="auth.isLoading">Checking your session…</div>
    <div
      v-else-if="auth.isAuthenticated"
      class="column items-center q-gutter-sm"
    >
      <div>Signed in as {{ auth.user?.email }}</div>
      <div>Admin: {{ auth.hasRole("admin") ? "yes" : "no" }}</div>
      <q-btn
        flat
        no-caps
        color="primary"
        label="Get a JWT"
        @click="showToken"
      />
      <code v-if="token" class="token">{{ token }}</code>
      <q-btn flat no-caps color="primary" label="Account" to="/account" />
    </div>
    <div v-else class="column items-center q-gutter-sm">
      <div>You're signed out.</div>
      <q-btn unelevated no-caps color="primary" label="Sign in" to="/sign-in" />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";

import { shallowRef } from "vue";

const auth = useBetterAuthStore();
const token = shallowRef<string | null>(null);

async function showToken() {
  token.value = await auth.getToken();
}
</script>

<style scoped>
.token {
  max-width: 90vw;
  overflow-wrap: anywhere;
  font-size: 0.75rem;
}
</style>
