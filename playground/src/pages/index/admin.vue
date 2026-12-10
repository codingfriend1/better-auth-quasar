<template>
  <q-page padding>
    <p>Only users with the admin role can see this page.</p>

    <!-- A support tool: for a user who turned off email passcodes and lost their passkeys -->
    <q-card flat bordered class="support-card">
      <q-card-section>
        <div class="text-h6">Turn email passcodes back on</div>
        <p class="q-mb-none">
          Only after confirming it's really the account's owner. They can then
          sign in with a passcode and add a new passkey.
        </p>
      </q-card-section>
      <q-form class="q-pa-md q-gutter-sm" @submit="enable">
        <q-input v-model="email" outlined type="email" label="Customer email" />
        <q-btn
          type="submit"
          color="primary"
          label="Turn passcodes back on"
          :loading="busy"
          :disable="email.trim() === ''"
        />
        <div v-if="message" role="status">{{ message }}</div>
      </q-form>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { useBetterAuthStore } from "quasar-app-extension-better-auth-quasar";
import { shallowRef } from "vue";

definePage({ meta: { roles: ["admin"] } });

const auth = useBetterAuthStore();
const email = shallowRef("");
const busy = shallowRef(false);
const message = shallowRef("");

async function enable() {
  busy.value = true;
  const { error } = await auth.enableEmailSignInFor(email.value);
  busy.value = false;
  message.value = error
    ? error.message
    : `Email passcodes are on again for ${email.value.trim()}.`;
}
</script>

<style scoped>
.support-card {
  max-width: 480px;
}
</style>
