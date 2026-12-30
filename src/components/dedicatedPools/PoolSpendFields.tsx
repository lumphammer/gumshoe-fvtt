import { useState } from "react";

import { systemLogger } from "../../functions/utilities";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { DedicatedPoolItem } from "../../module/items/dedicatedPool";
import { css } from "../../styled-system/css";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { SpendButtons } from "../inputs/SpendButtons";
import { Translate } from "../Translate";

/** Spending a pool's points on their own, not with an ability */
export const PoolSpendFields = ({
  item,
  pool,
  onDone,
}: {
  /** only to write through */
  item: DedicatedPoolItem;
  pool: number;
  /** once it's spent (not if that's cancelled) */
  onDone?: () => void;
}) => {
  const methods = useSystemMethods(item);
  const [picked, setPicked] = useState(0);
  const [spending, setSpending] = useState(false);
  // it may have dropped since it was picked
  const spend = Math.min(picked, pool);

  const handleClick = () => {
    setSpending(true);
    methods
      .spend(spend)
      .then((spent) => {
        if (!spent) return;
        setPicked(0);
        onDone?.();
      })
      .catch((error: unknown) => {
        systemLogger.error("Failed to spend from a dedicated pool", error);
      })
      .finally(() => setSpending(false));
  };

  return (
    <>
      <GridField label="Spend">
        <SpendButtons
          value={spend}
          onChange={setPicked}
          max={pool}
          overflowToMax
        />
      </GridField>
      <GridFieldStacked>
        <Button
          className={css({ width: "100%", margin: "0" })}
          disabled={spend === 0 || spending}
          onClick={handleClick}
        >
          <Translate>Spend</Translate>
        </Button>
      </GridFieldStacked>
    </>
  );
};

PoolSpendFields.displayName = "PoolSpendFields";
