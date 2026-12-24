import { ReactApplicationV2Mixin } from "@lumphammer/shared-fvtt-bits/src/ReactApplicationV2Mixin";

import type { ChallengeTestWindowApp } from "../../components/challenges/ChallengeTestWindow";
import { ChallengeTestWindow } from "../../components/challenges/ChallengeTestWindow";
import { systemId } from "../../constants";
import { ApplicationV2 } from "../../fvtt-exports";
import type { ChallengeMessage } from "./ChallengeMessageModel";
import type { TestChallenge } from "./rules";

class ChallengeTestAppBase
  extends ApplicationV2
  implements ChallengeTestWindowApp
{
  static DEFAULT_OPTIONS = {
    // not "dialog": that's for Foundry's prompts
    classes: [systemId, "sheet"],
    position: { width: 420, height: 400 },
    window: { resizable: true },
  };

  // set straight after construction, before the first render
  challenge!: TestChallenge;
  challengeName = "";
  abilityNames: readonly string[] = [];
}

const ChallengeTestApp = ReactApplicationV2Mixin(
  "ChallengeTestApp",
  ChallengeTestAppBase,
  () => <ChallengeTestWindow />,
  { rerenderOnFoundryRender: false },
);

/** one window per challenge */
const openWindows = new Map<string, InstanceType<typeof ChallengeTestApp>>();

/**
 * Open a window to make a test towards a challenge. It isn't a popover on the
 * card, because Foundry renders the card afresh whenever someone else's test
 * counts, which would close it on whoever's still choosing.
 */
export async function openChallengeTest(
  message: ChallengeMessage,
): Promise<void> {
  const id = message.id ?? "";
  const { name, testDifficulty, hidden, abilityNames } = message.system;
  await openWindows.get(id)?.close();
  const app = new ChallengeTestApp({
    id: `${systemId}-challenge-${id}`,
    window: { title: name },
  });
  app.challenge = { messageId: id, difficulty: testDifficulty, hidden };
  app.challengeName = name;
  app.abilityNames = [...abilityNames];
  openWindows.set(id, app);
  await app.render({ force: true });
}
