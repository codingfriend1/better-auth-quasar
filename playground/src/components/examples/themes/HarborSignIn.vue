<!--
  Harbor Health, a patient portal: calm, high contrast and easy to read
  for every age. ui: defaults, full-width social buttons with their names.
-->
<template>
  <div class="harbor">
    <header class="harbor__bar">
      <div class="harbor__brand">
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <rect width="34" height="34" rx="9" fill="#1F4E8C" />
          <path
            d="M10 8v18M24 8v18M10 17h14"
            stroke="#fff"
            stroke-width="3"
            stroke-linecap="round"
          />
          <path
            d="M6 27c3.5-2 6.5-2 10 0s6.5 2 12 0"
            stroke="#8FC1F0"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
          />
        </svg>
        <span>Harbor Health</span>
      </div>
      <a class="harbor__help" href="tel:+15550142000">Help: (555) 014-2000</a>
    </header>

    <main class="harbor__main">
      <p class="harbor__lead">
        See test results, message your care team and manage appointments.
      </p>
      <BetterAuthLogin
        :redirect="false"
        :providers="['google', 'microsoft', 'apple']"
        :ui="{ dark: false }"
        @signed-in="emit('signed-in')"
      >
        <template #footer="{ step, go }">
          <span v-if="step === 'sign-in'">New patient?</span>
          <span v-else>Already registered?</span>
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            class="ba-link"
            :label="step === 'sign-in' ? 'Create your account' : 'Sign in'"
            @click="go(step === 'sign-in' ? 'sign-up' : 'sign-in')"
          />
        </template>
      </BetterAuthLogin>
    </main>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{ "signed-in": [] }>();
</script>

<style scoped>
.harbor {
  --q-primary: #1f4e8c;
  overflow: hidden;
  border: 1px solid #d5dde8;
  border-radius: 12px;
  background: #f5f8fc;
  color: #13233a;
  font-family: system-ui, "Segoe UI", Roboto, sans-serif;
}

.harbor__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 24px;
  border-bottom: 1px solid #d5dde8;
  background: #fff;
}

.harbor__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.125rem;
  font-weight: 650;
}

.harbor__help {
  color: #1f4e8c;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.harbor__main {
  padding: 48px 20px 56px;
}

.harbor__main :deep(.ba-root) {
  /* Larger, higher-contrast text for a broad audience */
  --ba-width: 440px;
  --ba-text: #13233a;
  --ba-muted: #42536b;
  --ba-border: #b9c5d6;
  padding: 36px 32px;
  border: 1px solid #d5dde8;
  border-radius: 12px;
  background: #fff;
  font-size: 1.0625rem;
}

@media (max-width: 480px) {
  .harbor__main {
    padding: 28px 12px 36px;
  }

  .harbor__main :deep(.ba-root) {
    padding: 28px 20px;
  }
}

.harbor__main :deep(.ba-button.q-btn) {
  min-height: 52px;
  font-size: 1.0625rem;
}

.harbor__lead {
  max-width: 440px;
  margin: 0 auto 20px;
  color: #42536b;
  font-size: 1.0625rem;
  line-height: 1.5;
  text-align: center;
}
</style>
