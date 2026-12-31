import type { Locator } from "@playwright/test";

import {
  createActor,
  createOwnedItem,
  expect,
  openSheet,
  pointsButton,
  setSettings,
  test,
  updateAbility,
} from "./foundry.ts";
import { fodgTraumaTypes } from "./stabilitySettings.ts";
import { testTheme } from "./themes.ts";

// The catalogue's runtime (docs/theming.md): a theme's override patches a
// class's default (or, starting with `all: "revert-layer"`, starts it from
// nothing), and the class's variants and states still apply on top.

const colors = {
  accent: "rgb(1, 2, 3)",
  accentContrast: "rgb(250, 250, 250)",
  glow: "rgb(200, 100, 0)",
  wallpaper: "rgb(255, 255, 255)",
  text: "rgb(10, 20, 30)",
  backgroundButton: "rgb(240, 240, 240)",
  backgroundPrimary: "rgb(255, 255, 255)",
  backgroundSecondary: "rgb(245, 245, 245)",
  controlBorder: "rgb(90, 90, 90)",
};

test("a badge override from a clean slate keeps tone, states and hover", async ({
  page,
}) => {
  await page.evaluate(
    (theme) => CONFIG.Investigator!.installTheme("catalogueReviewTheme", theme),
    testTheme("Catalogue Review", colors, {
      catalogue: {
        badge: {
          base: { all: "revert-layer", fontStyle: "italic", borderRadius: 0 },
          compoundVariants: [
            {
              tone: "neutral",
              weight: "subtle",
              css: { color: "rgb(200, 0, 0)" },
            },
          ],
        },
      },
    }),
  );
  await setSettings(page, { defaultThemeName: "catalogueReviewTheme" });

  const actorId = await createActor(page, { name: "Styled", type: "pc" });
  // rated, so it shows whatever the world's rules for zero ratings
  await updateAbility(page, actorId, "Stealth", {
    rating: 1,
    pool: 1,
    situationalModifiers: [
      { id: "dark", situation: "In the dark", modifier: 1 },
    ],
    unlocks: [{ id: "hide", rating: 0, description: "Hide" }],
  });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const badge = sheet.locator(".inv-badge", { hasText: "In the dark: +1" });
  const unlock = sheet.locator(".inv-badge", { hasText: "Hide" });

  // the override: its own declarations...
  await expect(badge).toHaveCSS("font-style", "italic");
  await expect(badge).toHaveCSS("border-top-left-radius", "0px");
  // ...and none of the default's
  await expect(badge).toHaveCSS("padding-left", "0px");
  await expect(badge).toHaveCSS("border-top-style", "none");

  // clearing the base keeps the tones (compound variants): neutral, strong
  await expect(unlock).toHaveCSS("background-color", colors.backgroundButton);
  await expect(unlock).toHaveCSS("color", colors.text);
  // and a compound can be replaced too
  await expect(badge).toHaveCSS("color", "rgb(200, 0, 0)");

  // hover feedback, from the state layer
  await badge.hover();
  await expect(badge).toHaveCSS(
    "box-shadow",
    new RegExp(colors.glow.replace(/[()]/g, "\\$&")),
  );

  // pressed shows as selected
  await expect(badge).toHaveAttribute("aria-pressed", "false");
  await badge.click();
  await expect(badge).toHaveAttribute("aria-pressed", "true");
  await expect(badge).toHaveCSS("background-color", colors.accent);
  await expect(badge).toHaveCSS("color", colors.accentContrast);

  // and from the keyboard
  await badge.focus();
  await page.keyboard.press("Enter");
  await expect(badge).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press(" ");
  await expect(badge).toHaveAttribute("aria-pressed", "true");
});

