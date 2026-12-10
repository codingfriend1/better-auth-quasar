<!--
  Tidepool, a budgeting app: a dark card on a deep-water background.
  ui: dark fields, logo-only social buttons in one row.
-->
<template>
  <div class="tidepool">
    <svg
      class="tidepool__waves"
      viewBox="0 0 800 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0 120 C 150 80, 250 160, 400 120 S 650 80, 800 120" />
      <path d="M0 150 C 150 110, 250 190, 400 150 S 650 110, 800 150" />
      <path d="M0 180 C 150 140, 250 220, 400 180 S 650 140, 800 180" />
    </svg>

    <div class="tidepool__card">
      <BetterAuthLogin
        :redirect="false"
        :providers="['google', 'microsoft', 'apple']"
        :ui="{ dark: true, socialButtons: 'icons' }"
        @signed-in="emit('signed-in')"
      >
        <template #header>
          <div class="tidepool__brand">
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="17" fill="#5EC4B6" />
              <path
                d="M7 17c3-3 5-3 8 0s5 3 8 0 5-3 6-1"
                stroke="#0B2B33"
                stroke-width="2.4"
                fill="none"
                stroke-linecap="round"
              />
              <path
                d="M7 23c3-3 5-3 8 0s5 3 8 0 5-3 6-1"
                stroke="#0B2B33"
                stroke-width="2.4"
                fill="none"
                stroke-linecap="round"
                opacity=".55"
              />
            </svg>
            <span>Tidepool</span>
          </div>
        </template>
      </BetterAuthLogin>
      <p class="tidepool__note">
        No password to remember. You sign in with a passkey on your device.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{ "signed-in": [] }>();
</script>

<style scoped>
.tidepool {
  /* Brand colors for everything inside, including Quasar's own "primary" */
  --q-primary: #5ec4b6;
  position: relative;
  display: grid;
  place-items: center;
  min-height: 680px;
  padding: 48px 20px;
  overflow: hidden;
  border-radius: 20px;
  background: radial-gradient(
    120% 80% at 50% 0%,
    #12404a 0%,
    #0b2b33 55%,
    #071c22 100%
  );
  font-family: "Avenir Next", "Segoe UI", system-ui, sans-serif;
}

.tidepool__waves {
  position: absolute;
  inset: auto 0 0;
  width: 100%;
  height: 200px;
  fill: none;
  stroke: rgba(94, 196, 182, 0.14);
  stroke-width: 1.5;
}

.tidepool__card {
  position: relative;
  width: 100%;
  max-width: 420px;
  padding: 36px 32px 28px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 18px;
  background: rgba(10, 36, 43, 0.82);
  box-shadow: 0 30px 60px -30px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(6px);
}

.tidepool__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 28px;
  color: #e6f4f1;
  font-size: 1.25rem;
  font-weight: 600;
  letter-spacing: 0.01em;
}

/* Light accent, so the main button gets dark text for contrast */
.tidepool :deep(.ba-button.bg-primary) {
  color: #06262c !important;
}

.tidepool :deep(.ba-root) {
  --ba-text: #e6f4f1;
  --ba-muted: rgba(230, 244, 241, 0.66);
  --ba-border: rgba(230, 244, 241, 0.16);
}

.tidepool__note {
  margin: 20px 0 0;
  color: rgba(230, 244, 241, 0.55);
  font-size: 0.8125rem;
  line-height: 1.5;
  text-align: center;
}
</style>
