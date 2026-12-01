import React, { useCallback } from "react";

import type { AbilityItem } from "../../module/items/exports";
import type { MWDifficulty } from "../../types";
import { Translate } from "../Translate";
import { useAbilityCardHeader } from "./useAbilityCardHeader";
import { DiceTerms } from "./DiceTerms";
import { MwButton } from "./MwButton";
import { MwCostSlug } from "./MwCostSlug";
import { DamagingFailureNotice } from "./TestResolution";
import type { MWResult } from "./types";
import { css, cx } from "../../styled-system/css";
import { clickable } from "../clickable";

interface AbilityTestMwCardProps {
  msg: ChatMessage;
  ability: AbilityItem | undefined;
  difficulty: MWDifficulty;
  boonLevy: number;
  reRoll: number | undefined;
  pool: number;
  name: string | null;
  /**
   * a zero-rated ability whose rules make a 1 on the die a damaging failure,
   * whatever the total
   */
  oneIsDamagingFailure?: boolean;
}

const results: { [value: number]: MWResult } = {
  1: {
    text: "Dismal Failure",
    color: "#fe083f",
  },
  2: {
    text: "Quotidian Failure",
    color: "#fd5a00",
  },
  3: {
    text: "Exasperating Failure",
    color: "#eb8b00",
  },
  4: {
    text: "Hair’s-Breadth Success",
    color: "#c9b500",
  },
  5: {
    text: "Prosaic Success",
    color: "#94d900",
  },
  6: {
    text: "Illustrious Success",
    color: "#0cf850",
  },
};

export const AbilityTestMwCard = React.memo(
  ({
    msg,
    ability,
    difficulty,
    boonLevy,
    reRoll,
    pool,
    name,
    oneIsDamagingFailure = false,
  }: AbilityTestMwCardProps) => {
    const { header, openSheet: onClickAbilityName } =
      useAbilityCardHeader(ability);
    // plain text if it's gone (Foundry gives every <a> a pointer)
    const AbilityName = onClickAbilityName ? "a" : "span";

    const cappedResult = Math.max(Math.min(msg.rolls?.[0]?.total ?? 1, 6), 1);
    const damagingFailure =
      oneIsDamagingFailure && msg.rolls?.[0]?.dice[0]?.total === 1;
    const effectiveResult = damagingFailure
      ? 1
      : difficulty === "easy" && cappedResult === 3
        ? 4
        : cappedResult;
    const deets = results[effectiveResult];

    const onClickReRoll = useCallback(() => {
      void ability?.system.mwTestAbility(difficulty, boonLevy, effectiveResult);
    }, [ability, boonLevy, difficulty, effectiveResult]);

    const boonLevyFactor =
      boonLevy < 0 ? (
        <MwCostSlug>
          <Translate>Levy</Translate>: {boonLevy}
        </MwCostSlug>
      ) : boonLevy > 0 ? (
        <MwCostSlug>
          <Translate>Boon</Translate>: +{boonLevy}
        </MwCostSlug>
      ) : null;

    const reRollFactor = reRoll && (
      <MwCostSlug>
        <Translate>Re-roll</Translate>: {reRoll === 1 ? "-4" : "-1"}
      </MwCostSlug>
    );

    return (
      <div
        className={cx(
          "dice-roll",
          css({
            position: "relative",
            display: "grid",
            gridTemplateColumns: "1fr",
            gridTemplateRows: "max-content minmax(0, max-content) max-content",
            gridTemplateAreas: '"headline" ' + '"pool" ' + '"body" ',
            alignItems: "center",
          }),
        )}
      >
        {/* HEADLINE */}
        <div
          className={css({
            gridArea: "headline",
          })}
        >
          <b>
            <AbilityName {...clickable(onClickAbilityName)}>
              {name ?? header?.name ?? "Missing"}
            </AbilityName>
          </b>{" "}
          <DiceTerms terms={msg.rolls?.[0]?.terms} />
          {difficulty === "easy" && (
            <span>
              (<Translate>Easy</Translate>)
            </span>
          )}
          {difficulty === -1 && (
            <span>
              (<Translate>Hard</Translate>)
            </span>
          )}
          {difficulty !== "easy" && difficulty < -1 && (
            <span>
              (<Translate>Very Hard</Translate>)
            </span>
          )}
        </div>
        {/* POOL */}
        <div
          className={css({
            gridArea: "pool",
          })}
        >
          <Translate>Pool</Translate>: {pool}
          {boonLevyFactor}
          {reRollFactor}
        </div>
        {/* RESULT */}
        <MwButton onClick={onClickReRoll} deets={deets} />
        {damagingFailure && <DamagingFailureNotice />}
      </div>
    );
  },
);

AbilityTestMwCard.displayName = "AbilityTestMwCard";
