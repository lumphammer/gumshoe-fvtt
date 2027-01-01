import { useContext } from "react";

import { css, cx } from "../../styled-system/css";
import { badge } from "../../styled-system/recipes";
import { Translate } from "../Translate";
import {
  ComparisonContext,
  getStatusOf,
  type SettingStatus,
} from "./compareWithPreset";
import { getFieldSettings, type PageSetting } from "./settingPages";

/** Says that a setting, or something on a page, has been changed. */
export const SettingStatusBadge = ({
  status,
}: {
  status: SettingStatus | null | undefined;
}) =>
  status && (
    <span
      data-setting-status={status}
      className={cx(
        badge({
          size: "sm",
          tone: status === "unsaved" ? "warning" : "neutral",
        }),
        css({ verticalAlign: "middle" }),
      )}
    >
      <Translate>{status === "unsaved" ? "Unsaved" : "Modified"}</Translate>
    </span>
  );

SettingStatusBadge.displayName = "SettingStatusBadge";

/** Says whether a setting's been changed, going by the unsaved settings. */
export const SettingBadge = ({ setting }: { setting: PageSetting }) => {
  const comparison = useContext(ComparisonContext);
  return (
    <SettingStatusBadge
      status={comparison && getStatusOf(comparison, getFieldSettings(setting))}
    />
  );
};

SettingBadge.displayName = "SettingBadge";