test("a theme can turn hover feedback off everywhere, restyle it just on tabs, and focus still shows", async ({
  page,
}) => {
  const blue = "rgb(0, 0, 200)";
  const green = "rgb(0, 200, 0)";
  await page.evaluate(
    (theme) => CONFIG.Investigator!.installTheme("statesTheme", theme),
    testTheme("States", colors, {
      catalogue: {
        states: { hoverFeedback: { boxShadow: "none" } },
        tabs: {
          states: {
            hoverFeedback: {
              tab: {
                boxShadow: `0 0 0 3px ${blue}`,
                outline: `3px solid ${green}`,
              },
            },
          },
        },
      },
    }),
  );
  await setSettings(page, { defaultThemeName: "statesTheme" });
  const actorId = await createActor(page, { name: "Stately", type: "pc" });
  // rated, so it shows whatever the world's rules for zero ratings
  await updateAbility(page, actorId, "Stealth", {
    rating: 1,
    pool: 1,
    situationalModifiers: [
      { id: "dark", situation: "In the dark", modifier: 1 },
    ],
  });
  const sheet = await openSheet(page, `Actor.${actorId}`);

  // everywhere: no glow, but still a pointer
  const badge = sheet.locator(".inv-badge", { hasText: "In the dark: +1" });
  await expect(badge).toHaveAttribute("data-interactive");
  await badge.hover();
  await expect(badge).toHaveCSS("box-shadow", "none");
  await expect(badge).toHaveCSS("cursor", "pointer");

  // on tabs, the tabs' own
  const tab = sheet.locator("input:not(:checked) + .inv-tabs__tab").first();
  await tab.hover();
  await expect(tab).toHaveCSS("box-shadow", `${blue} 0px 0px 0px 3px`);
  await expect(tab).toHaveCSS("outline-color", green);

  // focused from the keyboard, the focus ring still wins over it
  await tab.focus();
  await page.keyboard.press("Shift");
  await tab.hover();
  await expect(tab).toHaveCSS("outline-color", colors.glow);
  await expect(tab).toHaveCSS("outline-width", "2px");

  // and none of it reaches into another theme's root inside this one's (a
  // theme farm's specimens): this theme's own rules, from the sheet, on a
  // root of it with another theme's root inside
  const slug = await sheet
    .locator("[data-inv-theme]")
    .first()
    .getAttribute("data-inv-theme");
  await sheet.evaluate((frame, slug) => {
    const rules = [...frame.querySelectorAll(`[data-inv-theme] > style`)]
      .map((style) => style.textContent)
      .join("\n");
    const outer = document.createElement("div");
    outer.id = "nestedThemes";
    outer.dataset["invTheme"] = slug!;
    outer.style.setProperty("--inv-feedback", "rgb(200, 100, 0)");
    outer.innerHTML = `
      <style></style>
      <span class="inv-badge" data-interactive id="inOwn">own</span>
      <div data-inv-theme="someOtherTheme">
        <span class="inv-badge" data-interactive id="inOther">other</span>
      </div>`;
    outer.querySelector("style")!.textContent = rules;
    Object.assign(outer.style, {
      position: "fixed",
      top: "0",
      left: "0",
      zIndex: "100000",
    });
    document.body.append(outer);
  }, slug);
  try {
    const own = page.locator("#inOwn");
    const other = page.locator("#inOther");
    await own.hover();
    await expect(own).toHaveCSS("box-shadow", "none");
    await other.hover();
    await expect(other).toHaveCSS("box-shadow", /rgb\(200, 100, 0\)/);
  } finally {
    // the page is shared with the tests after this one
    await page.evaluate(() =>
      document.getElementById("nestedThemes")?.remove(),
    );
  }
});

test("regions and panels, and V1 panel and root styles still apply", async ({
  page,
}) => {
  const primary = "rgb(0, 0, 200)";
  const secondary = "rgb(0, 200, 0)";
  await page.evaluate(
    ({ colors, primary, secondary }) => {
      CONFIG.Investigator!.installTheme("panelReviewTheme", {
        schemaVersion: "v1" as const,
        displayName: "Panel Review",
        // a longhand: it has to beat the root's own padding
        largeSheetRootStyle: { paddingTop: "30px" },
        logo: {
          frontTextElementStyle: {},
          rearTextElementStyle: {},
          textElementsStyle: {},
          backdropStyle: {},
        },
        colors,
        panelStylePrimary: {
          backgroundColor: primary,
          border: "3px solid rgb(0, 128, 0)",
        },
        // no background: in V1 that left the panel transparent
        panelStyleSecondary: { border: `2px solid ${secondary}` },
      });
    },
    { colors, primary, secondary },
  );
  await setSettings(page, { defaultThemeName: "panelReviewTheme" });

  const actorId = await createActor(page, { name: "Armed", type: "pc" });
  const revolverId = await createOwnedItem(page, actorId, {
    name: "Revolver",
    type: "weapon",
  });
  await page.evaluate(
    async ({ actorId, revolverId }) => {
      await game.actors
        .get(actorId)!
        .update({ system: { readyWeaponId: revolverId } });
    },
    { actorId, revolverId },
  );
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await expect(sheet.locator("[data-inv-theme]").first()).toHaveCSS(
    "padding-top",
    "30px",
  );

  // the sheet's areas: stats and pools, with the primary style
  const regions = sheet.locator(".inv-region");
  await expect(regions).toHaveCount(2);
  for (const region of await regions.all()) {
    await expect(region).toHaveCSS("background-color", primary);
    await expect(region).toHaveCSS("border-top-width", "3px");
    await expect(region).toHaveCSS("padding-top", /^\d+(\.\d+)?px$/);
  }

  // in a tab: the combat stats, the ready weapon and its attack panel, with
  // the secondary style and none of the primary's
  await sheet.locator(".tab-strip > label", { hasText: "Combat" }).click();
  const panels = sheet.locator(".inv-panel");
  await expect(panels).toHaveCount(3);
  for (const panel of await panels.all()) {
    await expect(panel).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(panel).toHaveCSS("border-top-color", secondary);
    await expect(panel).toHaveCSS("border-top-width", "2px");
  }
  // the attack panel is the grid itself, as before
  const attack = sheet.locator(".inv-panel.inv-field-grid__root");
  // (new weapons are point blank only, so melee)
  await expect(attack).toContainText(/Attack with Revolver/);
  await expect(attack).toHaveCSS("display", "grid");

  // an item's sheet: its body is on the wallpaper (no region), and its box of
  // controls a panel, styled as on the character's
  const weaponSheet = await openSheet(
    page,
    `Actor.${actorId}.Item.${revolverId}`,
  );
  const weaponAttack = weaponSheet.locator(".inv-panel");
  await expect(weaponAttack).toHaveCount(1);
  await expect(weaponSheet.locator(".inv-region")).toHaveCount(0);
  await expect(weaponAttack).toHaveCSS("border-top-color", secondary);
});

