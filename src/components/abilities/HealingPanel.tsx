import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import {
  useActorAndSettings,
  useActorSnapshot,
} from "../../hooks/useActorSnapshot";
import { useActorByUuid } from "../../hooks/useActorByUuid";
import { useSnapshotSelector } from "../../hooks/useSnapshot";
import { useUserTargets } from "../../hooks/useUserTargets";
import { findHealthAbilityIn } from "../../module/actors/pcDerived";
import { getCrisisTeammateCandidatesIn } from "../../module/bonds/crisis";
import {
  describeHealingProblem,
  healPatient,
} from "../../module/healing/healing";
import { getPatientIn } from "../../module/healing/patient";
import type { HealingConfig, HealingKind } from "../../module/healing/rules";
import {
  getHealingOffer,
  getHealingRate,
  getPatientOptions,
} from "../../module/healing/rules";
import type { GeneralAbilityItem } from "../../module/items/generalAbility";
import { getWorldActorsStore } from "../../module/snapshots/documentStores";
import { canUser } from "../../module/permissions";
import { css } from "../../styled-system/css";
import { Callout } from "../Callout";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { Select } from "../inputs/Select";
import { OrDivider } from "../OrDivider";
import { Translate } from "../Translate";

type HealingPanelProps = {
  /** Only to write through */
  item: GeneralAbilityItem;
  /** the actor it's on */
  actor: Actor.Implementation;
  abilityName: string;
  config: HealingConfig;
  pool: number;
  /** points picked, in the spend above */
  spend: number;
  onDone: () => void;
};

/**
 * Spending an ability's points to restore someone's pool, like First Aid (see
 * `module/healing`): part of the box for testing it. Whoever's targeted is
 * picked to start with. The buttons go by what the patient needs.
 */
export const HealingPanel = ({
  item,
  actor,
  abilityName,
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
  const isSelf = patient?.uuid === actorUuid;
  const rate = getHealingRate(config, isSelf);
  const patientActor = useActorByUuid(patient?.uuid ?? null);
  // null until someone's picked
  const offer = useActorAndSettings(patientActor, (snapshot, s) =>
    snapshot === null
      ? null
      : getHealingOffer({
          config,
          spend,
          isSelf,
          patient: getPatientIn(snapshot, config.pool, s.npcsDieBelowZero),
          // the card hides it from the same people
          canSeePool: canUser(patientActor, "OBSERVER"),
        }),
  );
  // someone has to be picked to know whether they need stabilising
  const kinds =
    offer?.kinds ??
    (config.steadyCost > 0 && !healer.isHealth ? ["steady", "heal"] : ["heal"]);
  const names = { PatientName: patient?.name ?? "", PoolName: config.pool };

  const heal = (kind: HealingKind) => {
    if (patient === undefined) return;
    setBusy(true);
    healPatient(item, { patientUuid: patient.uuid, kind, spend })
      .then((asked) => {
        if (asked) onDone();
      })
      .catch((error: unknown) => {
        systemLogger.error("Failed to heal someone", error);
        ui.notifications?.error(getTranslated("HealingFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <>
      <GridFieldStacked>
        <OrDivider />
      </GridFieldStacked>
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
        <div className={css({ display: "flex", gap: "0.3em" })}>
          {kinds.includes("steady") && (
            <Button
              className={css({ flex: "[1]", margin: "0" })}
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
          {kinds.includes("heal") && (
            <Button
              className={css({ flex: "[1]", margin: "0" })}
              disabled={
                busy ||
                offer === null ||
                offer.problem !== null ||
                spend === 0 ||
                rate <= 0
              }
              onClick={() => heal("heal")}
            >
              <Translate
                values={{ N: String(spend * rate), PoolName: config.pool }}
              >
                RestoreNPoolName
              </Translate>
            </Button>
          )}
        </div>
      </GridFieldStacked>
      {offer !== null && (offer.problem !== null || offer.excess !== null) && (
        <GridFieldStacked>
          <div data-testid="healing-advice">
            <Callout tone="warning">
              {offer.problem !== null ? (
                describeHealingProblem(offer.problem, {
                  ...names,
                  AbilityName: abilityName,
                })
              ) : offer.excess !== null ? (
                <Translate
                  values={{
                    ...names,
                    N: String(offer.excess.missing),
                    Spend: String(offer.excess.spend),
                  }}
                >
                  {offer.excess.spend < spend
                    ? "HealingExcessSpend"
                    : "HealingExcess"}
                </Translate>
              ) : null}
            </Callout>
          </div>
        </GridFieldStacked>
      )}
    </>
  );
};

HealingPanel.displayName = "HealingPanel";
