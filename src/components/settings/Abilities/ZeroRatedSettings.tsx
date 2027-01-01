import { useContext } from "react";

import { ZeroRatedRulesFields } from "../../abilities/ZeroRatedRulesFields";
import { InputGrid } from "../../inputs/InputGrid";
import { Translate } from "../../Translate";
import type { ZeroRatedRules } from "../../../module/zeroRated/rules";
import { DispatchContext, StateContext } from "../contexts";
import { store } from "../store";
import { SettingBadge } from "../SettingStatusBadge";
import { SettingsGridField } from "../SettingsGridField";
import { SettingsNote } from "../SettingsNote";

/**
 * What happens when a character uses a General ability they have a rating of
 * 0 in: for tests, and for attacks (most games let anyone fight, badly).
 * Abilities can have their own rules instead.
 */
export const ZeroRatedSettings = () => {
  const { settings } = useContext(StateContext);
  const dispatch = useContext(DispatchContext);
  // merged into the rules as they are when it's applied, so changes in quick
  // succession don't undo each other
  const patch =
    (key: "zeroRatedTests" | "zeroRatedAttacks") =>
    (changes: Partial<ZeroRatedRules>) => {
      dispatch(
        store.creators.modify({
          fn: (draft) => {
            Object.assign(draft[key], changes);
          },
        }),
      );
    };

  return (
    <>
      <SettingsNote mode="info">
        <Translate>ZeroRatedAbilitiesNote</Translate>
      </SettingsNote>
      <h3>
        <Translate>Tests</Translate> <SettingBadge setting="zeroRatedTests" />
      </h3>
      <InputGrid>
        <ZeroRatedRulesFields
          rules={settings.zeroRatedTests}
          onChange={patch("zeroRatedTests")}
          rulesFor="test"
          Field={SettingsGridField}
        />
      </InputGrid>
      <h3>
        <Translate>Attacks</Translate>{" "}
        <SettingBadge setting="zeroRatedAttacks" />
      </h3>
      <InputGrid>
        <ZeroRatedRulesFields
          rules={settings.zeroRatedAttacks}
          onChange={patch("zeroRatedAttacks")}
          rulesFor="attack"
          Field={SettingsGridField}
        />
      </InputGrid>
    </>
  );
};

ZeroRatedSettings.displayName = "ZeroRatedSettings";