/** A colour as the browser computes it where `near` is (for color-mix). */
const resolve = (near: Locator, color: string) =>
  near.evaluate((el, color) => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = color;
    el.parentElement!.append(probe);
    const resolved = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return resolved;
  }, color);

/** A V1 callout's tint of its tone: a layer over the wallpaper. */
const tinted = async (callout: Locator, tone: string) => {
  const tint = await resolve(
    callout,
    `color-mix(in srgb, var(--inv-${tone}) 30%, var(--inv-surface))`,
  );
  return `linear-gradient(${tint} 0px, ${tint} 0px)`;
};

test("a callout takes its tone, and a drop target shows when it's ready and when something's over it", async ({
  page,
}) => {
  const danger = "rgb(200, 0, 0)";
  const warning = "rgb(200, 150, 0)";
  await page.evaluate(
    ({ colors }) => {
      CONFIG.Investigator!.installTheme("calloutReviewTheme", {
        schemaVersion: "v1" as const,
        displayName: "Callout Review",
        largeSheetRootStyle: {},
        logo: {
          frontTextElementStyle: {},
          rearTextElementStyle: {},
          textElementsStyle: {},
          backdropStyle: {},
        },
        colors,
      });
    },
    { colors: { ...colors, danger, warning } },
  );
  await setSettings(page, {
    defaultThemeName: "calloutReviewTheme",
    useBonds: true,
    useLethalityAndAutofire: true,
    useShotDryAndJams: true,
  });
  const actorId = await createActor(page, { name: "Armed", type: "pc" });

  // a weapon with no ammo can't fire: a danger callout
  const weaponId = await createOwnedItem(page, actorId, {
    name: "Revolver",
    type: "weapon",
    system: {
      usesAmmo: true,
      ammo: { min: 0, max: 6, value: 0 },
      jammed: true,
    },
  });
  const weapon = await openSheet(page, `Actor.${actorId}.Item.${weaponId}`);
  const callout = weapon.locator(".inv-callout--tone_danger").first();
  await expect(callout).toHaveRole("status");
  await expect(callout).toHaveCSS("border-left-color", danger);
  await expect(callout).toHaveCSS("border-left-style", "solid");
  // text ink on a tint of the tone over the surface (a V1 theme's, over
  // its wallpaper)
  await expect(callout).toHaveCSS("color", colors.text);
  await expect(callout).toHaveCSS(
    "background-image",
    await tinted(callout, "danger"),
  );

  // its action is as wide as its content, not the whole row
  const jammed = weapon.locator(".inv-callout", {
    has: page.getByRole("button", { name: /clear jam/i }),
  });
  const clear = jammed.getByRole("button", { name: /clear jam/i });
  const [rowWidth, buttonWidth] = await Promise.all([
    jammed.evaluate((el) => el.getBoundingClientRect().width),
    clear.evaluate((el) => el.getBoundingClientRect().width),
  ]);
  expect(buttonWidth).toBeLessThan(rowWidth / 2);

  // two push pools: advice, so a warning callout
  await page.evaluate(async (id) => {
    const pools = game.actors
      .get(id)!
      .items.filter((i) => i.type === "generalAbility")
      .slice(0, 2);
    for (const pool of pools) {
      await pool.update({ system: { isPushPool: true } });
    }
  }, actorId);
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await sheet.getByLabel("Edit mode").click();
  const advice = sheet.locator(".inv-callout--tone_warning").first();
  await expect(advice).toHaveCSS("border-left-color", warning);
  await expect(advice).toHaveCSS(
    "background-image",
    await tinted(advice, "warning"),
  );

  // a Bond's actor row is always ready for an actor
  const bondId = await createOwnedItem(page, actorId, {
    name: "Bob",
    type: "bond",
  });
  const bond = await openSheet(page, `Actor.${actorId}.Item.${bondId}`);
  const actorRow = bond.getByTestId("linked-actor");
  await expect(actorRow).toHaveAttribute("data-drop-state", "ready");
  await expect(actorRow).toHaveCSS("outline-style", "dashed");
  await expect(actorRow).toHaveCSS("outline-color", colors.controlBorder);

  // focus still shows on a drop target (none is focusable yet, so make it)
  await actorRow.evaluate((el) => (el.tabIndex = 0));
  await page.keyboard.press("Shift");
  await actorRow.focus();
  await expect(actorRow).toHaveCSS("outline-style", "solid");
  await expect(actorRow).toHaveCSS("outline-color", colors.glow);
  await actorRow.blur();

  // and shows it when something's over it
  const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
  await actorRow.dispatchEvent("dragover", { dataTransfer });
  await expect(actorRow).toHaveAttribute("data-drop-state", "over");
  await expect(actorRow).toHaveCSS("outline-color", colors.accent);
  await expect(actorRow).toHaveCSS(
    "background-color",
    await resolve(
      actorRow,
      "color-mix(in srgb, var(--inv-feedback) 25%, transparent)",
    ),
  );
  await actorRow.dispatchEvent("dragleave", { dataTransfer });
  await expect(actorRow).toHaveAttribute("data-drop-state", "ready");
});

