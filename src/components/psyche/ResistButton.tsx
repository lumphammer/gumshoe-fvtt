import { useState } from "react";

import * as constants from "../../constants";
import { confirmBondSpends } from "../../functions/confirmBondSpends";
import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { resistDisorder } from "../../module/disorders/resistDisorder";
import { getResistTestIn } from "../../module/disorders/resistTest";
import { isBondItem } from "../../module/items/bond";
import type { DisorderItem } from "../../module/items/disorder";
import { css, cx } from "../../styled-system/css";
import { displayText } from "../../styled-system/recipes";
import { BondSpendFields } from "../abilities/BondSpendFields";
import { ConditionsWarning } from "../abilities/ConditionsWarning";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { NumberInput, validateNumber } from "../inputs/NumberInput";
import { SpendButtons } from "../inputs/SpendButtons";
import { Translate } from "../Translate";
import { PsycheTestButton } from "./PsycheTestButton";

const ResistPanel = ({
  disorder,
  onDone,
}: {
  disorder: DisorderItem;
  /** once it's rolled, to close the popover */
  onDone: () => void;
}) => {
  const { name, trigger, usualModifier } = useItemSelector(
    disorder,
    ({ name, system }) => ({
      name,
      trigger: system.trigger,
      usualModifier: system.difficultyModifier,
    }),
  );
  // the GM may say it's harder or easier this time. What's been typed, which
  // may not be a number yet.
  const [typedModifier, setTypedModifier] = useState<string | null>(null);
  const modifierText = typedModifier ?? String(usualModifier);
  const validation = validateNumber(modifierText, { integer: true });
  const modifier =
    validation.state === "succeeded" ? validation.value : usualModifier;
  const [pickedSpend, setPickedSpend] = useState(0);
  // points by Bond id
  const [bondSpends, setBondSpends] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const { actor } = disorder;
  const { test, stabilityName } = useActorAndSettings(
    actor,
    (snapshot, settings) => ({
      test:
        snapshot?.type === constants.pc
          ? getResistTestIn(snapshot, modifier, settings)
          : null,
      stabilityName: settings.stabilityAbility,
    }),
  );

  if (test === null) {
    return (
      <Translate values={{ AbilityName: stabilityName }}>
        NoAbilityNameAbility
      </Translate>
    );
  }
  const { stability, difficulty, conditions, maxUsefulSpend, bonds } = test;
  const maxSpend = Math.min(maxUsefulSpend, Math.max(0, stability.pool));
  const spend = Math.min(pickedSpend, maxSpend);

  const makeTest = async () => {
    const spends = bonds.flatMap(({ id }) => {
      // the live Bonds (the test re-checks what they can spare)
      const bond = actor?.items.get(id);
      return isBondItem(bond) ? [{ bond, spend: bondSpends[id] ?? 0 }] : [];
    });
    if (!(await confirmBondSpends(spends))) return;
    await resistDisorder(disorder, {
      difficultyModifier: modifier,
      stabilitySpend: spend,
      bondSpends: spends,
    });
    onDone();
  };

  const onTest = () => {
    setBusy(true);
    makeTest()
      .catch((error: unknown) => {
        systemLogger.error("Failed to test Stability to resist", error);
        ui.notifications?.error(getTranslated("SourceTestFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div
      data-testid="resist-panel"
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
        <Translate values={{ Name: name }}>ResistName</Translate>
      </div>
      {trigger.trim() !== "" && (
        <div
          className={css({
            overflowWrap: "anywhere",
            whiteSpace: "pre-line",
          })}
        >
          <b>
            <Translate>What sets it off</Translate>
          </b>
          {": "}
          {trigger}
        </div>
      )}
      <div>
        <Translate
          values={{
            AbilityName: stability.name,
            Difficulty: String(difficulty),
          }}
        >
          ResistHint
        </Translate>
      </div>
      <InputGrid>
        <GridField label="Difficulty modifier">
          <NumberInput
            display={modifierText}
            validation={validation}
            onChange={setTypedModifier}
          />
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
          </GridField>
        )}
        <BondSpendFields
          actor={actor}
          bonds={bonds}
          spends={bondSpends}
          onChange={(id, spend) =>
            setBondSpends((current) => ({ ...current, [id]: spend }))
          }
        />
        <ConditionsWarning modifiers={conditions} use="trauma" />
      </InputGrid>
      <Button
        kind="cta"
        className={css({ width: "auto", margin: "0" })}
        disabled={busy || validation.state === "failed"}
        onClick={onTest}
      >
        <Translate>Test</Translate> <i className="fa fa-dice" />
      </Button>
    </div>
  );
};

/**
 * Resist a disorder when something sets it off (see `module/disorders`), on
 * its row (as an icon) or its sheet. Nothing for someone who can't change it.
 */
export const ResistButton = ({
  disorder,
  compact = false,
}: {
  /** a PC's, which isn't cured */
  disorder: DisorderItem;
  compact?: boolean;
}) => {
  const isEditable = useIsEditable();
  const name = useItemSelector(disorder, (snapshot) => snapshot.name);
  // there may be several
  const label = getTranslated("ResistName", { Name: name });
  const abilityName = useSettings((s) => s.stabilityAbility);
  if (!isEditable) return null;
  return (
    <PsycheTestButton
      icon="fa-shield-halved"
      text={
        <Translate values={{ AbilityName: abilityName }}>
          ResistWithAbilityName
        </Translate>
      }
      label={label}
      compact={compact}
    >
      {(close) => <ResistPanel disorder={disorder} onDone={close} />}
    </PsycheTestButton>
  );
};

ResistButton.displayName = "ResistButton";
