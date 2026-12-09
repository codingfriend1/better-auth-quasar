<template>
  <q-page padding>
    <p>Only users with the admin role can see this page.</p>
  </q-page>
</template>

<script setup lang="ts">
definePage({ meta: { roles: ["admin"] } });
</script>