test("controls: a checkbox's box can be patched, check buttons work from the keyboard, toggles and invalid fields take the palette", async ({
  page,
}) => {
  const danger = "rgb(200, 0, 0)";
  await page.evaluate(
    (theme) => CONFIG.Investigator!.installTheme("controlsReviewTheme", theme),
    testTheme(
      "Controls Review",
      { ...colors, danger },
      {
        catalogue: {
          checkbox: {
            base: { box: { background: "rgb(0, 160, 0)", width: "2em" } },
          },
        },
      },
    ),
  );
  // (the adaptation tracker's boxes are checkboxes)
  await setSettings(page, {
    defaultThemeName: "controlsReviewTheme",
    useBonds: true,
    traumaTypes: fodgTraumaTypes(),
  });
  const actorId = await createActor(page, { name: "Checked", type: "pc" });
  await updateAbility(page, actorId, "Athletics", { pool: 3, rating: 3 });

  // the checkbox's box: the override patches it, so the border stays
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await sheet.getByLabel("Edit mode").click();
  await sheet.locator(".tab-strip > label", { hasText: "Psyche" }).click();
  const box = sheet.locator(".inv-checkbox__box").first();
  await expect(box).toHaveCSS("background-color", "rgb(0, 160, 0)");
  await expect(box).toHaveCSS("border-top-style", "solid");
  // and the tick shows when it's checked
  const tick = box.locator(".inv-checkbox__tick");
  await expect(tick).toHaveCSS("visibility", "hidden");
  await box.click();
  await expect(tick).toHaveCSS("visibility", "visible");

  // a toggle that's on: accent track, onAccent thumb
  await sheet.locator(".tab-strip > label", { hasText: "Abilities" }).click();
  const editMode = sheet.locator(".inv-toggle__track", {
    has: page.locator(".inv-toggle__thumb"),
  });
  await expect(editMode.first()).toHaveAttribute("data-state", "checked");
  await expect(editMode.first()).toHaveCSS("background-color", colors.accent);
  await expect(editMode.first().locator(".inv-toggle__thumb")).toHaveCSS(
    "background-color",
    colors.accentContrast,
  );

  // check buttons: the chosen one is a pressed toolbar button, and the
  // arrow keys move it, showing focus on the label
  const athletics = await page.evaluate(
    (id) => game.actors.get(id)!.items.getName("Athletics")!.id,
    actorId,
  );
  const ability = await openSheet(page, `Actor.${actorId}.Item.${athletics}`);
  const zero = ability.getByRole("radio", { name: "0" });
  const label = (n: string) =>
    ability.locator("label.inv-button", { hasText: new RegExp(`^${n}$`) });
  await expect(zero).toBeChecked();
  await expect(label("0")).toHaveAttribute("data-pressed", "true");
  await expect(label("0")).toHaveCSS("background-color", colors.accent);
  await page.keyboard.press("Shift");
  await zero.focus();
  await expect(label("0")).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("ArrowRight");
  await expect(ability.getByRole("radio", { name: "1" })).toBeChecked();
  await expect(label("1")).toHaveAttribute("data-pressed", "true");
  await expect(label("0")).not.toHaveAttribute("data-pressed");
  // more than the pool: disabled
  await expect(label("4")).toHaveAttribute("data-disabled", "true");

  // an invalid field (a rating below 0): a danger border
  await pointsButton(ability).click();
  const rating = ability
    .getByTestId("points-panel")
    .getByRole("spinbutton", { name: "Rating" });
  await rating.fill("-5");
  await expect(rating).toHaveAttribute("aria-invalid", "true");
  await expect(rating).toHaveCSS("border-top-color", danger);
});

test("element states: a theme's pressed, by recipe and beside a variant, goes over its base; disabled takes the theme's look; a selected tab's starts from nothing", async ({
  page,
}) => {
  const base = "rgb(9, 9, 9)";
  const pressed = "rgb(200, 0, 0)";
  const pipPressed = "rgb(0, 150, 0)";
  const selectedInk = "rgb(0, 0, 200)";
  await page.evaluate(
    (theme) => CONFIG.Investigator!.installTheme("elementStatesTheme", theme),
    testTheme("Element States", colors, {
      catalogue: {
        button: {
          // a theme's base doesn't hide its pressed look
          base: { background: base },
          states: {
            pressed: { background: pressed },
            disabled: { opacity: 0.25 },
          },
          variants: {
            kind: { pip: { states: { pressed: { background: pipPressed } } } },
          },
        },
        // from nothing: the tab's own look, not the default selected one,
        // then the theme's ink
        tabs: {
          states: {
            selected: { tab: { all: "revert-layer", color: selectedInk } },
          },
        },
      },
    }),
  );
  await setSettings(page, { defaultThemeName: "elementStatesTheme" });
  const actorId = await createActor(page, { name: "Pressing", type: "pc" });
  await updateAbility(page, actorId, "Athletics", {
    pool: 2,
    rating: 3,
    showTracker: true,
  });

  // the pool tracker's pips: the pool's is pressed, as the pip variant says
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const pips = sheet
    .getByTestId("pool-tracker")
    .filter({ hasText: "Athletics" })
    .locator(".inv-button--kind_pip");
  const pressedPip = pips.and(sheet.locator("[data-pressed]"));
  await expect(pressedPip).toHaveCount(1);
  await expect(pressedPip).toHaveText("2");
  await expect(pressedPip).toHaveCSS("background-color", pipPressed);
  await expect(pips.filter({ hasText: /^1$/ }).first()).not.toHaveCSS(
    "background-color",
    pipPressed,
  );

  // the selected tab: the theme's ink, and the tab's own background, not
  // the default selected look's surface
  const selectedTab = sheet.locator(".inv-tabs__tab[data-selected]");
  await expect(selectedTab).toHaveCSS("color", selectedInk);
  const otherTab = sheet.locator(".inv-tabs__tab:not([data-selected])").first();
  const ownBackground = await otherTab.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  expect(ownBackground).not.toBe(colors.backgroundPrimary);
  await expect(selectedTab).toHaveCSS("background-color", ownBackground);

  // check buttons (toolbar kind): the recipe's pressed, over the theme's base
  const athletics = await page.evaluate(
    (id) => game.actors.get(id)!.items.getName("Athletics")!.id,
    actorId,
  );
  const ability = await openSheet(page, `Actor.${actorId}.Item.${athletics}`);
  const label = (n: string) =>
    ability.locator("label.inv-button", { hasText: new RegExp(`^${n}$`) });
  await expect(label("0")).toHaveAttribute("data-pressed", "true");
  await expect(label("0")).toHaveCSS("background-color", pressed);
  await expect(label("1")).toHaveCSS("background-color", base);
  // more than the pool: disabled, the theme's look for it
  await expect(label("4")).toHaveAttribute("data-disabled", "true");
  await expect(label("4")).toHaveCSS("opacity", "0.25");
});

