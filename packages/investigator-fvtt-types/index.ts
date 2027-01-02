import type * as CSS from "csstype";

export type {
  CatalogueRecipeShapes,
  PaletteVar,
  FontVar,
  ThemeFont,
  ThemeFonts,
  RecipeOverride,
  ElementState,
  StateLayer,
  ThemeCatalogue,
  ThemePalette,
  ThemeStyle,
  ThemeV2,
} from "./themeV2.js";
import type { ThemeV2 } from "./themeV2.js";

/**
 * A style object: CSS properties in camelCase (a number is pixels, as in
 * React's `style`, for properties that take a length), with nested rules
 * keyed by selector (`&:hover`, `& img`) or at-rule. These are Emotion's types
 * of the same names, copied (Emotion 11, `@emotion/serialize`), so styles
 * written for Emotion still fit, both ways, without depending on it.
 */
export type CSSProperties = CSS.PropertiesFallback<number | string>;
export type CSSPropertiesWithMultiValues = {
  [K in keyof CSSProperties]: CSSProperties[K] | ReadonlyArray<Extract<CSSProperties[K], string>>;
};
export type CSSPseudos = { [K in CSS.Pseudos]?: CSSObject };
// oxlint-disable-next-line no-empty-object-type -- an interface, not a type alias, so the type can refer to itself (as in Emotion)
export interface ArrayCSSInterpolation extends ReadonlyArray<CSSInterpolation> {}
export interface ComponentSelector {
  __emotion_styles: any;
}
export type Keyframes = {
  name: string;
  styles: string;
  anim: number;
  toString: () => string;
} & string;
export type InterpolationPrimitive =
  | null
  | undefined
  | boolean
  | number
  | string
  | ComponentSelector
  | Keyframes
  | SerializedStyles
  | CSSObject;
export type CSSInterpolation = InterpolationPrimitive | ArrayCSSInterpolation;
export interface CSSOthersObject {
  [propertiesName: string]: CSSInterpolation;
}
export interface CSSObject extends CSSPropertiesWithMultiValues, CSSPseudos, CSSOthersObject {}

/**
 * Emotion's serialised styles (from its `css` tag), which a theme's `global`
 * can still be: its CSS is used, and the keyframes it refers to.
 */
export interface SerializedStyles {
  name: string;
  styles: string;
  map?: string;
  next?: SerializedStyles;
}

/**
 * Essential colors for a theme. Some are typed as optional. If these are left
 * out they will be inferred from the others.
 */
export interface SeedColorsV1 {
  /**
   * callout color for clickable text and other "hot" items
   */
  accent: string;
  /**
   * when `accent is used as a background, this color should work as text over
   * it
   */
  accentContrast: string;
  /**
   * used for hover effect on hot items
   */
  glow: string;
  /**
   * tinting color used to indicate danger. Should be given as a bold, opaque
   * color, but may be blended in use.
   * @default red
   */
  danger?: string;
  /**
   * color used to indicate a warning, i.e. something less serious than
   * `danger`. Should be given as a bold, opaque color, but may be blended in
   * use.
   * @default amber
   */
  warning?: string;
  /**
   * tinting color used to indicate success. Should be given as a bold, opaque
   * color, but may be blended in use.
   */
  success?: string;
  /**
   * flat color to stand in as the background before images have loaded
   */
  wallpaper: string;
  /**
   * basic non-interactive text color
   */
  text: string;
  /**
   * background for buttons
   */
  backgroundButton: string;
  /**
   * The contract for this color is: if you layer this color over the
   * `rootElementStyle` or the `wallpaper` color, you will get a surface which
   * can be used for text in either the `text` or `accent` colors.
   */
  backgroundPrimary: string;

  /**
   * The contract for this color is
   * 1. the same as backgroundPrimary but should look less prominent (will be
   * used for inactive tabs)
   * 2. can also be layered *on top of* backgroundPrimary to create a
   * secondary panel
   * @see {@link backgroundPrimary}
   */
  backgroundSecondary: string;

  /**
   * Color used to outline controls
   * @default text
   */
  controlBorder?: string;
}

/**
 * A theme definition for INVESTIGATOR
 */
