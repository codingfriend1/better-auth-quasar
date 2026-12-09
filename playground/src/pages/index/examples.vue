<template>
  <q-page padding class="q-py-lg">
    <div class="examples">
      <h1 class="text-h5 q-mt-none">Customizing examples</h1>
      <p class="text-grey-8">
        Each tab is a working example from the docs. Sign-ins here stay on this
        page.
      </p>

      <q-tabs
        v-model="tab"
        dense
        no-caps
        align="left"
        active-color="primary"
        class="q-mb-lg"
      >
        <q-tab name="themes" label="Themes" />
        <q-tab name="dialog" label="In a dialog" />
        <q-tab name="custom" label="Your own layout" />
        <q-tab name="account" label="Account with your own section" />
        <q-tab name="looks" label="Try the ui option" />
      </q-tabs>

      <q-tab-panels v-model="tab" animated>
        <q-tab-panel name="themes">
          <q-btn-toggle
            v-model="theme"
            no-caps
            unelevated
            toggle-color="primary"
            class="q-mb-lg"
            :options="[
              { label: 'Tidepool: budgeting, dark', value: 'tidepool' },
              { label: 'Crumb: bakery, friendly', value: 'crumb' },
              { label: 'Harbor Health: patient portal', value: 'harbor' }
            ]"
          />
          <TidepoolSignIn v-if="theme === 'tidepool'" @signed-in="signedIn" />
          <CrumbSignIn v-else-if="theme === 'crumb'" @signed-in="signedIn" />
          <HarborSignIn v-else @signed-in="signedIn" />
        </q-tab-panel>

        <q-tab-panel name="dialog" class="text-center">
          <q-btn
            unelevated
            no-caps
            color="primary"
            label="Sign in"
            @click="dialogOpen = true"
          />
          <q-dialog v-model="dialogOpen">
            <q-card class="q-pa-lg" style="width: 440px; max-width: 100%">
              <BetterAuthLogin :redirect="false" @signed-in="dialogSignedIn" />
            </q-card>
          </q-dialog>
        </q-tab-panel>

        <q-tab-panel name="custom">
          <CustomSignIn />
        </q-tab-panel>

        <q-tab-panel name="account">
          <BetterAuthAccount
            v-if="auth.isAuthenticated"
            :ui="{ shape: 'square', dense: true }"
          >
            <template #after-sections>
              <AccountSection
                title="Email updates"
                body="Choose which emails you'd like to get from us."
                :notice="saved ? 'Saved.' : null"
              >
                <q-toggle
                  v-model="productNews"
                  label="Product news"
                  @update:model-value="saved = true"
                />
              </AccountSection>
            </template>
          </BetterAuthAccount>
          <p v-else class="text-center">Sign in first to see this example.</p>
        </q-tab-panel>
        <q-tab-panel name="looks">
          <div class="looks-controls">
            <q-select
              v-model="look.inputStyle"
              :options="inputStyles"
              label="inputStyle"
              dense
              outlined
            />
            <q-select
              v-model="look.shape"
              :options="shapes"
              label="shape"
              dense
              outlined
            />
            <q-select
              v-model="look.color"
              :options="colors"
              label="color"
              dense
              outlined
            />
            <q-select
              v-model="look.socialButtons"
              :options="socialButtonStyles"
              label="socialButtons"
              dense
              outlined
            />
            <q-toggle v-model="look.dense" label="dense" />
          </div>
          <code class="looks-code">:ui="{{ JSON.stringify(look) }}"</code>
          <BetterAuthLogin
            :redirect="false"
            :ui="look"
            class="q-mt-lg"
            @signed-in="signedIn"
          />
        </q-tab-panel>
      </q-tab-panels>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import {
  AccountSection,
  useBetterAuthStore,
  type UiOptions
} from "quasar-app-extension-better-auth-quasar";
import { useQuasar } from "quasar";
import { reactive, shallowRef } from "vue";

import CustomSignIn from "@/components/examples/CustomSignIn.vue";
import CrumbSignIn from "@/components/examples/themes/CrumbSignIn.vue";
import HarborSignIn from "@/components/examples/themes/HarborSignIn.vue";
import TidepoolSignIn from "@/components/examples/themes/TidepoolSignIn.vue";

const $q = useQuasar();
const auth = useBetterAuthStore();
const tab = shallowRef("themes");
const theme = shallowRef("tidepool");
const dialogOpen = shallowRef(false);
const productNews = shallowRef(true);
const saved = shallowRef(false);

const look = reactive<UiOptions>({
  inputStyle: "outlined",
  shape: "default",
  dense: false,
  color: "primary",
  socialButtons: "full"
});
const inputStyles = [
  "outlined",
  "filled",
  "standout",
  "underlined",
  "borderless"
];
const shapes = ["default", "rounded", "square"];
const socialButtonStyles = ["full", "icons"];
const colors = ["primary", "secondary", "accent", "dark"];

function signedIn() {
  $q.notify({ type: "positive", message: "Signed in." });
}

function dialogSignedIn() {
  dialogOpen.value = false;
  signedIn();
}
</script>

<style scoped>
.examples {
  max-width: 960px;
  margin-inline: auto;
}

.looks-controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  align-items: center;
}

.looks-code {
  display: block;
  margin-top: 12px;
  font-size: 0.8125rem;
  color: #555;
}
</style>
