<template>
  <div :class="['ba-view', ownRootClass]" :style="ownRootStyle">
    <AccountSection
      :title="auth.text('review.title')"
      :error="action.error.value"
      :notice="action.notice.value"
    >
      <ul v-if="requests.length > 0" class="ba-list">
        <li
          v-for="request in requests"
          :key="request.id"
          class="ba-list__item"
          data-testid="recovery-request"
        >
          <div class="ba-list__text">
            <div class="ba-list__name">{{ request.email }}</div>
            <div class="ba-list__meta">
              {{
                auth.text("review.requested", {
                  date: format(request.createdAt)
                })
              }}
              ·
              {{
                request.status === "approved"
                  ? auth.text("review.approved")
                  : auth.text("review.reviewableFrom", {
                      date: format(request.reviewableAt)
                    })
              }}
            </div>
            <div v-if="request.userAgent" class="ba-list__meta">
              {{ request.ipAddress }} {{ request.userAgent }}
            </div>
          </div>
          <template v-if="request.status === 'awaiting_review'">
            <q-btn
              v-bind="buttonProps('link')"
              :label="auth.text('review.approve')"
              :disable="!isReviewable(request)"
              :loading="action.busy.value === `approve-${request.id}`"
              @click="decide('approve', request.id)"
            />
            <q-btn
              v-bind="buttonProps('link')"
              color="negative"
              :label="auth.text('review.deny')"
              :loading="action.busy.value === `deny-${request.id}`"
              @click="decide('deny', request.id)"
            />
          </template>
        </li>
      </ul>
      <p v-else-if="loaded" class="ba-section__body">{{
        auth.text("review.empty")
      }}</p>
    </AccountSection>

    <AccountSection
      :title="auth.text('review.resetHeading')"
      :body="auth.text('review.resetBody')"
    >
      <form class="ba-form" novalidate @submit.prevent="reset">
        <q-input
          v-model="email"
          v-bind="inputProps"
          type="email"
          autocomplete="off"
          :label="auth.text('common.email')"
        />
        <q-btn
          type="submit"
          v-bind="buttonProps('secondary')"
          :label="auth.text('review.resetSubmit')"
          :loading="action.busy.value === 'reset'"
          :disable="email.trim() === ''"
        />
      </form>
    </AccountSection>
  </div>
</template>

<script setup lang="ts">
import { QBtn, QInput } from "quasar";
import { onMounted, shallowRef } from "vue";

import { useBetterAuthStore, type RecoveryRequestSummary } from "../store";
import AccountSection from "./AccountSection.vue";
import { useAuthAction } from "./use-auth-action";
import { useUi } from "./use-ui";

/**
 * For team members who review account recovery requests. Needs the reviewer role
 * on your server (by default: admin). Put it on a page with `meta: { roles: ["admin"] }`.
 */
const auth = useBetterAuthStore();
const action = useAuthAction();
const { inputProps, buttonProps, ownRootClass, ownRootStyle } = useUi();
const requests = shallowRef<RecoveryRequestSummary[]>([]);
const loaded = shallowRef(false);
const email = shallowRef("");

async function load() {
  const result = await auth.listRecoveryRequests();
  if (result.data) requests.value = result.data;
  else action.error.value = result.error;
  loaded.value = true;
}

function isReviewable(request: RecoveryRequestSummary) {
  return new Date(request.reviewableAt).getTime() <= Date.now();
}

async function decide(choice: "approve" | "deny", id: string) {
  const result = await action.run(`${choice}-${id}`, () =>
    choice === "approve" ? auth.approveRecovery(id) : auth.denyRecovery(id)
  );
  if (result && !result.error) await load();
}

async function reset() {
  const address = email.value.trim().toLowerCase();
  const result = await action.run("reset", () =>
    auth.resetUserPasskeys(address)
  );
  if (result && !result.error) {
    action.notice.value = auth.text("review.resetDone", { email: address });
    email.value = "";
    await load();
  }
}

function format(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

onMounted(load);
</script>