test("tabs: V1 themes get V1's tabs, defaults and their own styles alike; the catalogue's own are text on a fainter surface", async ({
  page,
}) => {
  const install = (name: string, extra: object) =>
    page.evaluate(
      ({ colors, name, extra }) => {
        CONFIG.Investigator!.installTheme(name, {
          schemaVersion: "v1" as const,
          displayName: name,
          largeSheetRootStyle: {},
          logo: {
            frontTextElementStyle: {},
            rearTextElementStyle: {},
            textElementsStyle: {},
            backdropStyle: {},
          },
          colors,
          ...extra,
        });
      },
      { colors, name, extra },
    );
  await install("tabsDefaultTheme", {});
  await install("tabsDarkTheme", {
    colors: {
      ...colors,
      text: "rgb(230, 230, 230)",
      backgroundPrimary: "rgb(20, 20, 20)",
    },
  });
  await install("tabsV1Theme", {
    tabStyle: { color: "rgb(0, 0, 200)", border: "3px solid rgb(0, 0, 200)" },
    tabActiveStyle: { background: "rgb(0, 200, 0)" },
  });

  await setSettings(page, { defaultThemeName: "tabsDefaultTheme" });
  const actorId = await createActor(page, { name: "Tabbed", type: "pc" });
  let sheet = await openSheet(page, `Actor.${actorId}`);
  const selected = () => sheet.locator("input:checked + .inv-tabs__tab");
  const other = () => sheet.locator("input:not(:checked) + .inv-tabs__tab");
  await expect(selected()).toHaveCSS("color", colors.accent);
  await expect(selected()).toHaveCSS(
    "background-color",
    colors.backgroundPrimary,
  );
  // a V1 theme without tab styles gets V1's default tabs: accent ink, and
  // the unselected ones on backgroundSecondary
  await expect(other().first()).toHaveCSS("color", colors.accent);
  await expect(other().first()).toHaveCSS(
    "background-color",
    colors.backgroundSecondary,
  );
  await expect(sheet.locator(".inv-tabs__content")).toHaveCSS(
    "background-color",
    colors.backgroundPrimary,
  );

  // the catalogue's own default, which every V1 theme overrides: remove the
  // theme's tab rules to see it. A fainter surface: 40% of its opacity on a
  // light theme (backgroundPrimary is opaque white here)...
  const dropTabOverride = () =>
    page.evaluate(() => {
      const prune = (
        rules: CSSRuleList,
        owner: CSSStyleSheet | CSSGroupingRule,
      ) => {
        for (let i = rules.length - 1; i >= 0; i--) {
          const rule = rules[i];
          if (
            rule instanceof CSSStyleRule &&
            rule.selectorText.includes("inv-tabs__tab")
          ) {
            owner.deleteRule(i);
          } else if (rule instanceof CSSGroupingRule) {
            prune(rule.cssRules, rule);
          }
        }
      };
      for (const style of document.querySelectorAll("[data-inv-theme] style")) {
        const sheet = (style as HTMLStyleElement).sheet!;
        prune(sheet.cssRules, sheet);
      }
    });
  await dropTabOverride();
  await expect(other().first()).toHaveCSS(
    "background-color",
    /^oklch\(0\.99\d* [\d.e-]+ ([\d.]+|none) \/ 0\.4\)$/,
  );
  await expect(selected()).toHaveCSS(
    "background-color",
    colors.backgroundPrimary,
  );
  await expect(selected()).toHaveCSS("color", colors.accent);
  await expect(other().first()).toHaveCSS("color", colors.text);
  // ...and 80% on a dark one
  await page.evaluate((id) => game.actors.get(id)!.sheet!.close(), actorId);
  await setSettings(page, { defaultThemeName: "tabsDarkTheme" });
  sheet = await openSheet(page, `Actor.${actorId}`);
  await dropTabOverride();
  await expect(other().first()).toHaveCSS(
    "background-color",
    /^oklch\([\d.]+ [\d.e-]+ ([\d.]+|none) \/ 0\.8\)$/,
  );

  // a V1 theme's tab styles, as overrides
  await page.evaluate((id) => game.actors.get(id)!.sheet!.close(), actorId);
  await setSettings(page, { defaultThemeName: "tabsV1Theme" });
  sheet = await openSheet(page, `Actor.${actorId}`);
  await expect(other().first()).toHaveCSS("color", "rgb(0, 0, 200)");
  await expect(other().first()).toHaveCSS("border-top-width", "3px");
  await expect(selected()).toHaveCSS("background-color", "rgb(0, 200, 0)");
  await expect(selected()).toHaveCSS("border-top-width", "3px");
  // and nothing of the default selected look that V1 didn't have: the
  // selected tab keeps tabStyle's colour, not the palette's accent
  await expect(selected()).toHaveCSS("color", "rgb(0, 0, 200)");
});

