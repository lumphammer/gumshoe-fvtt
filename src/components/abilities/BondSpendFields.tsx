import { FaHeartCrack } from "react-icons/fa6";

import { getTranslated } from "../../functions/getTranslated";
import { getMaxBondSpend } from "../../module/bonds/rules";
import { css } from "../../styled-system/css";
import { GridField } from "../inputs/GridField";
import { SpendButtons } from "../inputs/SpendButtons";
import { EmbeddedItemSheetLink } from "../ItemSheetLink";

/**
 * Points to spend from each Bond on a Stability test (Fall of DELTA GREEN,
 * p. 120): rows of an input grid. Broken ones are shown too, so nobody goes
 * looking for them.
 */
export const BondSpendFields = ({
  actor,
  bonds,
  spends,
  onChange,
}: {
  actor: Actor | null;
  bonds: readonly {
    id: string;
    name: string;
    points: number;
    isBroken: boolean;
  }[];
  /** points by Bond id */
  spends: Readonly<Record<string, number>>;
  onChange: (id: string, spend: number) => void;
}) =>
  bonds.map(({ id, name, points, isBroken }) => (
    <GridField
      key={id}
      label={
        <>
          <EmbeddedItemSheetLink actor={actor} id={id} name={name} />
          {/* no points: the enabled buttons say how many there are */}
          {isBroken && (
            <>
              {" "}
              <FaHeartCrack
                aria-hidden={false}
                role="img"
                title={getTranslated("Broken")}
                className={css({ verticalAlign: "middle" })}
              />
            </>
          )}
        </>
      }
      // a label would pass clicks on the link to the buttons
      noLabel
    >
      <SpendButtons
        value={spends[id] ?? 0}
        onChange={(spend) => onChange(id, spend)}
        max={getMaxBondSpend(points)}
        disabled={isBroken}
      />
    </GridField>
  ));
