import {
  type AnyDirection,
  type AnyStep,
  Link,
  useNavigationContext,
} from "@lumphammer/minirouter";
import { Fragment, type ReactNode, useContext } from "react";
import { FaChevronRight } from "react-icons/fa6";

import { getTranslated } from "../../functions/getTranslated";
import { useSettings } from "../../hooks/useSettings";
import { Translate } from "../Translate";
import { npcStats, personalDetail } from "./Actors/directions";
import { cardCategory } from "./Cards/directions";
import { StateContext } from "./contexts";
import { settingsHistoryEntry } from "./directions";
import { formatHistoryTime } from "./historyText";
import { equipmentCategory, equipmentField } from "./Equipment/directions";
import { traumaType } from "./Stability/directions";
import { stat } from "./Stats/directions";
import { displayText } from "../../styled-system/recipes";
import { css, cx } from "../../styled-system/css";

type PageWithLabel = { direction: AnyDirection; label: string };

type SettingsBreadcrumbsProps = {
  /** directions with a fixed label, and their sub-pages, if any */
  pages: (PageWithLabel & { subPages?: PageWithLabel[] })[];
  className?: string;
};

/**
 * Shows the path to the current settings panel, with a link to each step on
 * the way. Must be rendered at the root of the settings router.
 */
export const SettingsBreadcrumbs = ({
  pages,
  className,
}: SettingsBreadcrumbsProps) => {
  const { settings } = useContext(StateContext);
  const history = useSettings((s) => s.settingsHistory);
  const { currentStep, childSteps } = useNavigationContext();
  const path = currentStep ? [currentStep, ...childSteps] : [];

  const unnamed = <Translate>Unnamed</Translate>;

  // `parent` is the step before this one in the path, for things which are
  // indexed within their parent
  const getLabel = (step: AnyStep, parent: AnyStep | undefined): ReactNode => {
    const page = pages
      .flatMap((p) => [p, ...(p.subPages ?? [])])
      .find(({ direction }) => direction.match(step));
    if (page) {
      return <Translate>{page.label}</Translate>;
    }
    if (settingsHistoryEntry.match(step)) {
      const entry = history.find(({ id }) => id === step.params);
      return entry ? formatHistoryTime(entry.time) : unnamed;
    }
    if (cardCategory.match(step)) {
      return settings.cardCategories[step.params]?.singleName || unnamed;
    }
    if (traumaType.match(step)) {
      return settings.traumaTypes[step.params]?.name || unnamed;
    }
    if (personalDetail.match(step)) {
      return settings.personalDetails[step.params]?.name || unnamed;
    }
    if (stat.match(step)) {
      const stats = settings[npcStats.match(parent) ? "npcStats" : "pcStats"];
      const id = Object.keys(stats)[step.params];
      return (id !== undefined && stats[id].name) || unnamed;
    }
    if (equipmentCategory.match(step)) {
      const category = Object.values(settings.equipmentCategories)[step.params];
      return category?.name || unnamed;
    }
    if (equipmentField.match(step) && equipmentCategory.match(parent)) {
      const category = Object.values(settings.equipmentCategories)[
        parent.params
      ];
      const field = category && Object.values(category.fields)[step.params];
      return field?.name || unnamed;
    }
    return step.direction.description;
  };

  const crumbs = [
    { key: "home", to: [], label: <Translate>Settings</Translate> },
    ...path.map((step, i) => ({
      key: step.id,
      to: path.slice(0, i + 1),
      label: getLabel(step, path[i - 1]),
    })),
  ];

  return (
    <nav
      className={cx(
        cx(displayText({ size: "lg" }), className),
        css({ padding: "0.3em 0 0.1em 0" }),
      )}
      aria-label={getTranslated("Breadcrumbs")}
    >
      {crumbs.map(({ key, to, label }, i) => {
        const isCurrent = i === crumbs.length - 1;
        return (
          <Fragment key={key}>
            {i > 0 && (
              <FaChevronRight
                className={css({
                  fontSize: "0.7em",
                  opacity: 0.6,
                  marginInline: "0.5em",
                })}
              />
            )}
            {isCurrent ? (
              <span aria-current="page">{label}</span>
            ) : (
              <Link from="root" to={to}>
                {label}
              </Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
};

SettingsBreadcrumbs.displayName = "SettingsBreadcrumbs";
