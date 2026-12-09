/**
 * Quasar App Extension prompts script
 * https://quasar.dev/app-extensions/development-guide/prompts-api
 */

import { definePromptsScript } from "#q-app";
import { cancel, intro, isCancel, outro, text } from "@clack/prompts";

export default definePromptsScript(async () => {
  intro("Better Auth for Quasar");

  const baseURL = await text({
    message: "Where does your Better Auth server run?",
    placeholder: "http://localhost:3000",
    defaultValue: "http://localhost:3000",
    validate: value => {
      if (!value) return undefined; // the default is used
      try {
        new URL(value);
        return undefined;
      } catch {
        return "Enter a full URL, like https://api.example.com";
      }
    }
  });

  if (isCancel(baseURL)) {
    cancel("Setup cancelled.");
    process.exit(0);
  }

  outro("You can change this later in src/boot/better-auth.ts");

  return { baseURL: baseURL.replace(/\/+$/, "") };
});