test("lists: headings and column headers are ruled in line, interactive rows are highlighted, and a variant override patches", async ({
  page,
}) => {
  await page.evaluate(
    (theme) => CONFIG.Investigator!.installTheme("listsReviewTheme", theme),
    testTheme("Lists Review", colors, {
      // a variant override patches: the highlight stays
      catalogue: {
        row: { variants: { interactive: { true: { cursor: "crosshair" } } } },
      },
    }),
  );
  await setSettings(page, {
    defaultThemeName: "listsReviewTheme",
    equipmentCategories: { general: { name: "General", fields: {} } },
  });
  const actorId = await createActor(page, { name: "Listed", type: "pc" });
  await createOwnedItem(page, actorId, { name: "Knife", type: "weapon" });
  await createOwnedItem(page, actorId, {
    name: "Lantern",
    type: "equipment",
    system: { categoryId: "general" },
  });
  const sheet = await openSheet(page, `Actor.${actorId}`);

  // the ability categories: centred, ruled with a line that fades out at
  // its ends instead of a border
  const centred = sheet.locator("h2.inv-section-heading").first();
  await expect(centred).toHaveCSS("border-bottom-style", "none");
  const rule = await resolve(
    centred,
    `oklch(from ${colors.controlBorder} l c h / 100%)`,
  );
  await expect(centred).toHaveCSS(
    "background-image",
    new RegExp(
      `linear-gradient\\(90deg, .* ${rule.replace(/[()]/g, "\\$&")} 50%`,
    ),
  );

  // the weapons table: bold, ruled headers, and a row that's highlighted
  // under the pointer and on keyboard focus
  await sheet.locator(".tab-strip > label", { hasText: "Combat" }).click();
  const header = sheet.locator(".inv-table-header").first();
  await expect(header).toHaveCSS("border-bottom-color", colors.controlBorder);
  await expect(header.getByText("Name", { exact: true })).toHaveCSS(
    "font-weight",
    "700",
  );
  const knife = sheet.locator(".inv-row--interactive_true", {
    hasText: "Knife",
  });
  const highlight = await resolve(
    knife,
    "color-mix(in srgb, var(--inv-feedback) 25%, transparent)",
  );
  // the highlight is a wash laid over the row's own fill
  const washed = new RegExp(
    `linear-gradient\\(${highlight.replace(/[()]/g, "\\$&")}`,
  );
  await expect(knife).toHaveCSS("background-image", "none");
  await expect(knife).toHaveCSS("cursor", "crosshair");
  await knife.hover();
  await expect(knife).toHaveCSS("background-image", washed);
  await page.mouse.move(0, 0);
  await page.keyboard.press("Shift");
  await knife.focus();
  await expect(knife).toHaveCSS("background-image", washed);

  // the ready weapon's panel: a plain section heading, ruled with a border
  await sheet.getByRole("switch", { name: "Ready Knife" }).click();
  const heading = sheet.locator(".inv-section-heading", { hasText: "Knife" });
  await expect(heading).toHaveCSS("border-bottom-style", "solid");
  await expect(heading).toHaveCSS("border-bottom-color", colors.controlBorder);

  // an equipment row, drawn as cells: its bar is highlighted from them, and
  // its column headers are bold
  await sheet.locator(".tab-strip > label", { hasText: "Equipment" }).click();
  await expect(sheet.locator(".inv-table-header > div").first()).toHaveCSS(
    "font-weight",
    "700",
  );
  await sheet.getByText("Lantern", { exact: true }).hover();
  await expect(sheet.locator("[data-highlighted]")).toHaveCSS(
    "background-image",
    washed,
  );
});