export interface ThemeSeedV1 {
  schemaVersion: "v1";
  /** The name of the theme. Use puns and allusions liberally. */
  displayName: string;
  /**
   * CSS block which will be inserted at the top of the browser document. This
   * is a good place for `@import` directives for loading fonts, e.g.
   *
   * ```
   * global: css`
      import url('https://fonts.googleapis.com/css2?family=Patrick+Hand+SC&display=swap');
    `,
   * ```
   *
   * (That `import` should have an @-sign in front of it but it messes with the
   * comment syntax.)
   */
  global?: SerializedStyles | string;
  /**
   * Will be applied to the root element of the themed area. This is a good
   * place to apply a wallpaper image. It is assumed that any window using this
   * style will always layer `backgroundPrimary` or `backgroundSecondary` over
   * it before adding text.
   */
  largeSheetRootStyle: CSSObject;
  /**
   * Will be applied to the root element of the themed area. This is a good
   * place to apply a wallpaper image. Unlike `largeSheetRootStyle`, text might
   * be applied directly onto this background. This is a good place to adjust
   * the background to make it directly usable. Without it, the
   * `largeSheetRootStyle` is used.
   */
  smallSheetRootStyle?: CSSObject;
  /**
   * These styles will be added to the app window for any <CSSReset>
   * unless `noStyleAppWindow` is given.
   */
  appWindowStyle?: CSSObject;
  /**
   * @deprecated Ignored. A class for the tabs, from before the catalogue: style
   * the tabs with `tabStyle` and the rest, or in ThemeV2, the `tabs` recipe.
   */
  tabClass?: string;
  /**
   * Base style for tabs
   */
  tabStyle?: CSSObject;
  /**
   * Will be applied to active tabs
   */
  tabActiveStyle?: CSSObject;
  /**
   * Object placed between tabs. This is a good place to add a border for the
   * "top" of the content container
   */
  tabSpacerStyle?: CSSObject;
  /**
   * Styles for the main content area of a tab
   */
  tabContentStyle?: CSSObject;
  /**
   * When the tabs don't fit in one row, they're laid out as a grid of buttons
   * instead. This is added to `tabStyle` for each of them.
   */
  tabWrappedStyle?: CSSObject;
  /**
   * Added to `tabStyle` and `tabWrappedStyle` for the active tab when the tabs
   * are in a grid (`tabActiveStyle` isn't used then). By default it has the
   * same background as `tabContentStyle`, to tie it to the content.
   */
  tabWrappedActiveStyle?: CSSObject;
  /**
   * Added to `tabContentStyle` when the tabs are in a grid, which doesn't join
   * on to the content area the way a row of tabs does
   */
  tabContentWrappedStyle?: CSSObject;
  /**
   * @deprecated Ignored. A class for panels, from before the catalogue: style
   * panels with `panelStylePrimary` and `panelStyleSecondary`, or in ThemeV2,
   * the `panel` recipe.
   */
  panelClass?: string;
  /**
   * Styles for primary panels
   */
  panelStylePrimary?: CSSObject;
  /**
   * Styles for secondary panels
   */
  panelStyleSecondary?: CSSObject;
  /**
   * Font string for block text.
   */
  bodyFont?: string;
  /**
   * Font string for title or label text.
   */
  displayFont?: string;
  /**
   * Case for title or label text, e.g. "uppercase" (the `font` shorthand in
   * `displayFont` can't set it). Defaults to none.
   */
  displayFontTextTransform?: CSSObject["textTransform"];
  /**
   * Styles for the fancy character sheet logo. See the LogoEditable component
   * for details.
   */
  logo: {
    /**
     * @deprecated Ignored: the logo's lettering is now sized to fit its width.
     */
    fontScaleFactor?: number;
    /**
     * These styles will be applied individually to the front text elements, so
     * you can do the `background-clip: text; color: transparent;` trick to get
     * gradient (or other image) text.
     */
    frontTextElementStyle: CSSObject;
    /**
     * These styles will be applied to the div that wraps both front text
     * elements. This is a place to apply styles which need to "encompass" both
     * elements, e.g. a border.
     */
    frontTextElementWrapperStyle?: CSSObject;
    /**
     * These styles will be applied to the rear text element. This is a good
     * place to add drop shadows because if you put them on the front element
     * while doing the `background-clip: text; color: transparent;` trick the
     * shadow will show through the text 🥺
     */
    rearTextElementStyle: CSSObject;
    /**
     * These styles will be applied to the div that wraps both rear text
     * elements. This is a place to apply styles which need to "encompass" both
     * elements, e.g. a border.
     */
    rearTextElementWrapperStyle?: CSSObject;
    /**
     * These styles will be applied to both text elements at once (actually to a
     * wrapper around them. This is a good place to apply `transform`s.
     */
    textElementsStyle: CSSObject;
    /**
     * These styles will be applied to the otherwise-empty div that goes behind
     * the text elements.
     */
    backdropStyle: CSSObject;
  };
  /**
   * Styles that apply to cards
   */
  cards?: {
    /**
     * Styles that apply to all cards
     */
    base?: Partial<CardStyles>;
    /**
     * Styles that apply to the area containing cards
     */
    area?: Partial<CardsAreaStyles>;
    /**
     * Styles that apply to specific card categories
     */
    categories?: Record<string, Partial<CardStyles>>;
  };

