import {
  computed,
  inject,
  provide,
  type ComputedRef,
  type InjectionKey
} from "vue";

import { resolveUi, type ResolvedUi, type UiOptions } from "../options";
import { useBetterAuthStore } from "../store";

const uiKey: InjectionKey<ComputedRef<ResolvedUi>> = Symbol(
  "better-auth-quasar-ui"
);

/** The kinds of buttons used across the screens. */
export type ButtonKind =
  | "main"
  | "secondary"
  | "quiet"
  | "link"
  | "danger"
  | "danger-quiet"
  | "provider";

/**
 * Shares one look with every piece inside a component:
 * the app's `ui` option, overridden by a component's `ui` prop.
 */
export function provideUi(override: () => UiOptions | undefined) {
  const auth = useBetterAuthStore();
  const parent = inject(uiKey, null);
  const ui = computed(() =>
    resolveUi(override(), parent?.value ?? auth.options.ui)
  );
  provide(uiKey, ui);
  // A component can't inject what it provides itself, so hand it the helpers directly
  return uiHelpers(ui, false);
}

/** Props for Quasar inputs and buttons, so every screen looks the same. */
export function useUi() {
  const auth = useBetterAuthStore();
  const provided = inject(uiKey, null);
  return uiHelpers(
    provided ?? computed(() => auth.options.ui),
    provided === null
  );
}

function uiHelpers(ui: ComputedRef<ResolvedUi>, standalone: boolean) {
  const inputProps = computed(() => {
    const { inputStyle, shape, dense } = ui.value;
    return {
      outlined: inputStyle === "outlined",
      filled: inputStyle === "filled",
      // When focused, a standout field fills with the brand color
      standout:
        inputStyle === "standout" ? `bg-${ui.value.color} text-white` : false,
      borderless: inputStyle === "borderless",
      rounded:
        shape === "rounded" &&
        (inputStyle === "outlined" ||
          inputStyle === "filled" ||
          inputStyle === "standout"),
      square: shape === "square",
      dense,
      color: ui.value.color,
      dark: ui.value.dark ?? undefined,
      class: "ba-input"
    };
  });

  /** Corners come from the CSS (--ba-button-radius), so they follow `shape` everywhere. */
  function buttonProps(kind: ButtonKind) {
    const { dense, color } = ui.value;
    const base = { noCaps: true, dense: dense && kind !== "link" };
    switch (kind) {
      case "main":
        return { ...base, unelevated: true, color, class: "ba-button" };
      case "secondary":
        return { ...base, outline: true, color, class: "ba-button" };
      case "quiet":
        return { ...base, flat: true, color, class: "ba-button" };
      case "link":
        return { ...base, flat: true, dense: true, color, class: "ba-link" };
      case "danger":
        return {
          ...base,
          unelevated: true,
          color: "negative",
          class: "ba-button"
        };
      case "danger-quiet":
        return { ...base, flat: true, color: "negative", class: "ba-button" };
      case "provider":
        return { ...base, outline: true, class: "ba-button ba-provider" };
    }
  }

  /** Classes and style for an element that holds the screens; the CSS reads them. */
  const rootClass = computed(() => [
    "ba-root",
    `ba-root--shape-${ui.value.shape}`,
    `ba-root--field-${ui.value.inputStyle}`,
    {
      "ba-root--dense": ui.value.dense,
      "ba-root--dark": ui.value.dark === true,
      "ba-root--light": ui.value.dark === false
    }
  ]);
  const rootStyle = computed(() => ({
    "--ba-accent": `var(--q-${ui.value.color}, var(--q-primary))`
  }));

  /**
   * A screen or section used on its own, outside <BetterAuthLogin> or <BetterAuthAccount>,
   * styles itself as a root so it still looks right.
   */
  const ownRootClass = computed(() => (standalone ? rootClass.value : []));
  const ownRootStyle = computed(() =>
    standalone ? rootStyle.value : undefined
  );

  return {
    ui,
    inputProps,
    buttonProps,
    rootClass,
    rootStyle,
    ownRootClass,
    ownRootStyle
  };
}
