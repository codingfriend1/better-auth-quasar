import { defineBoot } from "#q-app";

import BetterAuthAccount from "./components/BetterAuthAccount.vue";
import BetterAuthLogin from "./components/BetterAuthLogin.vue";

/** Makes <BetterAuthLogin> and <BetterAuthAccount> available in every page. */
export default defineBoot(({ app }) => {
  app.component("BetterAuthLogin", BetterAuthLogin);
  app.component("BetterAuthAccount", BetterAuthAccount);
});

declare module "vue" {
  interface GlobalComponents {
    BetterAuthLogin: typeof BetterAuthLogin;
    BetterAuthAccount: typeof BetterAuthAccount;
  }
}
