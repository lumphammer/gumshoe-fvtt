import type { ReactNode } from "react";
import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { AbilityNegateOrWallopMwCard } from "../components/messageCards/AbilityNegateOrWallopMwCard";
import { AbilityTestCard } from "../components/messageCards/AbilityTestCard";
import { AbilityTestMwCard } from "../components/messageCards/AbilityTestMwCard";
import { AttackCard } from "../components/messageCards/AttackCard";
import { BrokenCard } from "../components/messageCards/BrokenCard";
import { PushCard } from "../components/messageCards/PushCard";
import {
  ConsciousnessCallCard,
  ConsciousnessTestCard,
} from "../components/messageCards/ConsciousnessCards";
import { CrisisCallCard } from "../components/messageCards/CrisisCallCard";
import { EstablishBondCard } from "../components/messageCards/EstablishBondCard";
import { ChallengeCard } from "../components/messageCards/ChallengeCard";
import { ContestCard } from "../components/messageCards/ContestCard";
import { GroupTestCard } from "../components/messageCards/GroupTestCard";
import { HealingCard } from "../components/messageCards/HealingCard";
import { PillarLossCard } from "../components/messageCards/PillarLossCard";
import { RevelationCard } from "../components/messageCards/RevelationCard";
import { RefreshCard } from "../components/messageCards/RefreshCard";
import { NetworkContactCard } from "../components/messageCards/NetworkContactCard";
import { RebuildBondCard } from "../components/messageCards/RebuildBondCard";
import { ResistTestCard } from "../components/messageCards/ResistTestCard";
import { SourceTestCard } from "../components/messageCards/SourceTestCard";
import { TeamCrisisCard } from "../components/messageCards/TeamCrisisCard";
import { TraumaTestCard } from "../components/messageCards/TraumaTestCard";
import { isAbilityCardMode } from "../components/messageCards/types";
import { liveCardClass } from "../components/native/liveCardClass";
import * as constants from "../constants";
import { assertGame } from "../functions/isGame";
import { systemLogger } from "../functions/utilities";
import type { Draw, DrawKind } from "../module/abilityTests/draws";
import { parseBondSpends } from "../module/bonds/bondSpends";
import { parseStabilityState } from "../module/stability/states";
import { parseTraumaTestRecord } from "../module/stability/trauma";
import { parseCrisisCall, parseCrisisRecord } from "../module/bonds/crisis";
import { parseEstablishRecord } from "../module/bonds/establish";
import { parseRebuildRecord } from "../module/bonds/rebuild";
import { parseResistTestRecord } from "../module/disorders/rules";
import { parseSourceTestRecord } from "../module/sources/rules";
import {
  parseConsciousnessCall,
  parseConsciousnessTestRecord,
} from "../module/consciousness/rules";
import { InvestigatorActor } from "../module/actors/InvestigatorActor";
import { isPCActor } from "../module/actors/pc";
import { parseContactRecord } from "../module/contacts/rules";
import { isAbilityItem } from "../module/items/exports";
import type { MWDifficulty } from "../types";
import { createCardRootTracker } from "./createCardRootTracker";
import { isAttackMessage } from "../module/attacks/attackTargets";
import { isAbilityTestMessage } from "../module/abilityTests/AbilityTestMessageModel";
import {
  fromStoredDifficultyModifiers,
  getGeneralTestDifficultyModifiers,
} from "../module/abilityTests/outcome";
import { isChallengeMessage } from "../module/challenges/ChallengeMessageModel";
import { isOvercome } from "../module/challenges/rules";
import { isContestMessage } from "../module/contests/ContestMessageModel";
import { toContestState } from "../module/contests/contests";
import { getWinner } from "../module/contests/rules";
import { isGroupTestMessage } from "../module/groupTests/GroupTestMessageModel";
import { canUndoHealing } from "../module/healing/healing";
import { isHealingMessage } from "../module/healing/HealingMessageModel";
import {
  getRefreshedActor,
  isRefreshMessage,
} from "../module/refreshes/RefreshMessageModel";
import {
  getPillarLossActor,
  isPillarLossMessage,
} from "../module/pillars/PillarLossMessageModel";
import {
  getRevelationActor,
  isRevelationMessage,
} from "../module/revelations/RevelationMessageModel";
import { InvestigatorItem } from "../module/items/InvestigatorItem";
import { markKeyboardFocus } from "@lumphammer/shared-fvtt-bits/src/ReactApplicationV2Mixin";
import { rememberCardFocus } from "./keepCardFocus";

