import { z } from "zod";

import * as c from "../constants";
import { assertGame } from "../functions/isGame";
import type { ClientSettings } from "../fvtt-exports";

const getSetting =
  <T = string>(key: string) =>
  (): T => {
    assertGame(game);
    // @ts-expect-error settings are typed now, but we're doing our own thing
    return game.settings.get(c.systemId, key) as T;
  };

const setSetting =
  <T = string>(key: string) =>
  (value: T) => {
    assertGame(game);
    // @ts-expect-error settings are typed now, but we're doing our own thing
    return game.settings.set(c.systemId, key, value);
  };

interface SettingFactoryArgs<T> {
  key: string;
  name: string;
  scope?: "world" | "client";
  config?: boolean;
  choices?: (T extends number | string ? Record<T, string> : never) | undefined;
  default: T;
  onChange?: (newVal: T) => void;
  exportable?: boolean;
  managedBySettingsForm?: boolean;
  /**
   * Brings a stored value up to date when it's read, for a setting whose
   * shape has changed: worlds keep what they saved before.
   */
  normalize?: (stored: any) => T;
}

interface SettingObject<T, TValidator extends z.ZodType | undefined> {
  key: string;
  default: T;
  get: () => T;
  // set: (value: T) => Promise<T>;
  set: (
    value: T,
  ) => Promise<
    ClientSettings.SettingInitializedType<
      "investigator",
      ClientSettings.KeyFor<"investigator">
    >
  >;
  exportable: boolean;
  managedBySettingsForm: boolean;
  validator?: TValidator;
}

// a nest of factories! I'll walk you through it...
export const createSetting =
  // the first factory allows us to inject TSetting, the main type of the
  // setting
  <TSetting>() =>
    // the second factory allows us to inject TValidator, the type of
    // the validator for this setting factory. it's a separate call from
    // the first one so we can be explicit about TSetting but use inference for
    // TValidator. We also give Foundry its "type" (which is basically a
    // constructor) here.
    <
      TValidator extends
        | z.ZodType<TSetting>
        | z.ZodOptional<z.ZodType<TSetting>>
        | undefined = undefined,
    >(
      type: any,
      validator?: TValidator,
    ) =>
    // finally, the actual function that creates the setting. the args (see
    // SettingFactoryArgs<...> and SettingObject<...> at the end of the signature)
    // for this function are based on TSetting and TValidator
    ({
      default: _default,
      key,
      name,
      config = false,
      scope = "world",
      choices,
      onChange,
      exportable = true,
      managedBySettingsForm = true,
      normalize,
    }: SettingFactoryArgs<TSetting>): SettingObject<TSetting, TValidator> => {
      Hooks.once("init", () => {
        assertGame(game);
        // the actual foundry setting is registered here
        // @ts-expect-error settings are typed now, but we're doing our own thing
        game.settings.register(c.systemId, key, {
          name,
          scope,
          config,
          default: _default,
          type,
          choices,
          onChange,
        });
      });
      return {
        key,
        default: _default,
        get: normalize
          ? () => normalize(getSetting<unknown>(key)())
          : getSetting<TSetting>(key),
        set: setSetting<TSetting>(key),
        exportable,
        managedBySettingsForm,
        validator: validator,
      };
    };

/**
 * Creates a setting object with a string value.
 */
// two nested factories, so we need two sets of parentheses. the first one
// is how we inject the type of the setting. the second one is where we supply
// the "type" that foundry wants and the validator.
export const createSettingString = createSetting<string>()(String, z.string());

export const createSettingArrayOfString = createSetting<string[]>()(
  Array,
  z.array(z.string()),
);

export const createSettingBoolean = createSetting<boolean>()(
  Boolean,
  z.boolean(),
);
