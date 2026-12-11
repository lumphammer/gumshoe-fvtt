import type {
  ElementState,
  StateLayer,
} from "@lumphammer/investigator-fvtt-types";

/**
 * One way for an element to be in a state: its own attributes or
 * pseudo-classes (`self`), or a visually hidden input's (`input.is`), when
 * the element stands for it: the label or span after it (`next`), or
 * what's in that (`inNext`).
 */
export interface StateCondition {
  self?: string;
  input?: { is: string; at: "next" | "inNext" };
}

/** Where a state's rules go, and what an element in that state is. */
export interface StateDefinition {
  /** The cascade layer its defaults are in. */
  defaultLayer: string;
  /** The cascade layer a theme's changes to it go in. */
  themeLayer: string;
  /** The ways to be in it: any of them. */
  conditions: StateCondition[];
  /** The selectors for an element (a class, or nothing: anything) in it. */
  selectors: (element: string) => string[];
}

const where = (selector: string) => (selector ? `:where(${selector})` : "");

/**
 * The selector for an element (a class, or nothing) in several states at
 * once, one condition of each; or none, if they can't all hold (a stand-in
 * after an input and one in what's after it). The first (`primary`) is as
 * specific as on its own; the others are in `:where()`, adding nothing, so
 * a combination is as specific as its first state, and wins a tie by coming
 * after it.
 */
export function stateSelector(
  element: string,
  [primary, ...others]: readonly StateCondition[],
): string | undefined {
  const all = [primary, ...others];
  const at = all.find(({ input }) => input)?.input?.at;
  if (all.some(({ input }) => input && input.at !== at)) return undefined;
  const self =
    (primary.self ?? "") + others.map(({ self }) => where(self ?? "")).join("");
  if (at === undefined) return `${element}${self}`;
  const is = all.filter(({ input }) => input).map(({ input }) => input!.is);
  if (primary.input) {
    const input = `input${primary.input.is}${others
      .filter(({ input }) => input)
      .map(({ input }) => where(input!.is))
      .join("")}`;
    return at === "next"
      ? `${input} + ${element}${self}:is(label, span)`
      : `${input} + :is(label, span) > ${element}${self}`;
  }
  // only the others stand in for an input: all of that adds nothing
  const input = `input${is.join("")}`;
  return at === "next"
    ? `:where(${input}) + ${element}${self}:where(:is(label, span))`
    : `:where(${input} + :is(label, span)) > ${element}${self}`;
}

/** A state's definition, from its layers and conditions. */
const state = (
  layers: { defaultLayer: string; themeLayer: string },
  conditions: StateCondition[],
): StateDefinition => ({
  ...layers,
  conditions,
  selectors: (element) =>
    conditions.map((condition) => stateSelector(element, [condition])!),
});

/**
 * A state layer's layers: its defaults in its `default` sub-layer, and a
 * theme's changes in its `theme` sub-layer, after it, so they win whatever
 * their specificity (a theme's own, everywhere, are less specific than a
 * default's `[data-inv-theme] …`).
 */
const feedbackLayers = (layer: string) => ({
  defaultLayer: `${layer}.default`,
  themeLayer: `${layer}.theme`,
});

/**
 * An element state's layer: its defaults and a theme's changes to them are
 * in the same one, as a recipe's are, so a theme's patches the default (it's
 * scoped, and as specific, or more), and `all: "revert-layer"` in it drops
 * the default, back to the element's own look.
 */
const elementLayers = (layer: string) => ({
  defaultLayer: layer,
  themeLayer: layer,
});

/**
 * The state layers (`states.css`, docs/theming.md "States"): feedback that
 * looks the same on anything, whatever its class. `states.css` has the
 * defaults, with the same selectors (a test checks).
 */
export const stateLayers: Record<StateLayer, StateDefinition> = {
  hoverFeedback: state(feedbackLayers("system.states.hover"), [
    {
      self: '[data-interactive]:not(:disabled, [aria-disabled="true"], [data-disabled]):hover',
    },
  ]),
  dropTarget: state(feedbackLayers("system.states.drop"), [
    { self: ':is([data-drop-state="ready"], [data-drop-state="over"])' },
  ]),
  focusRing: state(feedbackLayers("system.states.focus"), [
    { self: ":focus-visible" },
    // a visually hidden input shows focus on what stands for it, after it
    { input: { is: ":focus-visible", at: "next" } },
  ]),
};

/**
 * What a visually hidden input's state shows on: the label or span that
 * stands for it, after it (a tab, a CheckButtons label, a checkbox's box),
 * and what's in that (a checkbox's tick). Only a label or span, as for
 * `focusRing`, so a button that merely follows a disabled input isn't
 * disabled.
 */
const standIns = (is: string): StateCondition[] => [
  { input: { is, at: "next" } },
  { input: { is, at: "inNext" } },
];

/**
 * The element states (docs/theming.md "States"): what an element is, rather
 * than feedback on it. Each recipe has the ones it styles
 * (`elementStateDefaults.ts`, which generates their defaults' CSS and the
 * recipes' types), and a theme can style only those, for a recipe's
 * elements, never everywhere. They come after the recipes, and before the
 * state layers, in this order, so a later one wins: a disabled button that's
 * pressed looks disabled, and focus still shows on anything.
 */
export const elementStates: Record<ElementState, StateDefinition> = {
  // the current one of several: a tab, the page you're on
  selected: state(elementLayers("system.states.selected"), [
    {
      self: ':is([aria-current="page"], [aria-current="true"], [aria-selected="true"], [data-selected])',
    },
  ]),
  // on: a switch (Radix's `data-state`), a checkbox
  checked: state(elementLayers("system.states.checked"), [
    { self: ':is(:checked, [data-state="checked"])' },
    ...standIns(":checked"),
  ]),
  // a toggle button that's down, or a label standing for a checked radio
  pressed: state(elementLayers("system.states.pressed"), [
    { self: ':is([aria-pressed="true"], [data-pressed])' },
  ]),
  invalid: state(elementLayers("system.states.invalid"), [
    { self: '[aria-invalid="true"]' },
  ]),
  disabled: state(elementLayers("system.states.disabled"), [
    {
      self: ':is(:disabled, [disabled], [aria-disabled="true"], [data-disabled])',
    },
    ...standIns(":disabled"),
  ]),
};

/**
 * Every state, in the order of their layers (`states.css`): a later one's
 * rules go over an earlier one's.
 */
export const stateOrder: readonly (ElementState | StateLayer)[] = [
  ...(Object.keys(elementStates) as ElementState[]),
  ...(Object.keys(stateLayers) as StateLayer[]),
];

export const isStateLayer = (name: string): name is StateLayer =>
  Object.hasOwn(stateLayers, name);

export const isElementState = (name: string): name is ElementState =>
  Object.hasOwn(elementStates, name);

/**
 * What a style's nested selector (in a theme's `base`, `variants` or
 * compound variant, or in a recipe) looks like when it's an element state,
 * which belongs in `states` instead: the attributes and pseudo-classes in
 * that state's selectors, and Panda's condition for it.
 */
export const elementStateTells: Record<ElementState, RegExp> = {
  selected: /\[(aria-current|aria-selected|data-selected)\b|^_selected$/,
  checked: /:checked\b|\[data-state=["']?checked|^_checked$/,
  pressed: /\[(aria-pressed|data-pressed)\b|^_pressed$/,
  invalid: /\[aria-invalid\b|:invalid\b|^_invalid$/,
  disabled:
    /:disabled\b|\[(disabled|aria-disabled|data-disabled)\b|^_disabled$/,
};