// a timeout is late enough for Foundry to have swapped a re-rendered message's
// old element for its new one
const cardRoots = createCardRootTracker((callback) => setTimeout(callback, 0));

/**
 * Render a card synchronously. This hook runs before Foundry puts the message
 * into the chat log, so if the card is already at full height by then, Foundry
 * measures and scrolls correctly. With React's usual deferred rendering, the
 * card grows after Foundry has scrolled to the bottom, leaving it partly out
 * of view - and every update re-renders the message from empty.
 */
function renderCardNow(el: HTMLElement, content: ReactNode) {
  // the chat log isn't a form, so Foundry would take Tab and Space even from
  // a card's buttons
  el.addEventListener("focusin", markKeyboardFocus);
  const root = createRoot(el);
  flushSync(() => {
    root.render(content);
  });
  cardRoots.track(el, root);
}

/** The points a card says came from Bonds, or from dedicated pools */
const parseDraws = (
  el: HTMLElement,
  kind: DrawKind,
  attribute: string,
): Draw[] =>
  parseBondSpends(el.getAttribute(attribute)).map(({ name, spend }) => ({
    kind,
    id: "",
    name,
    spend,
    addsToRoll: true,
  }));

/** Whether a card's for something that's still going on, so should stand out */
function isLive(message: ChatMessage): boolean {
  if (isGroupTestMessage(message)) {
    const { status } = message.system;
    return status === "gathering" || status === "testing";
  }
  if (isChallengeMessage(message)) {
    return message.system.status === "open" && !isOvercome(message.system);
  }
  return (
    isContestMessage(message) &&
    message.system.status === "open" &&
    getWinner(toContestState(message.system)) === null
  );
}

/**
 * Which of the tests on a card (of a challenge, or a contest) this user can't
 * see the result of: private and blind rolls, including deleted ones. For a
 * contest, which always shows who succeeded, it's the margin that's secret,
 * so tests with a hidden Difficulty count too.
 */
function getSecretTestIds(
  tests: readonly { testId: string; isSecret: boolean }[],
  { withHiddenDifficulty = false } = {},
): string[] {
  assertGame(game);
  const { user, messages } = game;
  if (user.isGM) return [];
  return tests.flatMap(({ testId, isSecret }) => {
    if (!isSecret) return [];
    const test = messages.get(testId);
    return test?.isContentVisible &&
      !(
        withHiddenDifficulty &&
        isAbilityTestMessage(test) &&
        test.system.difficulty.hidden
      )
      ? []
      : [testId];
  });
}

