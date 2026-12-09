import type { App } from "vue";

import BetterAuthAccount from "./components/BetterAuthAccount.vue";
import BetterAuthLogin from "./components/BetterAuthLogin.vue";

/** Makes <BetterAuthLogin> and <BetterAuthAccount> available in every page. */
// A plain boot function (no Quasar import), so it works with every Quasar CLI version
export default ({ app }: { app: App }) => {
  app.component("BetterAuthLogin", BetterAuthLogin);
  app.component("BetterAuthAccount", BetterAuthAccount);
};

declare module "vue" {
  interface GlobalComponents {
    BetterAuthLogin: typeof BetterAuthLogin;
    BetterAuthAccount: typeof BetterAuthAccount;
  }
}