test("text: element defaults and the text classes take the palette", async ({
  page,
}) => {
  const success = "rgb(0, 150, 0)";
  await page.evaluate(
    ({ colors }) => {
      CONFIG.Investigator!.installTheme("textReviewTheme", {
        schemaVersion: "v1" as const,
        displayName: "Text Review",
        largeSheetRootStyle: {},
        logo: {
          frontTextElementStyle: {},
          rearTextElementStyle: {},
          textElementsStyle: {},
          backdropStyle: {},
        },
        colors,
        displayFont: "italic 400 16px serif",
        displayFontTextTransform: "uppercase",
      });
    },
    { colors: { ...colors, success } },
  );
  await setSettings(page, {
    defaultThemeName: "textReviewTheme",
    useCards: true,
    cardCategories: [
      {
        id: "stress",
        singleName: "Stress",
        pluralName: "Stresses",
        styleKey: "stress",
        threshold: 1,
        thresholdType: "limit",
      },
      {
        id: "clue",
        singleName: "Clue",
        pluralName: "Clues",
        styleKey: "clue",
        threshold: 1,
        thresholdType: "goal",
      },
    ],
  });
  const actorId = await createActor(page, { name: "Wordy", type: "pc" });
  const sheet = await openSheet(page, `Actor.${actorId}`);

  // headings: the display text style, from the palette
  const heading = sheet.locator("h2").first();
  await expect(heading).toHaveCSS("font-style", "italic");
  await expect(heading).toHaveCSS("text-transform", "uppercase");

  // displayText: the build points' label
  await sheet.getByLabel("Edit mode").click();
  const label = sheet.locator(".inv-display-text--size_sm").first();
  await expect(label).toHaveCSS("font-style", "italic");
  await expect(label).toHaveCSS("text-transform", "uppercase");

  // links are `link` (from the V1 accent)
  // a plain link (not one with a class of its own, like a pool's pips)
  const link = sheet
    .locator("a:not([class*=inv-])")
    .filter({ hasText: /\S/ })
    .first();
  await expect(link).toHaveCSS("color", colors.accent);

  // mutedText: the empty card list
  await sheet.locator(".tab-strip > label", { hasText: "Cards" }).click();
  const muted = sheet.locator(".inv-muted-text").first();
  await expect(muted).toHaveCSS(
    "color",
    await resolve(muted, "var(--inv-text-muted)"),
  );

  // outcome: a limit reached is danger, a goal met is success
  const danger = await resolve(muted, "var(--inv-danger)");
  for (const categoryId of ["stress", "clue"]) {
    await createOwnedItem(page, actorId, {
      name: categoryId,
      type: "card",
      system: {
        title: categoryId,
        cardCategoryMemberships: [{ categoryId, nonlethal: false, worth: 1 }],
        styleKeyCategoryId: categoryId,
      },
    });
  }
  await expect(
    sheet.locator(".inv-outcome--tone_danger", { hasText: "Stresses" }),
  ).toHaveCSS("color", danger);
  await expect(
    sheet.locator(".inv-outcome--tone_success", { hasText: "Clues" }),
  ).toHaveCSS("color", success);
});

test("sheet root: a V1 root style's backdrop (a data URL) and padding still apply", async ({
  page,
}) => {
  const svg = 'url("data:image/svg+xml;base64,PHN2Zy8+")';
  await page.evaluate(
    ({ colors, svg }) => {
      CONFIG.Investigator!.installTheme("rootReviewTheme", {
        schemaVersion: "v1" as const,
        displayName: "Root Review",
        largeSheetRootStyle: { backgroundImage: svg, padding: "30px" },
        logo: {
          frontTextElementStyle: {},
          rearTextElementStyle: {},
          textElementsStyle: {},
          backdropStyle: {},
        },
        colors,
      });
    },
    { colors, svg },
  );
  await setSettings(page, { defaultThemeName: "rootReviewTheme" });
  const actorId = await createActor(page, { name: "Rooted", type: "pc" });
  const sheet = await openSheet(page, `Actor.${actorId}`);
  const root = sheet.locator(".inv-sheet-root").first();
  await expect(root).toHaveCSS("padding-top", "30px");
  await expect(root).toHaveCSS(
    "background-image",
    /data:image\/svg\+xml;base64,PHN2Zy8\+/,
  );
  await expect(root).toHaveCSS("background-color", colors.wallpaper);
});

