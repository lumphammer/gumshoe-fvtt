import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import { systemLogger } from "../../functions/utilities";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import type { PCActor } from "../../module/actors/pc";
import { getStabilityViewIn } from "../../module/actors/pcDerived";
import type { DriveChoice, DriverKind } from "../../module/drives/rules";
import {
  driveChoices,
  driverKinds,
  getPoolAfterDrive,
} from "../../module/drives/rules";
import { followDrive } from "../../module/refreshes/refreshes";
import { css, cx } from "../../styled-system/css";
import { button } from "../../styled-system/recipes";
import { Button } from "../inputs/Button";
import { Translate } from "../Translate";
import { RollPopover } from "./RollPopover";

const kindLabels = { hard: "Hard driver", soft: "Soft driver" } as const;
const choiceLabels = { resist: "Resist", obey: "Obey" } as const;

type DrivePanelProps = {
  actor: PCActor;
  driveName: string;
  /** once it's been followed, e.g. to close a popover */
  onDone?: () => void;
};

/**
 * Resisting or obeying a Drive, hard or soft, as the GM says (Trail of
 * Cthulhu 2e, PG p. 109), with what each does to Stability
 */
export const DrivePanel = ({ actor, driveName, onDone }: DrivePanelProps) => {
  const stability = useActorAndSettings(actor, (snapshot, settings) =>
    snapshot === null ? null : getStabilityViewIn(snapshot.items, settings),
  );
  const [busy, setBusy] = useState(false);

  if (stability === null) {
    return (
      <div data-testid="drive-no-stability">
        <Translate>DriveNeedsStability</Translate>
      </div>
    );
  }

  const onClick = (kind: DriverKind, choice: DriveChoice) => {
    setBusy(true);
    followDrive(actor, { driveName, kind, choice })
      .then(() => onDone?.())
      .catch((error: unknown) => {
        systemLogger.error("Failed to follow a Drive", error);
        ui.notifications?.error(getTranslated("RefreshFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div
      className={css({
        display: "grid",
        gridTemplateColumns: "auto 1fr 1fr",
        gap: "0.3em",
        alignItems: "center",
      })}
    >
      <div className={css({ gridColumn: "1 / -1" })}>
        {stability.name}: {stability.pool}/{stability.rating}
      </div>
      {driverKinds.map((kind) => (
        <div key={kind} className={css({ display: "contents" })}>
          <Translate>{kindLabels[kind]}</Translate>
          {driveChoices.map((choice) => {
            // what it'll really do: obeying stops at the rating
            const change =
              getPoolAfterDrive(
                kind,
                choice,
                stability.pool,
                stability.rating,
              ) - stability.pool;
            const text = `${getTranslated(choiceLabels[choice])} ${signed(change)}`;
            return (
              <Button
                key={choice}
                data-testid={`drive-${choice}-${kind}`}
                // which driver it's for, which the row says to the eye
                aria-label={`${getTranslated(kindLabels[kind])}: ${text}`}
                // obeying with a full pool gives nothing, but is still
                // worth recording
                disabled={busy}
                onClick={() => onClick(kind, choice)}
              >
                {text}
              </Button>
            );
          })}
        </div>
      ))}
    </div>
  );
};

type DriveButtonProps = {
  actor: PCActor;
  /** the Drive, as the card names it */
  driveName: string;
};

/**
 * Beside a Drive on a PC's sheet: resist it or obey it (see
 * `module/drives`). Nothing for someone who can't change the PC.
 */
export const DriveButton = ({ actor, driveName }: DriveButtonProps) => {
  const isEditable = useIsEditable();
  if (!isEditable) return null;
  const label = getTranslated("ResistOrObeyDriveName", {
    DriveName: driveName,
  });
  return (
    <RollPopover
      trigger={<i className="fas fa-scale-unbalanced" aria-hidden />}
      triggerProps={{
        className: cx(button({ kind: "toolbar" }), "inv-default-button-fit"),
        title: label,
        "aria-label": label,
      }}
      label={label}
    >
      {(close) => (
        <DrivePanel actor={actor} driveName={driveName} onDone={close} />
      )}
    </RollPopover>
  );
};

DriveButton.displayName = "DriveButton";
