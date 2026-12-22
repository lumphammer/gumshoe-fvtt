import type { PersonalDetailType } from "@lumphammer/investigator-fvtt-types";
import { useNavigationContext, useParams } from "@lumphammer/minirouter";
import type React from "react";
import { useCallback, useContext } from "react";

import { confirmADoodleDo } from "../../../functions/confirmADoodleDo";
import { AsyncTextInput } from "../../inputs/AsyncTextInput";
import { Button } from "../../inputs/Button";
import { Select } from "../../inputs/Select";
import { Toggle } from "../../inputs/Toggle";
import { SettingsGridField } from "../SettingsGridField";
import { InputGrid } from "../../inputs/InputGrid";
import { Translate } from "../../Translate";
import { ModifyContext } from "../contexts";
import { useStateSelector } from "../hooks";
import { personalDetail } from "./directions";
import { css } from "../../../styled-system/css";

export const PersonalDetailSettings = () => {
  const index = useParams(personalDetail);
  const { navigate } = useNavigationContext();
  const modify = useContext(ModifyContext);
  const { value: detail, freeze } = useStateSelector(
    (s) => s.settings.personalDetails[index],
  );

  const handleNameChange = useCallback(
    (name: string) => {
      modify((s) => {
        s.personalDetails[index].name = name;
      });
    },
    [index, modify],
  );

  const handleTypeChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const type = e.currentTarget.value as PersonalDetailType;
      modify((s) => {
        s.personalDetails[index].type = type;
      });
    },
    [index, modify],
  );

  const handleDriveChange = useCallback(
    (drive: boolean) => {
      modify((s) => {
        s.personalDetails[index].drive = drive;
      });
    },
    [index, modify],
  );

  const { value: pcStats } = useStateSelector((s) => s.settings.pcStats);

  const handleCountedByChange = useCallback(
    (countedBy: string) => {
      modify((s) => {
        s.personalDetails[index].countedBy = countedBy.trim() || undefined;
      });
    },
    [index, modify],
  );

  const handleLoseOnRatingDropChange = useCallback(
    (loseOnRatingDrop: boolean) => {
      modify((s) => {
        s.personalDetails[index].loseOnRatingDrop = loseOnRatingDrop;
      });
    },
    [index, modify],
  );

  const handleLossStatChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const lossStat = e.currentTarget.value;
      modify((s) => {
        s.personalDetails[index].lossStat = lossStat || undefined;
      });
    },
    [index, modify],
  );

  const handleClickDelete = useCallback(async () => {
    const aye = await confirmADoodleDo({
      message: "DeletePersonalDetailName",
      confirmText: "Delete",
      cancelText: "Cancel",
      confirmIconClass: "fa-trash",
      resolveFalseOnCancel: true,
      values: { Name: detail?.name ?? "" },
    });
    if (aye) {
      // keep showing this detail while the panel animates out, rather than
      // whatever slides into its index
      freeze();
      navigate("here", "up");
      modify((s) => {
        s.personalDetails.splice(index, 1);
      });
    }
  }, [detail?.name, freeze, index, modify, navigate]);

  return (
    <InputGrid>
      <SettingsGridField label="Name">
        <AsyncTextInput value={detail?.name} onChange={handleNameChange} />
      </SettingsGridField>
      <SettingsGridField label="Type">
        <Select value={detail?.type ?? "text"} onChange={handleTypeChange}>
          <option value="text">
            <Translate>Text</Translate>
          </option>
          <option value="item">
            <Translate>Item</Translate>
          </option>
        </Select>
      </SettingsGridField>
      <SettingsGridField label="IsADrive">
        <div>
          <Toggle
            checked={detail?.drive ?? false}
            onChange={handleDriveChange}
          />
          <div className={css({ fontSize: "0.85em" })}>
            <Translate>IsADriveHint</Translate>
          </div>
        </div>
      </SettingsGridField>
      {detail?.type === "item" && (
        <>
          <SettingsGridField label="CountedBy">
            <div>
              <AsyncTextInput
                value={detail.countedBy ?? ""}
                onChange={handleCountedByChange}
              />
              <div className={css({ fontSize: "0.85em" })}>
                <Translate>CountedByHint</Translate>
              </div>
            </div>
          </SettingsGridField>
          {(detail.countedBy ?? "") !== "" && (
            <>
              <SettingsGridField label="LostWhenTheRatingDrops">
                <div>
                  <Toggle
                    checked={detail.loseOnRatingDrop ?? false}
                    onChange={handleLoseOnRatingDropChange}
                  />
                  <div className={css({ fontSize: "0.85em" })}>
                    <Translate>LostWhenTheRatingDropsHint</Translate>
                  </div>
                </div>
              </SettingsGridField>
              <SettingsGridField label="StatRaisedForEachLost">
                <Select
                  value={detail.lossStat ?? ""}
                  onChange={handleLossStatChange}
                >
                  <option value="">
                    <Translate>None</Translate>
                  </option>
                  {Object.entries(pcStats ?? {}).map(([id, stat]) => (
                    <option key={id} value={id}>
                      {stat.name}
                    </option>
                  ))}
                </Select>
              </SettingsGridField>
            </>
          )}
        </>
      )}
      <SettingsGridField label="Delete">
        <Button className={css({ width: "auto" })} onClick={handleClickDelete}>
          <i className="fas fa-trash" /> <Translate>Delete</Translate>
        </Button>
      </SettingsGridField>
    </InputGrid>
  );
};

PersonalDetailSettings.displayName = "PersonalDetailSettings";
