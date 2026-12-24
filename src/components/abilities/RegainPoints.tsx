import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import type { AbilityItem } from "../../module/items/exports";
import { regainDie, regainPoints } from "../../module/refreshes/refreshes";
import { css } from "../../styled-system/css";
import { Button } from "../inputs/Button";
import { SpendButtons } from "../inputs/SpendButtons";
import { TextInput } from "../inputs/TextInput";
import { Translate } from "../Translate";

type RegainPointsProps = {
  /** Only to write through */
  item: AbilityItem;
  /** how many it's short of its rating */
  missing: number;
  onDone: () => void;
};

/**
 * Get a few points back, or as many as a die says, e.g. for following a Drive
 * or a boost of confidence (Trail of Cthulhu 2e, PG p. 116), with a card in chat to
 * say so (see `module/refreshes`)
 */
export const RegainPoints = ({ item, missing, onDone }: RegainPointsProps) => {
  const [picked, setPicked] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const points = Math.min(picked, Math.max(0, missing));

  const regain = (regained: Promise<void>) => {
    setBusy(true);
    regained
      .then(onDone)
      .catch((error: unknown) => {
        systemLogger.error("Failed to regain points", error);
        ui.notifications?.error(getTranslated("RefreshFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div data-testid="regain-points">
      <SpendButtons
        value={points}
        onChange={setPicked}
        max={missing}
        overflowToMax
      />
      <div
        className={css({
          display: "flex",
          flexWrap: "wrap",
          gap: "0.3em",
          marginTop: "0.2em",
        })}
      >
        <TextInput
          value={reason}
          onChange={setReason}
          placeholder={getTranslated("What for? (optional)")}
          ariaLabel={getTranslated("What for? (optional)")}
          className={css({ flex: "[1 1 10em]" })}
        />
        <Button
          className={css({ flex: "[0]", whiteSpace: "nowrap" })}
          disabled={busy || points === 0}
          onClick={() => regain(regainPoints(item, points, reason))}
        >
          <Translate>Regain</Translate>
        </Button>
        <Button
          className={css({ flex: "[0]", whiteSpace: "nowrap" })}
          title={getTranslated("RegainDieTooltip")}
          disabled={busy || missing <= 0}
          onClick={() => regain(regainDie(item, reason))}
        >
          <i className="fa fa-dice" /> <Translate>Roll a die</Translate>
        </Button>
      </div>
    </div>
  );
};

RegainPoints.displayName = "RegainPoints";