  /**
   * All the values in this collection should be parseable as CSS colors
   */
  colors: SeedColorsV1;

  /**
   * How the character sheets are laid out: `ThemeV2`'s `layout`. Defaults to
   * `"standard"` (as V1 themes always were); `"full-frame"` gives a V1 theme
   * the see-through titlebar without converting it to V2.
   */
  layout?: ThemeV2["layout"];

  /** @deprecated Ignored: nothing has read it for a long time. */
  notesCssClasses?: {
    scopingContainer?: string;
    pcNote?: string;
    npcNote?: string;
    itemNote?: string;
  };
}

export interface CardsAreaStyles {
  /** Horizontal spacing between cards */
  horizontalSpacing: string;
  /** Vertical spacing between cards */
  verticalSpacing: string;
}

/** Styles for a card */
export interface CardStyles {
  /** The style for the card itself */
  backdropStyle: CSSObject;
  /** The style for the bit of text above the main card content */
  supertitleStyle: CSSObject;
  /** The style for the title of the card */
  titleStyle: CSSObject;
  /** The style for the subtitle of the card */
  subtitleStyle: CSSObject;
  /** The style for the content of the card */
  descriptionStyle: CSSObject;
  /** The style for the effect of the card */
  effectStyle: CSSObject;
  /** Styles applied when hovering over the card */
  hoverStyle: CSSObject;
}

/**
 * A definition for a countable value that all PCs or NPCs will have
 */
export interface Stat {
  min?: number;
  max?: number;
  default: number;
  name: string;
  /**
   * Where a PC's sheet shows this stat: with the name and personal details
   * (the default), or on the combat tab (e.g. Hit threshold). NPCs ignore it.
   */
  placement?: StatPlacement;
}

export type StatPlacement = "header" | "combat";

export type EquipmentFieldMetadata = {
  name: string;
  /**
   * Whether people with Limited permission on the item can see this field
   * (default true)
   */
  visibleToLimited?: boolean;
} & (
  | {
      type: "string";
      default: string;
    }
  | {
      type: "number";
      default: number;
      min?: number;
      max?: number;
    }
  | {
      type: "checkbox";
      default: boolean;
    }
);

export interface EquipmentCategory {
  name: string;
  fields: Record<string, EquipmentFieldMetadata>;
}

export type PersonalDetailType = "text" | "item";

export interface PersonalDetail {
  name: string;
  type: PersonalDetailType;
  /**
   * It's a Drive: the character can resist it (losing Stability) or obey it
   * (gaining some back), as in Trail of Cthulhu 2e (PG p. 109). Defaults to
   * false.
   */
  drive?: boolean;
}

/**
 * An ability category. Abilities refer to their category by its name.
 */
export interface AbilityCategory {
  name: string;
  /**
   * Path to an image marking the category's abilities on the character sheet,
   * when they're all in one list. Only its shape is used: it's drawn as a mask
   * in the sheet's text colour.
   */
  iconPath?: string;
}

/**
 * An ability category in a preset: a plain string is a category with that
 * name, and no icon.
 */
export type AbilityCategoryInPreset = string | AbilityCategory;

/**
 * How a character sheet lists a kind of ability: under a heading for each
 * category, or all together by name, each marked with its category's icon.
 */
export type AbilityLayout = "grouped" | "list";

/**
 * Whether classic initiative goes by the rating of a combatant's initiative
 * ability, with its current pool breaking ties, or the other way round (as in
 * Trail of Cthulhu 2e, PG p. 92).
 */
export type InitiativeOrder = "ratingThenPool" | "poolThenRating";

