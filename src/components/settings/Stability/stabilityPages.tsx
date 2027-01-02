import { Translate } from "../../Translate";
import type { SettingsPageDef } from "../SettingsMenu";
import {
  bondsSettings,
  disordersSettings,
  pillarsSettings,
  revelationsSettings,
  sourcesSettings,
  stabilityStates,
  traumaTypes,
} from "./directions";

const onOff = (on: boolean) => <Translate>{on ? "On" : "Off"}</Translate>;

/**
 * The pages under the Sanity & Stability settings, in menu order.
 */
export const stabilityPages: SettingsPageDef[] = [
  {
    direction: stabilityStates,
    label: "Stability states",
    description: "StabilityStatesDescription",
    summary: (s) => onOff(s.useStabilityStates),
  },
  {
    direction: bondsSettings,
    label: "Bonds",
    description: "BondsDescription",
    summary: (s) => onOff(s.useBonds),
  },
  {
    direction: pillarsSettings,
    label: "Pillars of Sanity",
    description: "PillarsOfSanityDescription",
    // they go with Sanity's rating
    summary: (s) => onOff(s.useSanityRules && s.usePillarsOfSanity),
  },
  {
    direction: revelationsSettings,
    label: "Revelations",
    description: "RevelationsDescription",
    summary: (s) => onOff(s.useSanityRules && s.useRevelationLosses),
  },
  {
    direction: sourcesSettings,
    label: "Sources of Stability",
    description: "SourcesOfStabilityDescription",
    summary: (s) => onOff(s.useSourcesOfStability),
  },
  {
    direction: disordersSettings,
    label: "Disorders",
    description: "DisordersDescription",
    summary: (s) => onOff(s.useDisorders),
  },
  {
    direction: traumaTypes,
    label: "Trauma types",
    description: "TraumaTypesDescription",
    summary: (s) => (s.useTrauma ? s.traumaTypes.length : onOff(false)),
  },
];
