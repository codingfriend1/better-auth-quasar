<template>
  <q-page padding>
    <p>Only users with the admin role can see this page.</p>
    <RecoveryReviewQueue />
  </q-page>
</template>

<script setup lang="ts">
import { RecoveryReviewQueue } from "quasar-app-extension-better-auth-quasar";

definePage({ meta: { roles: ["admin"] } });
</script>
