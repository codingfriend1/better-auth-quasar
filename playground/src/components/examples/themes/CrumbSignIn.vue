<!--
  Crumb, a neighborhood bakery's ordering app: friendly and rounded.
  ui: filled fields, pill-shaped buttons, logo-only social buttons.
-->
<template>
  <div class="crumb">
    <aside class="crumb__story">
      <div class="crumb__brand">
        <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
          <rect x="3" y="9" width="34" height="24" rx="12" fill="#B5446E" />
          <path
            d="M13 15l-2 12M20 14l0 14M27 15l2 12"
            stroke="#FFE6A7"
            stroke-width="2.6"
            stroke-linecap="round"
          />
        </svg>
        <span>Crumb</span>
      </div>

      <h2 class="crumb__headline"
        >Your usual, warm and ready when you arrive.</h2
      >

      <!-- A glimpse of what signing in gets you -->
      <div class="crumb__order" aria-hidden="true">
        <div class="crumb__order-row"
          ><span>Sourdough loaf</span><span>$8</span></div
        >
        <div class="crumb__order-row"
          ><span>2 × Cardamom bun</span><span>$9</span></div
        >
        <div class="crumb__order-ready">Ready at 8:15</div>
      </div>
    </aside>

    <div class="crumb__form">
      <BetterAuthLogin
        :redirect="false"
        :providers="['google', 'microsoft', 'apple']"
        :ui="{
          inputStyle: 'filled',
          shape: 'rounded',
          socialButtons: 'icons',
          dark: false
        }"
        @signed-in="emit('signed-in')"
      >
        <template #terms>
          <p class="crumb__terms">
            We'll only email you about your orders. You can change that any
            time.
          </p>
        </template>
      </BetterAuthLogin>
    </div>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{ "signed-in": [] }>();
</script>

<style scoped>
.crumb {
  --q-primary: #b5446e;
  display: grid;
  grid-template-columns: 1fr;
  overflow: hidden;
  border-radius: 28px;
  background: #fff;
  box-shadow:
    0 1px 0 rgba(60, 20, 30, 0.06),
    0 24px 48px -28px rgba(120, 40, 70, 0.35);
  font-family: ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif;
}

@media (min-width: 760px) {
  .crumb {
    grid-template-columns: 1fr 1fr;
  }
}

.crumb__story {
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 40px;
  background: #ffe6a7;
  color: #4a1730;
}

.crumb__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.375rem;
  font-weight: 700;
}

.crumb__headline {
  max-width: 14ch;
  margin: 0;
  font-size: clamp(1.75rem, 3.6vw, 2.5rem);
  line-height: 1.1;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.crumb__order {
  margin-top: auto;
  padding: 16px 18px;
  border-radius: 18px;
  background: #fff8e6;
  box-shadow: 0 10px 24px -16px rgba(74, 23, 48, 0.5);
  transform: rotate(-2deg);
  font-size: 0.9375rem;
}

.crumb__order-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 4px 0;
}

.crumb__order-ready {
  margin-top: 8px;
  padding-top: 10px;
  border-top: 1px dashed rgba(74, 23, 48, 0.25);
  color: #b5446e;
  font-weight: 700;
}

.crumb__form {
  display: grid;
  align-items: center;
  padding: 40px 32px;
}

/*
 * The filled field rounds only its top corners, so the button below it rounds
 * only its bottom corners and sits flush against it: one joined shape.
 * Applies to the email and email-code screens; on sign-up the terms sit between them.
 */
.crumb__form :deep(.ba-input + .ba-button.q-btn),
.crumb__form :deep(.ba-passcode + .ba-button.q-btn) {
  margin-top: -12px; /* cancels the form's gap */
  border-radius: 0 0 28px 28px;
}

.crumb__form :deep(.ba-passcode) {
  border-radius: 28px 28px 0 0;
}

.crumb__terms {
  margin: 0;
  color: rgba(0, 0, 0, 0.6);
  font-size: 0.8125rem;
  line-height: 1.45;
}
</style>