export interface PresetV1 {
  schemaVersion: "v1";
  /** The name that this preset will appear as in the Foundry UI */
  displayName: string;
  /**
   * The id of the theme to use. If you are registering a custom theme, it
   * should match the id you used.
   */
  defaultThemeName: string;
  /**
   * Categories for investigative abilities, e.g. "Academic", "Interpersonal"
   */
  investigativeAbilityCategories: AbilityCategoryInPreset[];
  /**
   * Categories for general abilities. For many systems, this will just be
   * "General".
   */
  generalAbilityCategories: AbilityCategoryInPreset[];
  /**
   * List of ability names that can be used in combat.
   * This may be removed in future in favour or just flagging abilities as
   * "combat usable".
   */
  combatAbilities: string[];
  /**
   * What do we call the main, short descriptive text for a PC in this system?
   */
  occupationLabel: string;
  /**
   * What personalDetails do we need?
   * This replaces the old shortNotes config.
   */
  personalDetails?: PersonalDetail[];
  /**
   * What groups of notes to we need per character?
   */
  longNotes: string[];
  /**
   * What compendium packs should be automatically added to new PCs
   */
  newPCPacks: string[];
  /**
   * What compendium packs should be automatically added to new NPCs
   */
  newNPCPacks: string[];
  /**
   * Can abilities be boosted in this system?
   */
  useBoost?: boolean;
  /**
   * When the GM sets a test's Difficulty, do players see only whether it
   * succeeded, and not the number?
   */
  hideTestDifficulty?: boolean;
  /**
   * The Difficulty a test starts with, which the tester can change: a number,
   * or null to ask the GM for it before the dice are rolled. Defaults to 4.
   */
  defaultTestDifficulty?: number | null;
  /**
   * Use the optional Exhausted condition (Trail of Cthulhu 2e, PG p. 101)?
   * While a character has the Exhausted status, their General tests are at +1
   * Difficulty, their opponents' Hit Thresholds are +1, and a 24h refresh
   * gives back only half the points spent from their General pools (rounded
   * up), then clears it. General abilities can be set to exhaust their owner
   * when their pool reaches 0. Defaults to off.
   */
  useExhaustion?: boolean;
  /**
   * Does being Hurt (or worse) affect more than attacks (Trail of Cthulhu 2e,
   * PG p. 90)? While a character is, their General tests are at +1
   * Difficulty (except with Health, to stay conscious), and spending
   * Investigative points asks first. Their opponents' Hit Thresholds are +1
   * whether this is on or not. Defaults to off.
   */
  useHurtPenalties?: boolean;
  /**
   * Use the Surprised status (GUMSHOE SRD; Trail of Cthulhu 2e, PG pp. 84,
   * 92)? While a character has it, their General tests are at +2 Difficulty,
   * their opponents' Hit Thresholds are +2, and they act last (with classic
   * initiative). It's cleared when the round ends. Defaults to off.
   */
  useSurprise?: boolean;
  /**
   * Are surprised targets easier to hit (Trail of Cthulhu 2e, PG pp. 84, 92)?
   * Their Hit Threshold is -2. Only applies with `useSurprise` and damage
   * application. Defaults to off.
   */
  surpriseLowersHitThreshold?: boolean;
  /**
   * Does darkness make targets harder to hit (Trail of Cthulhu 2e, PG p. 97;
   * Fall of DELTA GREEN, p. 084; Night's Black Agents)? Each scene can say
   * how dark it is, and each target on an attack's card can be changed. How
   * much it adds to their Hit Threshold depends on the range. Only applies
   * with damage application. Defaults to off.
   */
  useDarkness?: boolean;
  /**
   * Use Mastery (Trail of Cthulhu 2e's optional Pulp rule, PG p. 85)? A PC
   * with a rating of 8 or more in a General ability, except Stability, can
   * spend 1 point on an extra die for a test or an attack, and take the higher
   * of the two. Defaults to off.
   */
  useMastery?: boolean;
  /**
   * How many General abilities a PC can refresh in a safe haven (Trail of
   * Cthulhu 2e, PG p. 115; Night's Black Agents, p. 92). Defaults to 0, for
   * none: the action isn't offered.
   */
  havenRefreshCount?: number;
  /**
   * The names of the General abilities which can't be refreshed in a safe
   * haven. Any that a full refresh leaves alone can't be either.
   */
  havenExcludedAbilities?: string[];
  /**
   * Do PCs test to stay conscious (Trail of Cthulhu 2e, PG p. 90) when their
   * Health first drops below 0, and when it first leaves them Seriously
   * Wounded? The Difficulty is how far below 0 it is, and they can lower it
   * further for a bonus. Defaults to off.
   */
  useConsciousnessTests?: boolean;
  /**
   * What happens when a character tests a General ability they have a rating
   * of 0 in, unless the ability has its own rules. Defaults to the forgiving
   * rule: anyone can test anything, with no penalty (GUMSHOE SRD, p. 55).
   * The `damageModifier` doesn't apply to tests.
   */
  zeroRatedTests?: ZeroRatedRules;
  /**
   * What happens when a character attacks with a General ability they have a
   * rating of 0 in, unless the ability has its own rules. Most GUMSHOE games
   * let anyone fight, but badly ("Fighting Without Abilities": -2 damage).
   * Defaults to no penalty. The `difficultyModifier` is added to the target's
   * Hit Threshold.
   */
  zeroRatedAttacks?: ZeroRatedRules;
  /**
   * What string to use when a PC's occupation is empty
   * Defaults to "Investigator"
   */
  genericOccupation: string;
  /**
   * Should empty investigative categories be shown? Default is yes, because
   * in most GUMSHOE games, characters will have a smattering of abuilities
   * across all the categories. But in some, the categories represent
   * professional specialisations and you don't want to see e.g. Warrior
   * abilities on your Sorceror sheet.
   */
  showEmptyInvestigativeCategories?: boolean;
  /**
   * How character sheets list investigative abilities: "grouped" under a
   * heading for each category (the default), or as one "list", by name, with
   * each category's icon (see `AbilityCategory`) beside its abilities.
   */
  investigativeAbilityLayout?: AbilityLayout;
  /**
   * How character sheets list general abilities: as for
   * `investigativeAbilityLayout`.
   */
  generalAbilityLayout?: AbilityLayout;
  /**
   * Ignore this unless you are doing something based on the DERPG  system.
   */
  useMwStyleAbilities?: boolean;
  /**
   * Ignore this unless you are doing something based on the DERPG  system.
   */
  mwHiddenShortNotes?: string[];
  /**
   * Ignore this unless you are doing something based on the DERPG  system.
   */
  mwUseAlternativeItemTypes?: boolean;
  /**
   * Ignore this unless you are doing something based on the DERPG  system.
   */
  useMwInjuryStatus?: boolean;
  /**
   * What stats should PCs have?
   */
  pcStats: Record<string, Stat>;
  /**
   * What stats should NPCs have?
   */
  npcStats: Record<string, Stat>;
  /**
   * Do NPCs get fix bonuses on combat abilities?
   */
  useNpcCombatBonuses?: boolean;
  /**
   * Use turn-passing initiative, AKA popcorn or lancer-style.
   */
  useTurnPassingInitiative?: boolean;
  /**
   * What classic initiative is worked out from. Defaults to "ratingThenPool".
   * Spending points afterwards doesn't change the order.
   */
  initiativeOrder?: InitiativeOrder;
  /**
   * The name of the General ability which raises a PC's Hit Threshold by 1
   * while its rating is 8 or more, e.g. Athletics. It's only updated when the
   * rating crosses 8, so it can still be changed by hand. Needs a
   * `hitThreshold` in `pcStats`. Defaults to none.
   */
  hitThresholdAbility?: string;
  /**
   * Record targets on attack rolls, check hits against their Hit Thresholds,
   * and let users apply damage to their Health from the chat card.
   */
  useDamageApplication?: boolean;
  /**
   * Fall of DELTA GREEN: gunfire damage which would leave a human Hurt does an
   * extra 6 points. Only applies with damage application.
   */
  useGunfireOnHumans?: boolean;
  /**
   * A successful unmodified 6 with a margin of 5 or more rolls two instances
   * of damage and adds them together. Only applies with damage application.
   */
  useCriticalHits?: boolean;
  /**
   * Called shots: can an attack be aimed at a particular spot, which adds to
   * the Hit Threshold and can do more damage (Night's Black Agents, p. 72)?
   */
  useCalledShots?: boolean;
  /**
   * The spots which can be aimed for.
   */
  calledShotLocations?: CalledShotLocation[];
  /**
   * The name of the ability for fighting with no weapon, e.g. Hand-to-Hand:
   * its called shots do more damage in different places. Empty (the default)
   * if there isn't one.
   */
  unarmedAbility?: string;
  /**
   * Fall of DELTA GREEN: weapons can have a Lethality rating (e.g. L1*), which
   * can kill or wound outright, and automatic weapons can fire three-round
   * bursts and full-auto (whose damage is Lethality). Only applies with damage
   * application.
   */
  useLethalityAndAutofire?: boolean;
  /**
   * Trail of Cthulhu 2e (PG p. 96): firing an automatic weapon full-auto gives
   * points towards the attack, and does an extra instance of damage for every 3
   * points of margin, which can be shared with other targets for 1 point each.
   * A 1 jams it. Only applies with damage application, and without
   * `useLethalityAndAutofire` (Fall of DELTA GREEN's rules). Defaults to off.
   */
  useMarginAutofire?: boolean;
  /**
   * Trail of Cthulhu 2e, optional (Pulp, PG p. 95): "…And Stay Down!". Once
   * damage has been rolled, investigators can pay a point of the weapon's
   * ability to count the die as the number of points they spent on the attack.
   * Only applies with damage application. Defaults to off.
   */
  useStayDown?: boolean;
  /**
   * Trail of Cthulhu 2e, optional (Purist, PG p. 94): guns don't count ammo.
   * Instead, after the first shot, a 1 finds the gun empty: the attack misses,
   * and the gun must be reloaded. Defaults to off.
   */
  useEmptyGuns?: boolean;
  /**
   * Trail of Cthulhu 2e, optional (Pulp, PG p. 93): with a rating of 5, a point
   * fires two pistols in one round. If they're at different targets, one has
   * +2 Hit Threshold. Weapons have to be marked as pistols (`isPistol`).
   * Defaults to off.
   */
  useTwoPistols?: boolean;
  /**
   * Trail of Cthulhu 2e, optional (PG p. 94): pay 2 Stability (see
   * `stabilityAbility`), even below 0, instead of a point of the weapon's
   * ability to hit another target, or for "…And Stay Down!". Only applies with
   * `useMarginAutofire` or `useStayDown`.
   */
  useKillingFever?: boolean;
  /**
   * The name of the ability whose test clears a jam, with `useMarginAutofire`.
   * Defaults to Mechanics.
   */
  clearJamAbility?: string;
  /**
   * Fall of DELTA GREEN: an unmodified 6 on full-auto shoots the weapon dry
   * (with extra damage), and two 1s in a row jam it. Only applies with
   * Lethality and autofire.
   */
  useShotDryAndJams?: boolean;
  /**
   * Fall of DELTA GREEN (p. 098), Trail of Cthulhu's Pulp mode: weapons can
   * have an Extended range band, and any range can need a spend (which
   * doesn't add to the roll) before you can shoot at it at all. With this off,
   * a range with a spend isn't offered, so one weapon serves either way.
   */
  useExtendedRange?: boolean;
  /**
   * Fall of DELTA GREEN: after a burst or full-auto attack, pay to "walk" the
   * fire onto another target the original result would hit. Only applies
   * with Lethality and autofire.
   */
  useWalkingFire?: boolean;
  /**
   * Keep the Hurt, Seriously Wounded and Dead status effects in step with
   * Health: when an actor's wound state changes, the old state's status is
   * removed and the new one's applied.
   */
  useWoundStatusEffects?: boolean;
  /**
   * Do NPCs die when their Health drops below 0 (Trail of Cthulhu 2e's Pulp
   * mode, PG p. 91; Night's Black Agents), rather than being Hurt, then
   * Seriously Wounded, then dead at -12? Each NPC can be set to do one or the
   * other. Defaults to off.
   */
  npcsDieBelowZero?: boolean;
  /**
   * Names of other abilities which can pay part of the cost of walking fire.
   * Defaults to Athletics.
   */
  walkingFireSpendAbilities?: string[];
  /**
   * Names of other abilities whose points count towards full-auto's minimum
   * spend, without adding to the roll. Defaults to Athletics and Stability.
   */
  fullAutoSpendAbilities?: string[];
  /**
   * What standard categories do we have for equipment?
   */
  equipmentCategories?: Record<string, EquipmentCategory>;
  /**
   * Stability rules (Fall of DELTA GREEN and others): turns on the Sanity &
   * Stability settings below. Nothing below does anything without it.
   */
  useStabilityRules?: boolean;
  /**
   * The name of the Stability ability: Bonds are spent on it, its pool sets
   * the Stability state, and trauma tests are made with it. Defaults to
   * Stability.
   */
  stabilityAbility?: string;
  /**
   * Sanity rules: the Sanity ability's rating is capped, and trauma types can
   * cost Sanity.
   */
  useSanityRules?: boolean;
  /**
   * The name of the Sanity ability. Defaults to Sanity.
   */
  sanityAbility?: string;
  /**
   * The ability whose rating comes off the Sanity cap, e.g. Cthulhu Mythos.
   */
  sanityCapAbility?: string;
  /**
   * The Sanity cap before the cap ability's rating comes off it. Defaults to
   * 10.
   */
  sanityCapBase?: number;
  /**
   * Shaken, Shattered and Gone follow the Stability pool.
   */
  useStabilityStates?: boolean;
  /**
   * The names of the Stability states, and the highest pool in each.
   */
  stabilityStates?: StabilityStatesSettings;
  /**
   * Should PCs have Bonds (Fall of DELTA GREEN)? If so, they appear (and
   * they can spend on Stability), on the Psyche tab.
   */
  useBonds?: boolean;
  /**
   * The investigative ability category whose points can be spent when
   * rebuilding a Bond between operations. Defaults to Interpersonal.
   */
  bondRebuildSpendCategory?: string;
  /**
   * Should PCs have Pillars of Sanity (Trail of Cthulhu)? If so, they're on
   * the Psyche tab, and one is lost each time the Sanity ability's rating
   * drops below a multiple of 3. Needs `useSanityRules`.
   */
  usePillarsOfSanity?: boolean;
  /**
   * The id of a PC stat (see `pcStats`) which goes up by 1 for each Pillar
   * lost, e.g. Cthulhu Mythos Potential. Empty (the default) for none.
   */
  pillarLossStat?: string;
  /**
   * Does using the ability in `sanityCapAbility` (Cthulhu Mythos, in Trail of
   * Cthulhu) cost Stability and Sanity? If so, each spend posts a card for the
   * GM to say what it revealed. Needs `useSanityRules`.
   */
  useRevelationLosses?: boolean;
  /**
   * What the GM can say it revealed, and what each usually costs.
   */
  revelationLosses?: RevelationLoss[];
  /**
   * Should PCs have Sources of Stability? If so, they're on the Psyche tab.
   */
  useSourcesOfStability?: boolean;
  /**
   * How many points of the Stability ability's rating it takes to have each
   * Source. Defaults to 3; 0 means they don't go by the rating.
   */
  stabilityPerSource?: number;
  /**
   * Can PCs regain Stability in a scene with a Source (Trail of Cthulhu 2e)?
   * They spend a point from `sourceTestSpendCategory` and test Stability: a
   * success regains its margin, and a failure loses the Source. Needs
   * `useSourcesOfStability`.
   */
  useSourceTests?: boolean;
  /**
   * The investigative ability category a point is spent from to test Stability
   * with a Source. Defaults to Interpersonal.
   */
  sourceTestSpendCategory?: string;
  /**
   * Can PCs have disorders: lasting harm from losing too much Stability? If
   * so, they're on the Psyche tab, and each can be resisted with a Stability
   * test when something sets it off.
   */
  useDisorders?: boolean;
  /**
   * What this game calls them, e.g. Mental Trauma. Empty (the default) for
   * "Disorders", translated.
   */
  disordersName?: string;
  /**
   * Stability tests against trauma.
   */
  useTrauma?: boolean;
  /**
   * The kinds of trauma Stability can be tested against.
   */
  traumaTypes?: TraumaType[];
  /**
   * Network contacts (Fall of DELTA GREEN, Night's Black Agents): PCs reveal
   * contacts, each with a pool of points taken from the Network ability.
   */
  useNetworkContacts?: boolean;
  /**
   * The name of the ability contacts' points come from. Defaults to Network.
   */
  networkAbility?: string;
  /**
   * Should we use cards?
   */
  useCards?: boolean;
  /**
   * What categories do we have for cards?
   */
  cardCategories?: CardCategory[];
}

