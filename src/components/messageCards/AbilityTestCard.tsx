import React from "react";

import type { Draw } from "../../module/abilityTests/draws";
import { summariseDraws } from "../../module/abilityTests/draws";
import {
  formatAbilityDraw,
  formatPoolSpend,
  formatAssists,
  formatSpend,
} from "../../module/abilityTests/formatDraws";
import type { Assist } from "../../module/groupTests/rules";
import type { InvestigatorItem } from "../../module/items/InvestigatorItem";
import type { AbilityTestStatus } from "../../module/abilityTests/AbilityTestMessageModel";
import type { DifficultyModifier } from "../../module/abilityTests/outcome";
import { Translate } from "../Translate";
import { useAbilityCardHeader } from "./useAbilityCardHeader";
import { DiceTerms } from "./DiceTerms";
import { MasterySpend } from "./MasterySpend";
import {
  DifficultyReminder,
  TestRequest,
  TestResolution,
} from "./TestResolution";
import type { AbilityCardMode } from "./types";
import { css, cx } from "../../styled-system/css";
import { clickable } from "../clickable";

interface AbilityTestCardProps {
  msg: ChatMessage;
  ability: InvestigatorItem | undefined;
  mode: AbilityCardMode;
  name: string | null;
  imageUrl: string | null;
  /** points taken from other items: Bonds, and a powering ability */
  draws?: readonly Draw[];
  /** who added to the roll, in a test made together */
  assists?: readonly Assist[];
  /** what changed the Difficulty when tested (e.g. Shaken) */
  difficultyModifiers?: readonly DifficultyModifier[];
  /** cards from before tests had a Difficulty are always rolled */
  status?: AbilityTestStatus;
  /** points spent from the ability's pool, shown on a request */
  spend?: number;
  /** what each of them adds to the roll */
  rollPerPoint?: number;
  /** points spent from it on an extra die */
  extraDieSpend?: number;
  /** null on cards from before tests had a Difficulty: then the modifiers
   * are reminders */
  difficulty?: { base: number | null; hidden: boolean } | null;
  /** the GM: sets and changes the Difficulty */
  isGM?: boolean;
  /** whoever asked for the test: can withdraw it while it's waiting */
  isRequester?: boolean;
  /**
   * a zero-rated ability whose rules make a 1 an automatic, damaging failure
   */
  oneIsDamagingFailure?: boolean;
  /** how many foes they were running away from, or 0 */
  fleeingFrom?: number;
}

const noModifiers: readonly DifficultyModifier[] = [];
const noDraws: readonly Draw[] = [];
const noAssists: readonly Assist[] = [];

