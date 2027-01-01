import { systemId } from "../constants";
import { assertGame } from "../functions/isGame";
import { settings } from "../settings/settings";

const tabBadgeClass = "investigator-settings-tab-badge";
const buttonBadgeClass = "investigator-settings-button-badge";

/** How many things there are in our settings for this user to see to. */
const countThingsToSee = () => {
  assertGame(game);
  if (!game.user?.isGM || !game.user.can("SETTINGS_MODIFY")) return 0;
  return settings.awaitingPresetChoice.get() ? 1 : 0;
};

const setCount = (badge: HTMLElement, count: number) => {
  badge.textContent = String(count);
  badge.hidden = count === 0;
};

/** The badge for our button in the settings tab. It's kept up to date. */
export const createButtonBadge = () => {
  const badge = document.createElement("span");
  badge.className = buttonBadgeClass;
  setCount(badge, countThingsToSee());
  return badge;
};

const updateBadges = () => {
  const count = countThingsToSee();
  // (the settings tab's popout can be in a window of its own)
  for (const app of [ui.settings, ui.settings?.popout]) {
    const badge = app?.element?.querySelector<HTMLElement>(
      `.${buttonBadgeClass}`,
    );
    if (badge) setCount(badge, count);
  }

  const tabs = document.querySelector("#sidebar-tabs");
  // Foundry's own, in case ours can't be shown (see settingsBadge.css)
  tabs
    ?.querySelector('button[data-tab="settings"] ~ .notification-pip')
    ?.classList.toggle("active", count > 0);
  tabs?.parentElement?.querySelector(`.${tabBadgeClass}`)?.remove();
  if (tabs && count > 0) {
    const badge = document.createElement("div");
    badge.className = tabBadgeClass;
    // it's on our button too, which is where it says what it's about
    badge.ariaHidden = "true";
    setCount(badge, count);
    tabs.after(badge);
  }
};

/**
 * Show a badge on Foundry's settings tab, and on our button in it, while
 * there's something in our settings for the GM to see to.
 */
export const installSettingsBadge = () => {
  const updateIfOurs = (setting: Setting.Implementation) => {
    if (
      setting.key === `${systemId}.awaitingPresetChoice` ||
      setting.key === "core.permissions"
    ) {
      updateBadges();
    }
  };
  Hooks.once("ready", () => {
    updateBadges();
    Hooks.on("createSetting", updateIfOurs);
    Hooks.on("updateSetting", updateIfOurs);
    // their role decides whether they can change settings
    Hooks.on("updateUser", updateBadges);
  });
};