/**
 * A file of settings, from Import/Export in the system settings: a preset's
 * settings, and two that aren't a preset's, every one optional (an older
 * export leaves out what's newer).
 */
export type SettingsExportV1 = Partial<
  Omit<PresetV1, "schemaVersion" | "displayName"> & {
    /** The id of the preset the settings came from. */
    systemPreset: string;
    /** Tell everyone when an item is added to an actor. */
    notifyItemAddedToActor: boolean;
  }
>;

/**
 * Type for the global CONFIG.Investigator
 */
interface InvestigatorConfig {
  /** Install a theme, V1 or V2 (by its `schemaVersion`), or replace one. */
  installTheme: (id: string, theme: ThemeSeedV1 | ThemeV2) => void;
  /**
   * Install a preset, or replace one, so it can be chosen in the system
   * settings. This doesn't change any settings: see `applyPreset`.
   */
  installPreset: (id: string, preset: PresetV1) => void;
  /**
   * Apply an installed preset to the world, as choosing it in the system
   * settings and saving would. Every setting a preset controls is written:
   * those it leaves out are reset to their defaults, so nothing carries over
   * from the world's last preset. The preset becomes the world's preset.
   *
   * Every value is checked first: if any is invalid, nothing is written and
   * the promise rejects. It also rejects if no preset is installed with that
   * id, or the user isn't a Gamemaster. If a write fails, it rejects saying
   * which settings were and weren't written.
   *
   * Call it in response to something the GM does, not during startup: in a
   * new world, INVESTIGATOR writes its default preset's values during `ready`.
   *
   * Optional because INVESTIGATOR versions before 10.133 don't have it: check
   * for it before calling.
   */
  applyPreset?: (id: string) => Promise<void>;
}

