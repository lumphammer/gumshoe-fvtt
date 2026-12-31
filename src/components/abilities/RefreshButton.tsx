import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useIsEditable } from "../../hooks/useIsEditable";
import type { AbilityItem } from "../../module/items/exports";
import {
  refreshFully,
  regainDie,
  regainPoints,
} from "../../module/refreshes/refreshes";
import { css, cx } from "../../styled-system/css";
import { button } from "../../styled-system/recipes";
import { RollPopover } from "../characters/RollPopover";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { SpendButtons } from "../inputs/SpendButtons";
import { TextInput } from "../inputs/TextInput";
import { Translate } from "../Translate";

type RefreshProps = {
  /** Only to write through */
  item: AbilityItem;
  pool: number;
  /** what a full refresh would make the pool */
  refreshed: number;
  /** how many it's short of the most it can have back */
  missing: number;
};

/** "or", in a line that fades out at both ends, like an `hr` */
const OrDivider = () => (
  <div
    className={css({
      display: "flex",
      alignItems: "center",
      gap: "0.5em",
      "&::before, &::after": {
        content: '""',
        flex: "1",
        height: "1px",
        background: "[linear-gradient(to right, transparent, {colors.line})]",
      },
      "&::after": { transform: "scaleX(-1)" },
    })}
  >
    <Translate>or</Translate>
  </div>
);

const RefreshPanel = ({
  item,
  pool,
  refreshed,
  missing,
  onDone,
}: RefreshProps & {
  /** once it's refreshed, to close the popover */
  onDone: () => void;
}) => {
  const [picked, setPicked] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  // it may have gone up since they were picked
  const points = Math.min(picked, Math.max(0, missing));

  const run = (refresh: () => Promise<void>) => {
    setBusy(true);
    refresh()
      .then(onDone)
      .catch((error: unknown) => {
        systemLogger.error("Failed to refresh an ability", error);
        ui.notifications?.error(getTranslated("RefreshFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div
      data-testid="refresh-panel"
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "0.5em",
      })}
    >
      <InputGrid>
        <GridField label="Reason">
          <TextInput
            value={reason}
            onChange={setReason}
            placeholder={getTranslated("Optional")}
          />
        </GridField>
      </InputGrid>
      {missing > 0 && (
        <>
          <div role="group" aria-label={getTranslated("Points")}>
            <SpendButtons
              value={points}
              onChange={setPicked}
              lowest={1}
              max={missing}
              overflowToMax
            />
          </div>
          <Button
            className={css({ width: "auto", margin: "0" })}
            disabled={busy || points === 0}
            onClick={() => run(() => regainPoints(item, points, reason))}
          >
            <Translate values={{ Points: String(points) }}>
              RegainNPoints
            </Translate>
          </Button>
          <OrDivider />
        </>
      )}
      <div className={css({ display: "flex", gap: "0.3em" })}>
        {missing > 0 && (
          <Button
            className={css({ flex: "1", margin: "0" })}
            title={getTranslated("RegainDieTooltip")}
            disabled={busy}
            onClick={() => run(() => regainDie(item, reason))}
          >
            <i className="fa fa-dice" /> <Translate>Roll a die</Translate>
          </Button>
        )}
        <Button
          className={css({ flex: "1", margin: "0" })}
          disabled={busy || refreshed === pool}
          onClick={() => run(() => refreshFully(item, reason))}
        >
          <Translate>Full Refresh</Translate> ({pool} → {refreshed})
        </Button>
      </div>
    </div>
  );
};

/**
 * Refresh an ability: all of it, or a few points, or as many as a die says,
 * e.g. for following a Drive or a boost of confidence (Trail of Cthulhu 2e, PG
 * p. 116). They all have a card in chat to say so (see `module/refreshes`). Nothing for someone who can't change it.
 */
export const RefreshButton = (props: RefreshProps) => {
  const isEditable = useIsEditable();
  if (!isEditable) return null;
  return (
    <RollPopover
      trigger={<Translate>Refresh…</Translate>}
      triggerProps={{
        className: cx(
          button({ kind: "default" }),
          css({ width: "auto", flex: "1", whiteSpace: "nowrap" }),
        ),
        // full: there's nothing to refresh
        disabled: props.refreshed === props.pool && props.missing <= 0,
      }}
      label={getTranslated("Refresh")}
    >
      {(close) => <RefreshPanel {...props} onDone={close} />}
    </RollPopover>
  );
};

RefreshButton.displayName = "RefreshButton";