test("cards: a V1 category's style patches the base, whatever its key", async ({
  page,
}) => {
  await page.evaluate((colors) => {
    CONFIG.Investigator!.installTheme("cardsReviewTheme", {
      schemaVersion: "v1" as const,
      displayName: "Cards Review",
      largeSheetRootStyle: {},
      logo: {
        frontTextElementStyle: {},
        rearTextElementStyle: {},
        textElementsStyle: {},
        backdropStyle: {},
      },
      colors,
      cards: {
        base: { titleStyle: { color: "rgb(200, 0, 0)" } },
        categories: {
          "mental stress": {
            titleStyle: { color: "rgb(0, 0, 200)" },
            backdropStyle: { backgroundColor: "rgb(0, 200, 0)" },
          },
        },
      },
    });
  }, colors);
  await setSettings(page, {
    defaultThemeName: "cardsReviewTheme",
    useCards: true,
    cardCategories: [
      {
        id: "stress",
        singleName: "Stress",
        pluralName: "Stresses",
        styleKey: "mental stress",
        threshold: 3,
        thresholdType: "limit",
      },
      {
        id: "clue",
        singleName: "Clue",
        pluralName: "Clues",
        styleKey: "clue",
        threshold: 3,
        thresholdType: "goal",
      },
    ],
  });
  const actorId = await createActor(page, { name: "Dealt", type: "pc" });
  for (const [name, categoryId] of [
    ["Shaken", "stress"],
    ["Lead", "clue"],
  ]) {
    await createOwnedItem(page, actorId, {
      name,
      type: "card",
      system: {
        title: name,
        cardCategoryMemberships: [{ categoryId, nonlethal: false, worth: 1 }],
        styleKeyCategoryId: categoryId,
      },
    });
  }
  const sheet = await openSheet(page, `Actor.${actorId}`);
  await sheet.locator(".tab-strip > label", { hasText: "Cards" }).click();
  // the category's colour goes over the base's
  await expect(
    sheet.locator(".inv-card__title", { hasText: "Shaken" }),
  ).toHaveCSS("color", "rgb(0, 0, 200)");
  // a card in a category the theme doesn't style has the base's
  await expect(
    sheet.locator(".inv-card__title", { hasText: "Lead" }),
  ).toHaveCSS("color", "rgb(200, 0, 0)");
  // the base's backdrop is the surface layered over the wallpaper, and a
  // category's own colour replaces it
  const root = (name: string) =>
    sheet.locator(".inv-card__root", { hasText: name });
  await expect(root("Lead")).toHaveCSS(
    "background-image",
    /^linear-gradient\(/,
  );
  await expect(root("Shaken")).toHaveCSS("background-image", "none, none");
  await expect(root("Shaken")).toHaveCSS("background-color", "rgb(0, 200, 0)");
});

test("a V1 theme's polarity is measured from its text, and what overlaps is on its surface over the wallpaper", async ({
  page,
}) => {
  const install = (name: string, text: string) =>
    page.evaluate(
      ({ colors, name, text }) => {
        CONFIG.Investigator!.installTheme(name, {
          schemaVersion: "v1" as const,
          displayName: name,
          largeSheetRootStyle: {},
          logo: {
            frontTextElementStyle: {},
            rearTextElementStyle: {},
            textElementsStyle: {},
            backdropStyle: {},
          },
          colors: {
            ...colors,
            text,
            // translucent, but what overlaps is opaque all the same
            wallpaper: "rgb(20 40 60 / 0.5)",
            backgroundPrimary: "rgba(255, 255, 255, 0.5)",
          },
        });
      },
      { colors, name, text },
    );
  await install("lightInkTheme", "oklch(0.9 0.02 80)");
  await install("darkInkTheme", "#433");
  await setSettings(page, { defaultThemeName: "lightInkTheme" });
  const partyId = await createActor(page, { name: "Crew", type: "party" });
  const sheet = await openSheet(page, `Actor.${partyId}`);
  const root = sheet.locator("[data-inv-theme]").first();
  await expect(root).toHaveCSS("color-scheme", "dark");
  const message = sheet.locator(".inv-floating--kind_overlay");
  await expect(message).toHaveCSS(
    "background-color",
    await resolve(message, "rgb(from rgb(20 40 60) r g b / 1)"),
  );
  await expect(message).toHaveCSS(
    "background-image",
    "linear-gradient(rgba(255, 255, 255, 0.5) 0px, rgba(255, 255, 255, 0.5) 0px)",
  );

  await setSettings(page, { defaultThemeName: "darkInkTheme" });
  await expect(root).toHaveCSS("color-scheme", "light");
});

test("surfaces: the party sheet's empty message floats, and an ability nobody has is on the danger surface", async ({
  page,
}) => {
  // Teal's surfaces are translucent
  await setSettings(page, { defaultThemeName: "tealTheme" });
  const partyId = await createActor(page, { name: "Crew", type: "party" });
  const sheet = await openSheet(page, `Actor.${partyId}`);

  // the empty party's message is the overlay, not the whole sheet
  const message = sheet.locator(".inv-floating--kind_overlay");
  await expect(message).toHaveCount(1);
  await expect(message).toContainText("No actors in this party yet");
  await expect(message).toHaveCSS("border-top-left-radius", /px$/);
  // on the solid surface: opaque, though the surface isn't
  await expect(message).toHaveCSS("background-color", /^rgb\(/);
  await expect(sheet.locator(".inv-sheet-root").first()).toHaveCSS(
    "border-top-left-radius",
    "0px",
  );

  // with a member, abilities nobody has rated are on the danger surfaces
  const memberId = await createActor(page, { name: "Member", type: "pc" });
  await page.evaluate(
    async ({ partyId, memberId }) => {
      await game.actors
        .get(partyId)!
        .update({ system: { actorIds: [memberId] } });
    },
    { partyId, memberId },
  );
  const zeroCell = sheet
    .locator(".inv-party-cell--zero_true.inv-party-cell--header_false")
    .first();
  await expect(zeroCell).toBeVisible();
  const odd = await zeroCell.evaluate((el) =>
    el.classList.contains("inv-party-cell--odd_true"),
  );
  // the recipe's danger tint: the surface (white, at 50% or 20%) mixed
  // halfway with red
  await expect(zeroCell).toHaveCSS(
    "background-color",
    odd
      ? /^color\(srgb 1 0\.3\d* 0\.3\d* \/ 0\.75\d*\)$/
      : /^color\(srgb 1 0\.\d+ 0\.\d+ \/ 0\.6\d*\)$/,
  );
  // the header cells, stuck over the others, are opaque
  await expect(sheet.locator(".inv-party-cell--header_true").first()).toHaveCSS(
    "background-color",
    /^rgb\(/,
  );
});