export interface HasId {
  id: string;
}

export interface StabilityStateSettings {
  name: string;
  /** the highest Stability pool in this state */
  upTo: number;
}

export interface StabilityStatesSettings {
  shaken: StabilityStateSettings;
  shattered: StabilityStateSettings;
  gone: StabilityStateSettings;
}

/** Somewhere an attack can be aimed, and what that does to it */
export interface CalledShotLocation {
  name: string;
  /**
   * added to the target's Hit Threshold
   * @asType integer
   * @minimum 0
   */
  hitThreshold: number;
  /**
   * extra damage with a weapon (but not from a gun at point blank)
   * @asType integer
   * @minimum 0
   */
  weaponDamage: number;
  /**
   * extra damage from an unarmed blow
   * @asType integer
   * @minimum 0
   */
  unarmedDamage: number;
}

/** What using an ability like Cthulhu Mythos can reveal, and what it costs */
export interface RevelationLoss {
  name: string;
  /** points off the Stability pool */
  stability: number;
  /** points off the Sanity rating */
  sanity: number;
}

export interface TraumaType extends HasId {
  name: string;
  difficulty: number;
  /** the Difficulty once adapted */
  adaptedDifficulty: number;
  /** shocks (getting worse) cost Sanity */
  causesSanityLoss: boolean;
  /** can be adapted to */
  useAdaptation: boolean;
  /** abilities whose ratings are capped once adapted */
  cappedAbilities: string[];
  /** Bonds are capped once adapted */
  capsBonds: boolean;
  /** what comes off each refresh once adapted */
  refreshPenalty: number;
}

/**
 * What happens when a character uses a General ability they have a rating of
 * 0 in (not a pool of 0: a rated ability can always be tested).
 */
export interface ZeroRatedRules {
  /**
   * It can't be used at all (the "unforgiving" rule), and is hidden on the
   * character sheet in play mode. The other rules only apply if this is false.
   */
  needsRating: boolean;
  /** added to the test's Difficulty, or to the target's Hit Threshold */
  difficultyModifier: number;
  /**
   * a roll of 1 is an automatic, damaging failure (Night's Black Agents,
   * Fall of DELTA GREEN, and "a firearm hits an ally")
   */
  oneIsDamagingFailure: boolean;
  /** added to the damage of an attack (-2 in most games) */
  damageModifier: number;
}

export interface CardCategory extends HasId {
  singleName: string;
  pluralName: string;
  styleKey?: string;
  threshold: number;
  thresholdType: "goal" | "limit" | "none";
}

declare global {
  // we redeclare CONFIG in global scope to add our bit. thanks to TS
  // declaration merging, this is added to the main type.
  interface CONFIG {
    Investigator?: InvestigatorConfig;
  }
}