export const installAbilityCardChatWrangler = () => {
  // deleting a message doesn't render anything new, so check then too. (If
  // Foundry is still animating it out, it gets caught by the next check.)
  Hooks.on("deleteChatMessage", () => cardRoots.scheduleSweep());

  Hooks.on(
    "renderChatMessageHTML",
    (chatMessage: ChatMessage, html: HTMLElement, options: any) => {
      assertGame(game);
      const el: HTMLElement | null = html.querySelector(
        `.${constants.abilityChatMessageClassName}`,
      );
      if (el === null) {
        return;
      }

      // a card re-rendered from the keyboard (its cover, a removed target)
      // keeps focus on the same control
      const restoreFocus = rememberCardFocus(
        chatMessage.id,
        `.${constants.abilityChatMessageClassName}`,
      );
      if (restoreFocus) {
        // once Foundry has swapped the new element in
        setTimeout(() => restoreFocus(el), 0);
      }

      if (isLive(chatMessage)) html.classList.add(...liveCardClass.split(" "));

      // attack messages carry their data in `system`, so we don't need to
      // dig anything out of the markup
      if (isAttackMessage(chatMessage)) {
        const { weaponUuid, weaponName, weaponImg, rangeName } =
          chatMessage.system;
        const weapon = fromUuidSync(weaponUuid);
        renderCardNow(
          el,
          <AttackCard
            msg={chatMessage}
            weapon={weapon instanceof InvestigatorItem ? weapon : undefined}
            rangeName={rangeName}
            name={weaponName}
            imageUrl={weaponImg}
          />,
        );
        return;
      }
      if (isHealingMessage(chatMessage)) {
        const { abilityUuid, patientUuid } = chatMessage.system;
        const ability = fromUuidSync(abilityUuid);
        const patient = fromUuidSync(patientUuid);
        renderCardNow(
          el,
          <StrictMode>
            <HealingCard
              msg={chatMessage}
              healing={chatMessage.system}
              ability={isAbilityItem(ability) ? ability : undefined}
              patient={patient instanceof InvestigatorActor ? patient : null}
              canUndo={game.user.isGM && canUndoHealing(chatMessage)}
            />
          </StrictMode>,
        );
        return;
      }
      if (isGroupTestMessage(chatMessage)) {
        const ability = fromUuidSync(chatMessage.system.abilityUuid);
        renderCardNow(
          el,
          <StrictMode>
            <GroupTestCard
              msg={chatMessage}
              group={chatMessage.system}
              ability={isAbilityItem(ability) ? ability : undefined}
            />
          </StrictMode>,
        );
        return;
      }
      if (isChallengeMessage(chatMessage)) {
        const { user } = game;
        renderCardNow(
          el,
          <StrictMode>
            <ChallengeCard
              msg={chatMessage}
              challenge={chatMessage.system}
              isGM={user.isGM}
              secretTestIds={getSecretTestIds(chatMessage.system.contributions)}
            />
          </StrictMode>,
        );
        return;
      }
      if (isContestMessage(chatMessage)) {
        const { sides, tests } = chatMessage.system;
        renderCardNow(
          el,
          <StrictMode>
            <ContestCard
              msg={chatMessage}
              contest={chatMessage.system}
              isGM={game.user.isGM}
              secretTestIds={getSecretTestIds(tests, {
                withHiddenDifficulty: true,
              })}
              abilities={sides.map(({ abilityUuid }) => {
                const ability = fromUuidSync(abilityUuid);
                return isAbilityItem(ability) ? ability : undefined;
              })}
            />
          </StrictMode>,
        );
        return;
      }
      if (isPillarLossMessage(chatMessage)) {
        renderCardNow(
          el,
          <StrictMode>
            <PillarLossCard
              msg={chatMessage}
              loss={chatMessage.system}
              actor={getPillarLossActor(chatMessage)}
            />
          </StrictMode>,
        );
        return;
      }
      if (isRevelationMessage(chatMessage)) {
        renderCardNow(
          el,
          <StrictMode>
            <RevelationCard
              msg={chatMessage}
              revelation={chatMessage.system}
              actor={getRevelationActor(chatMessage)}
            />
          </StrictMode>,
        );
        return;
      }
      if (isRefreshMessage(chatMessage)) {
        renderCardNow(
          el,
          <StrictMode>
            <RefreshCard
              msg={chatMessage}
              refresh={chatMessage.system}
              actor={getRefreshedActor(chatMessage)}
            />
          </StrictMode>,
        );
        return;
      }
      // so do ability tests
      if (isAbilityTestMessage(chatMessage)) {
        const {
          status,
          abilityUuid,
          abilityName,
          abilityImg,
          spend,
          rollPerPoint,
          extraDieSpend,
          draws,
          assists,
          difficultyModifiers,
          difficulty,
          oneIsDamagingFailure,
          fleeingFrom,
        } = chatMessage.system;
        const ability = fromUuidSync(abilityUuid);
        renderCardNow(
          el,
          <StrictMode>
            <AbilityTestCard
              msg={chatMessage}
              ability={
                ability instanceof InvestigatorItem ? ability : undefined
              }
              mode={constants.htmlDataModeTest}
              name={abilityName}
              imageUrl={abilityImg}
              status={status}
              spend={spend}
              rollPerPoint={rollPerPoint}
              extraDieSpend={extraDieSpend}
              draws={draws}
              assists={assists}
              difficultyModifiers={fromStoredDifficultyModifiers(
                difficultyModifiers,
              )}
              difficulty={difficulty}
              isGM={game.user.isGM}
              isRequester={chatMessage.author?.id === game.user.id}
              oneIsDamagingFailure={oneIsDamagingFailure}
              fleeingFrom={fleeingFrom}
            />
          </StrictMode>,
        );
        return;
      }
      // this seems clunky but I can't see a way to pass arbitrary data through
      // rolls or chat messages. at least this way the filth is confined to this
      // handler - we grab the actor and ability here and pass it on to the
      // component, which can just think in terms of the data.
      const abilityId = el.getAttribute(constants.htmlDataItemId);
      const actorId = el.getAttribute(constants.htmlDataActorId);
      const tokenId = el.getAttribute(constants.htmlDataTokenId);
      const mode = el.getAttribute(constants.htmlDataMode);
      const weaponId = el.getAttribute(constants.htmlDataWeaponId);
      const rangeName = el.getAttribute(constants.htmlDataRange);
      const name = el.getAttribute(constants.htmlDataName);
      const imageUrl = el.getAttribute(constants.htmlDataImageUrl);

      // chat message content is immutable, so anything we can't resolve here is
      // unfixable - render a static stand-in rather than leaving an empty div
      const renderBroken = (reason: string) => {
        renderCardNow(
          el,
          <BrokenCard name={name} imageUrl={imageUrl} reason={reason} />,
        );
      };

      if (mode === null || !isAbilityCardMode(mode)) {
        systemLogger.error(
          "Ability test chat message found without a valid " +
            `'${constants.htmlDataMode}' attribute. ` +
            '(Valid values are "test", "spend", "combat", "push"',
          el,
        );
        renderBroken("BrokenCardInvalidMode");
        return;
      }

      // a Bond rebuild was settled when it was rolled, and its card carries
      // the whole record, so it doesn't need the actor (which may be gone)
      if (mode === constants.htmlDataModeBondRebuild) {
        const record = parseRebuildRecord(
          el.getAttribute(constants.htmlDataBondRebuild),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <RebuildBondCard record={record} imageUrl={imageUrl} />,
          );
        }
        return;
      }

      // likewise a Stability test with a Source
      if (mode === constants.htmlDataModeSourceTest) {
        const record = parseSourceTestRecord(
          el.getAttribute(constants.htmlDataSourceTest),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <SourceTestCard record={record} imageUrl={imageUrl ?? ""} />,
          );
        }
        return;
      }

      // and one to resist a disorder
      if (mode === constants.htmlDataModeResistTest) {
        const record = parseResistTestRecord(
          el.getAttribute(constants.htmlDataResistTest),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <ResistTestCard record={record} imageUrl={imageUrl ?? ""} />,
          );
        }
        return;
      }

      // and establishing a new Bond
      if (mode === constants.htmlDataModeBondEstablish) {
        const record = parseEstablishRecord(
          el.getAttribute(constants.htmlDataBondEstablish),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <EstablishBondCard record={record} imageUrl={imageUrl} />,
          );
        }
        return;
      }

      // a GM's call for a team crisis, which isn't about one actor
      if (mode === constants.htmlDataModeBondCrisisCall) {
        const call = parseCrisisCall(
          el.getAttribute(constants.htmlDataBondCrisisCall),
        );
        if (call === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(el, <CrisisCallCard call={call} imageUrl={imageUrl} />);
        }
        return;
      }

      // and a team crisis
      if (mode === constants.htmlDataModeBondCrisis) {
        const record = parseCrisisRecord(
          el.getAttribute(constants.htmlDataBondCrisis),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <TeamCrisisCard record={record} imageUrl={imageUrl} />,
          );
        }
        return;
      }

      // a Stability test against trauma
      if (mode === constants.htmlDataModeStabilityTest) {
        const record = parseTraumaTestRecord(
          el.getAttribute(constants.htmlDataStabilityTest),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <TraumaTestCard record={record} imageUrl={imageUrl} />,
          );
        }
        return;
      }

      // a consciousness test a PC has to make
      if (mode === constants.htmlDataModeConsciousnessCall) {
        const call = parseConsciousnessCall(
          el.getAttribute(constants.htmlDataConsciousness),
        );
        if (call === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          const actor = fromUuidSync(call.actorUuid);
          renderCardNow(
            el,
            <ConsciousnessCallCard
              call={call}
              actor={isPCActor(actor) ? actor : null}
              imageUrl={imageUrl}
            />,
          );
        }
        return;
      }

      // and one that's been made
      if (mode === constants.htmlDataModeConsciousnessTest) {
        const record = parseConsciousnessTestRecord(
          el.getAttribute(constants.htmlDataConsciousness),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <ConsciousnessTestCard record={record} imageUrl={imageUrl} />,
          );
        }
        return;
      }

      // points spent straight from a dedicated pool, which may be gone
      if (mode === constants.htmlDataModePoolSpend) {
        renderCardNow(
          el,
          <AbilityTestCard
            msg={chatMessage}
            ability={undefined}
            mode={constants.htmlDataModeSpend}
            name={name}
            imageUrl={imageUrl}
          />,
        );
        return;
      }

      // a Network contact's card carries its whole record too
      if (mode === constants.htmlDataModeNetworkContact) {
        const record = parseContactRecord(
          el.getAttribute(constants.htmlDataNetworkContact),
        );
        if (record === null) {
          renderBroken("BrokenCardDamaged");
        } else {
          renderCardNow(
            el,
            <NetworkContactCard record={record} imageUrl={imageUrl} />,
          );
        }
        return;
      }

      // foundry doesn't seem to have a canonical way to just grab an item
      // regardless of where it is (world, actor, token, compendium etc.)
      // try the token first, so that unlinked tokens get their own actor's
      // data, but fall back to the world actor - either one can be a dead end
      // (the token may be on a scene we're not looking at, or deleted
      // entirely) so it's worth trying both before we give up.
      const actor =
        (tokenId ? canvas?.tokens?.get(tokenId)?.actor : undefined) ??
        (actorId ? game.actors?.get(actorId) : undefined);

      if (actor === undefined || actor === null) {
        if (!actorId && !tokenId) {
          systemLogger.error(
            `Missing or invalid '${constants.htmlDataActorId}' and ` +
              `'${constants.htmlDataTokenId}' attributes.`,
            el,
          );
          renderBroken("BrokenCardMissingActorId");
        } else {
          systemLogger.error(
            `Could not find actor with id ${actorId} or token with id ${tokenId}`,
            el,
          );
          renderBroken("BrokenCardMissingActor");
        }
        return;
      }

      const ability = abilityId ? actor.items.get(abilityId) : undefined;

      let content: ReactNode;
      if (mode === constants.htmlDataModeAttack) {
        const weapon = weaponId ? actor.items.get(weaponId) : undefined;
        if (weapon === undefined) {
          systemLogger.error(`Could not find weapon with id ${weaponId}`, el);
          renderBroken("BrokenCardMissingItem");
          return;
        }
        content = (
          <AttackCard
            msg={chatMessage}
            weapon={weapon}
            rangeName={rangeName}
            imageUrl={imageUrl}
            name={name}
          />
        );
      } else if (!isAbilityItem(ability)) {
        systemLogger.error(`Could not find ability with id ${abilityId}`, el);
        renderBroken("BrokenCardMissingItem");
        return;
      } else if (mode === constants.htmlDataModeMwTest) {
        // MW TEST
        const difficultyAttr = el.getAttribute(constants.htmlDataMwDifficulty);
        const difficulty: MWDifficulty =
          difficultyAttr === "easy" ? "easy" : Number(difficultyAttr ?? 0);
        const boonLevy = Number(
          el.getAttribute(constants.htmlDataMwBoonLevy) ?? 0,
        );
        const reRoll = el.getAttribute(constants.htmlDataMwReRoll);
        const pool = Number(el.getAttribute(constants.htmlDataMwPool));
        const oneIsDamagingFailure =
          el.getAttribute(constants.htmlDataMwOneFails) === "true";
        content = (
          <AbilityTestMwCard
            msg={chatMessage}
            ability={ability}
            difficulty={difficulty}
            boonLevy={boonLevy}
            reRoll={reRoll ? Number(reRoll) : undefined}
            pool={pool}
            name={name}
            oneIsDamagingFailure={oneIsDamagingFailure}
          />
        );
      } else if (
        mode === constants.htmlDataModeMwWallop ||
        mode === constants.htmlDataModeMwNegate
      ) {
        // MW NEGATE OR WALLOP
        const pool = Number(el.getAttribute(constants.htmlDataMwPool));
        content = (
          <AbilityNegateOrWallopMwCard
            msg={chatMessage}
            ability={ability}
            pool={pool}
            mode={mode}
            name={name}
          />
        );
      } else if (mode === constants.htmlDataModePush) {
        content = (
          <PushCard
            msg={chatMessage}
            ability={ability}
            mode={mode}
            imageUrl={imageUrl}
            name={name}
          />
        );
      } else {
        // REGULAR TEST /SPEND
        content = (
          <StrictMode>
            <AbilityTestCard
              msg={chatMessage}
              ability={ability}
              mode={mode}
              imageUrl={imageUrl}
              name={name}
              draws={[
                ...parseDraws(el, "bond", constants.htmlDataBondSpends),
                ...parseDraws(el, "dedicated", constants.htmlDataPoolSpends),
              ]}
              // older cards only noted the state, for a General test when
              // Shaken or worse
              difficultyModifiers={getGeneralTestDifficultyModifiers(
                parseStabilityState(
                  el.getAttribute(constants.htmlDataStabilityState),
                ),
              )}
            />
          </StrictMode>
        );
      }
      renderCardNow(el, content);
    },
  );
};
