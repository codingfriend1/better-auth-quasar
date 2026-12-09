import { defineConfig } from "oxfmt";

export default defineConfig({
  $schema: "./node_modules/oxfmt/configuration_schema.json",

  ignorePatterns: [
    "**/node_modules/",
    "/ae/src/templates/",
    "/playground/dist/",
    "/playground/quasar.config.*.temporary.compiled*",
    "/playground/.quasar/",
    "/playground/src-cordova/",
    "/playground/src-capacitor/",
    "/playground/src/router/typed-router.d.ts",
    // The original UX spec, kept exactly as written
    "/authentication-flow.md",
    "/test-results/",
    "/playwright-report/"
  ],

  printWidth: 80,
  arrowParens: "avoid",
  bracketSpacing: true,
  bracketSameLine: false,
  htmlWhitespaceSensitivity: "strict",
  semi: true,
  singleQuote: false,
  quoteProps: "as-needed",
  trailingComma: "none",
  useTabs: false,
  vueIndentScriptAndStyle: false
});
