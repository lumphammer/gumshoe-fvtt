import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSnapshotSelector } from "../../hooks/useSnapshot";
import { useUserTargets } from "../../hooks/useUserTargets";
import { findHealthAbilityIn } from "../../module/actors/pcDerived";
import { getCrisisTeammateCandidatesIn } from "../../module/bonds/crisis";
import { healPatient } from "../../module/healing/healing";
import type { HealingConfig, HealingKind } from "../../module/healing/rules";
import { getHealingRate, getPatientOptions } from "../../module/healing/rules";
import type { GeneralAbilityItem } from "../../module/items/generalAbility";
import { getWorldActorsStore } from "../../module/snapshots/documentStores";
import { css } from "../../styled-system/css";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { Select } from "../inputs/Select";
import { Translate } from "../Translate";

type HealingPanelProps = {
  /** Only to write through */
  item: GeneralAbilityItem;
  /** the actor it's on */
  actor: Actor.Implementation;
  config: HealingConfig;
  pool: number;
  /** points picked, in the spend above */
  spend: number;
  onDone: () => void;
};

/**
 * Spending an ability's points to restore someone's pool, like First Aid (see
 * `module/healing`): part of the box for testing it. Whoever's targeted is
 * picked to start with.
 */
export const HealingPanel = ({
  item,
  actor,
  config,
  pool,
  spend,
  onDone,
}: HealingPanelProps) => {
  const healer = useActorSnapshot(actor, (snapshot) => ({
    name: snapshot.name,
    isHealth: findHealthAbilityIn(snapshot.items)?.name === config.pool,
  }));
  const targets = useUserTargets();
  const actorId = actor.id ?? "";
  // the rest of the party, or every other PC
  const others = useSnapshotSelector(getWorldActorsStore(), (actors) =>
    getCrisisTeammateCandidatesIn(actors, actorId),
  );
  const [pickedUuid, setPickedUuid] = useState<string | null>(null);
  // waiting for the card to be posted: no second one meanwhile
  const [busy, setBusy] = useState(false);

  const actorUuid = actor.uuid ?? "";
  const options = getPatientOptions({
    healer: { uuid: actorUuid, name: healer.name },
    canHealSelf: config.perPointSelf > 0,
    targets,
    others,
  });
  // whoever was picked may have gone, or been untargeted
  const patient =
    options.find(({ uuid }) => uuid === pickedUuid) ??
    options.find(({ uuid }) =>
      targets.some((target) => target.actorUuid === uuid),
    );
  const rate = getHealingRate(config, patient?.uuid === actorUuid);

  const heal = (kind: HealingKind) => {
    if (patient === undefined) return;
    setBusy(true);
    healPatient(item, { patientUuid: patient.uuid, kind, spend })
      .then((asked) => {
        if (asked) onDone();
      })
      .catch((error: unknown) => {
        systemLogger.error("Failed to heal someone", error);
        ui.notifications?.error(
          getTranslated("HealingFailed", { PatientName: patient.name }),
        );
      })
      .finally(() => setBusy(false));
  };

  return (
    <>
      <GridField label="Patient">
        <Select
          value={patient?.uuid ?? ""}
          onChange={(e) => setPickedUuid(e.currentTarget.value)}
          className={css({ width: "100%" })}
        >
          <option value="" disabled>
            {getTranslated("Choose someone")}
          </option>
          {options.map(({ uuid, name }) => (
            <option key={uuid} value={uuid}>
              {name}
            </option>
          ))}
        </Select>
      </GridField>
      <GridFieldStacked>
        <div className={css({ display: "flex", flexDirection: "row" })}>
          {config.steadyCost > 0 && (
            <Button
              className={css({ flex: "[1]" })}
              disabled={
                busy || patient === undefined || pool < config.steadyCost
              }
              onClick={() => heal("steady")}
            >
              <Translate values={{ N: String(config.steadyCost) }}>
                {healer.isHealth ? "StabiliseForN" : "RestoreLucidityForN"}
              </Translate>
            </Button>
          )}
          <Button
            className={css({ flex: "[1]" })}
            disabled={busy || patient === undefined || spend === 0 || rate <= 0}
            onClick={() => heal("heal")}
          >
            <Translate
              values={{ N: String(spend * rate), PoolName: config.pool }}
            >
              RestoreNPoolName
            </Translate>
          </Button>
        </div>
      </GridFieldStacked>
    </>
  );
};

HealingPanel.displayName = "HealingPanel";
