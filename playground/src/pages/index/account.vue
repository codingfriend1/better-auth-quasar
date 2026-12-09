<template>
  <q-page padding class="q-py-xl">
    <BetterAuthAccount />
  </q-page>
</template>

<script setup lang="ts">
definePage({ meta: { requiresAuth: true } });
</script>
