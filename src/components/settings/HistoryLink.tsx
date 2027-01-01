import { FaClockRotateLeft } from "react-icons/fa6";

import { settingsHistory } from "./directions";
import { SettingsMenuLink } from "./SettingsMenuLink";

/** A link to the settings history, from any page */
export const HistoryLink = () => (
  <SettingsMenuLink
    from="root"
    to={settingsHistory()}
    label="Settings history"
    description="SettingsHistoryDescription"
    icon={<FaClockRotateLeft />}
  />
);

HistoryLink.displayName = "HistoryLink";
