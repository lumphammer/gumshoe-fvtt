import { useState } from "react";

import * as constants from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSettings } from "../../hooks/useSettings";
import type { SourceOfStabilityItem } from "../../module/items/sourceOfStability";
import { sourceTestCost } from "../../module/sources/rules";
import { getSourceTestIn } from "../../module/sources/sourceTest";
import { testWithSource } from "../../module/sources/testWithSource";
import { hasZeroRatedPenalties } from "../../module/zeroRated/rules";
import { css, cx } from "../../styled-system/css";
import { button, displayText } from "../../styled-system/recipes";
import { ConditionsWarning } from "../abilities/ConditionsWarning";
import { ZeroRatedWarning } from "../abilities/ZeroRatedWarning";
import { Callout } from "../Callout";
import { RollPopover } from "../characters/RollPopover";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { Select } from "../inputs/Select";
import { SpendButtons } from "../inputs/SpendButtons";
import { Translate } from "../Translate";

type SourceTestPanelProps = {
  source: SourceOfStabilityItem;
  /** once it's rolled, to close the popover */
  onDone: () => void;
};

const SourceTestPanel = ({ source, onDone }: SourceTestPanelProps) => {
  const name = useItemSelector(source, (snapshot) => snapshot.name);
  const { test, actorName, category, stabilityName } = useActorAndSettings(
    source.actor,
    (actor, settings) => ({
      test:
        actor?.type === constants.pc ? getSourceTestIn(actor, settings) : null,
      actorName: actor?.name ?? "",
      category: settings.sourceTestSpendCategory,
      stabilityName: settings.stabilityAbility,
    }),
  );
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [pickedSpend, setPickedSpend] = useState(0);
  const [busy, setBusy] = useState(false);

  if (test === null) {
    return (
      <Translate values={{ AbilityName: stabilityName }}>
        NoAbilityNameAbility
      </Translate>
    );
  }
  const {
    stability,
    zeroRated,
    difficulty,
    conditions,
    maxUsefulSpend,
    isInNoStateToSpend,
  } = test;
  // only what has a point to spend, which may have changed since it was picked
  const abilities = test.abilities.filter(({ pool }) => pool >= sourceTestCost);
  const ability = abilities.find(({ id }) => id === pickedId) ?? abilities[0];
  const maxSpend = Math.min(maxUsefulSpend, Math.max(0, stability.pool));
  const canMakeSure =
    maxSpend === maxUsefulSpend && !zeroRated?.oneIsDamagingFailure;
  const spend = Math.min(pickedSpend, maxSpend);

  const onTest = () => {
    if (ability === undefined) return;
    setBusy(true);
    testWithSource(source, { abilityId: ability.id, stabilitySpend: spend })
      .then(onDone)
      .catch((error: unknown) => {
        systemLogger.error("Failed to test Stability with a Source", error);
        ui.notifications?.error(getTranslated("SourceTestFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div
      data-testid="source-test-panel"
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "0.5em",
      })}
    >
      <div
        className={cx(
          displayText({ size: "md" }),
          css({ overflowWrap: "anywhere" }),
        )}
      >
        <Translate values={{ Name: name }}>TimeWithName</Translate>
      </div>
      <div>
        <Translate
          values={{
            AbilityName: stability.name,
            Difficulty: String(difficulty),
          }}
        >
          SourceTestHint
        </Translate>
      </div>
      {ability === undefined ? (
        <Callout tone="danger">
          <Translate values={{ Category: category }}>
            NoCategoryPointsLeft
          </Translate>
        </Callout>
      ) : (
        <InputGrid>
          <GridField label="Spend 1 from">
            <Select
              value={ability.id}
              onChange={(e) => setPickedId(e.currentTarget.value)}
            >
              {abilities.map(({ id, name, pool }) => (
                <option key={id} value={id}>
                  {getTranslated("NamePoolLeft", {
                    Name: name,
                    Pool: String(pool),
                  })}
                </option>
              ))}
            </Select>
          </GridField>
          {maxUsefulSpend > 0 && (
            <GridField label={stability.name} noTranslate noLabel>
              <SpendButtons
                value={spend}
                onChange={setPickedSpend}
                max={maxSpend}
                highest={maxUsefulSpend}
                disabled={maxSpend === 0}
                overflowToMax
              />
              <div
                data-testid="source-spend-hint"
                className={css({ fontSize: "0.9em", marginTop: "0.3em" })}
              >
                <Translate
                  values={{
                    AbilityName: stability.name,
                    Points: String(maxUsefulSpend),
                  }}
                >
                  {canMakeSure ? "SourceSpendMakesSure" : "SourceSpendHelps"}
                </Translate>
              </div>
            </GridField>
          )}
        </InputGrid>
      )}
      {!zeroRated?.needsRating && conditions.length > 0 && (
        <InputGrid>
          <ConditionsWarning modifiers={conditions} use="trauma" />
        </InputGrid>
      )}
      {isInNoStateToSpend && (
        <Callout tone="warning">
          <Translate values={{ ActorName: actorName }}>
            NoStateToSpendInvestigative
          </Translate>
        </Callout>
      )}
      {zeroRated?.needsRating && (
        <Callout tone="danger">
          <Translate values={{ AbilityName: stability.name }}>
            NeedsARatingToTest
          </Translate>
        </Callout>
      )}
      {hasZeroRatedPenalties(zeroRated) && (
        <ZeroRatedWarning rules={zeroRated} use="test" />
      )}
      <Button
        kind="cta"
        className={css({ width: "auto", margin: "0" })}
        disabled={
          busy || ability === undefined || zeroRated?.needsRating === true
        }
        onClick={onTest}
      >
        <Translate>Test</Translate> <i className="fa fa-dice" />
      </Button>
    </div>
  );
};

/**
 * Regain Stability in a scene with a Source (see `module/sources`), on its
 * row (as an icon) or its sheet. Nothing for someone who can't change it.
 */
export const SourceTestButton = ({
  source,
  compact = false,
}: {
  /** a PC's, which isn't lost */
  source: SourceOfStabilityItem;
  compact?: boolean;
}) => {
  const isEditable = useIsEditable();
  const name = useItemSelector(source, (snapshot) => snapshot.name);
  const abilityName = useSettings((s) => s.stabilityAbility);
  // there may be several Sources
  const label = getTranslated("RegainAbilityNameWithName", {
    AbilityName: abilityName,
    Name: name,
  });
  if (!isEditable) return null;
  return (
    <RollPopover
      trigger={
        compact ? (
          <i className="fa fa-hand-holding-heart" aria-hidden />
        ) : (
          <>
            <i className="fa fa-hand-holding-heart" aria-hidden />{" "}
            <Translate values={{ AbilityName: abilityName }}>
              RegainAbilityName
            </Translate>
          </>
        )
      }
      triggerProps={{
        className: cx(
          button({ kind: compact ? "ghost" : "default" }),
          compact
            ? css({
                "&&": { width: "auto" },
                padding: "0 0.3em",
                margin: "0.1em 0",
                lineHeight: 1.4,
              })
            : css({ width: "100%" }),
        ),
        title: compact ? label : undefined,
        "aria-label": label,
      }}
      label={label}
    >
      {(close) => <SourceTestPanel source={source} onDone={close} />}
    </RollPopover>
  );
};

SourceTestButton.displayName = "SourceTestButton";
