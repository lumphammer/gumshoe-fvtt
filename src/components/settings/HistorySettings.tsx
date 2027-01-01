import { Link } from "@lumphammer/minirouter";
import { useContext } from "react";
import { FaChevronRight } from "react-icons/fa6";

import { useSettings } from "../../hooks/useSettings";
import { css, cx } from "../../styled-system/css";
import { mutedText, row } from "../../styled-system/recipes";
import { Translate } from "../Translate";
import { StateContext } from "./contexts";
import { settingsHistoryEntry } from "./directions";
import {
  describeHistoryEntry,
  formatHistoryTime,
  getEntryFields,
} from "./historyText";
import { SettingsEmptyState } from "./SettingsEmptyState";
import { useStabilityNames } from "./Stability/NamedTranslate";

/** Each time the settings have been saved, the latest first. */
export const HistorySettings = () => {
  const { settings } = useContext(StateContext);
  const history = useSettings((s) => s.settingsHistory);
  const names = {
    ...useStabilityNames(),
    AbilityName: settings.sanityCapAbility,
  };
  if (history.length === 0) {
    return <SettingsEmptyState message="No changes have been recorded yet" />;
  }
  return (
    <ol
      data-testid="settings-history"
      className={css({ listStyle: "none", margin: 0, padding: 0 })}
    >
      {[...history].reverse().map((entry) => {
        const count = getEntryFields(entry).length;
        return (
          <li key={entry.id} className={css({ margin: 0 })}>
            <Link
              to={settingsHistoryEntry(entry.id)}
              className={cx(
                row({ interactive: true, divided: true }),
                css({
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75em",
                  padding: "0.6em 1em",
                }),
              )}
            >
              <span className={css({ flex: "[1]", minWidth: 0 })}>
                <span className={css({ display: "block" })}>
                  {describeHistoryEntry(entry, names)}
                </span>
                <span
                  className={cx(
                    mutedText({ size: "sm" }),
                    css({ display: "block" }),
                  )}
                >
                  {formatHistoryTime(entry.time)}, {entry.userName}
                </span>
              </span>
              <span className={cx(mutedText(), css({ whiteSpace: "nowrap" }))}>
                <Translate values={{ N: String(count) }}>
                  {count === 1 ? "One setting" : "N settings"}
                </Translate>
              </span>
              <FaChevronRight className={css({ opacity: 0.6 })} />
            </Link>
          </li>
        );
      })}
    </ol>
  );
};

HistorySettings.displayName = "HistorySettings";