export const AbilityTestCard = React.memo(
  ({
    msg,
    ability,
    mode,
    name,
    imageUrl,
    draws = noDraws,
    assists = noAssists,
    difficultyModifiers = noModifiers,
    status = "rolled",
    spend = 0,
    rollPerPoint = 1,
    extraDieSpend = 0,
    difficulty = null,
    isGM = false,
    isRequester = false,
    oneIsDamagingFailure = false,
    fleeingFrom = 0,
  }: AbilityTestCardProps) => {
    const { header, openSheet: onClickAbilityName } =
      useAbilityCardHeader(ability);
    // plain text if it's gone (Foundry gives every <a> a pointer)
    const AbilityName = onClickAbilityName ? "a" : "span";
    const { bonds, abilities, pools } = summariseDraws(draws);
    const poolLines = pools.map((pool, i) => (
      <div key={i} data-testid="pool-draw">
        {formatPoolSpend(pool, rollPerPoint)}
      </div>
    ));

    return (
      <div
        className={cx(
          "dice-roll",
          css({
            position: "relative",
            display: "grid",
            gridTemplateColumns: "max-content 1fr",
            gridTemplateRows:
              "max-content minmax(0, max-content) max-content max-content",
            gridTemplateAreas:
              '"image headline" ' +
              '"image terms" ' +
              '"image body" ' +
              '"image resolution" ',
            alignItems: "center",
          }),
        )}
      >
        {/* IMAGE */}
        <div
          className={css({
            height: "4em",
            width: "4em",
            gridArea: "image",
            backgroundSize: "cover",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "center",
            transform: "scale(0.9) rotate(-5deg)",
            boxShadow: "[0 0 0.5em black]",
            marginRight: "1em",
            alignSelf: "start",
          })}
          style={{ backgroundImage: `url(${header?.img ?? imageUrl})` }}
        />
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
          </b>
        </div>
        {/* TERMS */}
        <div
          className={css({
            gridArea: "terms",
          })}
        >
          {mode === "spend" && (
            <>
              <Translate>PointSpend</Translate>
              {poolLines}
            </>
          )}
          {mode === "test" && (
            <>
              <Translate>AbilityTest</Translate>
              {": "}
              {status === "rolled" && (
                <>
                  <DiceTerms terms={msg.rolls?.[0]?.terms} />
                  {" ="}
                </>
              )}
              {/* once it's rolled, the terms say it, unless each point added
                  more than 1 */}
              {status !== "rolled" ? (
                <span data-testid="test-spend">
                  <Translate>Spent</Translate>{" "}
                  {formatSpend(spend, rollPerPoint)}
                </span>
              ) : (
                spend > 0 &&
                rollPerPoint !== 1 && (
                  <div data-testid="test-spend">
                    <Translate>Spent</Translate>{" "}
                    {formatSpend(spend, rollPerPoint)}
                  </div>
                )
              )}
              <MasterySpend spend={extraDieSpend} />
              {abilities.map((ability, i) => (
                <div key={i} data-testid="powering-draw">
                  {formatAbilityDraw(ability)}
                </div>
              ))}
              {poolLines}
              {bonds.length > 0 && (
                <div data-testid="bond-spends">
                  <Translate>Bonds</Translate>
                  {": "}
                  {bonds
                    .map(({ name, spend }) => `${name} ${spend}`)
                    .join(", ")}
                </div>
              )}
              {fleeingFrom > 0 && (
                <div data-testid="fleeing-from">
                  <Translate>RunningAway</Translate>{" "}
                  <Translate values={{ N: String(fleeingFrom) }}>
                    {fleeingFrom === 1 ? "FromOneFoe" : "FromNFoes"}
                  </Translate>
                </div>
              )}
              {assists.length > 0 && (
                <div data-testid="test-assists">{formatAssists(assists)}</div>
              )}
              {(difficulty === null ||
                status === "requested" ||
                status === "rolling") &&
                difficultyModifiers.map((modifier, i) => (
                  <DifficultyReminder key={i} modifier={modifier} />
                ))}
            </>
          )}
        </div>
        {/* RESULT */}
        {status === "rolled" && (
          <a
            className={cx(
              "dice-total",
              css({
                gridArea: "body",
                "&&": {
                  marginTop: "0.5em",
                },
              }),
            )}
          >
            {msg.rolls?.[0]?.total}
          </a>
        )}
        {status === "cancelled" && (
          <div
            data-testid="test-cancelled"
            className={css({ gridArea: "body", marginTop: "0.5em" })}
          >
            <Translate>Test cancelled</Translate>
          </div>
        )}
        {mode === "test" && (
          <div className={css({ gridArea: "resolution" })}>
            {(status === "requested" || status === "rolling") && (
              <TestRequest
                msg={msg}
                isGM={isGM}
                isRequester={isRequester}
                rolling={status === "rolling"}
              />
            )}
            {status === "rolled" && difficulty !== null && (
              <TestResolution
                msg={msg}
                difficulty={difficulty}
                modifiers={difficultyModifiers}
                isGM={isGM}
                oneIsDamagingFailure={oneIsDamagingFailure}
                isFleeing={fleeingFrom > 0}
              />
            )}
          </div>
        )}
      </div>
    );
  },
);

AbilityTestCard.displayName = "AbilityTestCard";
