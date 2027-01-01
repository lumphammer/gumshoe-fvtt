import { FaCheck, FaChevronRight } from "react-icons/fa6";

import { assertGame } from "../../functions/isGame";
import { useSnapshot } from "../../hooks/useSnapshot";
import {
  type AdventureView,
  getAdventuresStore,
} from "../../module/snapshots/gameStores";
import { css, cx } from "../../styled-system/css";
import { badge, mutedText, row } from "../../styled-system/recipes";
import { clickable } from "../clickable";
import { Translate } from "../Translate";
import { newWorldHeading } from "./newWorldHeading";

/** Open Foundry's importer, as clicking the adventure in its compendium does. */
const openImporter = async ({ id, pack: packId }: AdventureView) => {
  assertGame(game);
  const pack = game.packs.get(packId);
  if (!pack?.visible) return;
  const adventure = (await pack.getDocument(id)) as Adventure.Stored | null;
  // (as Foundry does: a module's importer could be either kind of app)
  // eslint-disable-next-line typescript/no-deprecated
  await adventure?.sheet?.render(true);
};

/**
 * The adventures in active modules, for a new world's GM to import. Foundry
 * doesn't point them out: they're in a compendium like any other.
 */
export const NewWorldAdventures = ({
  isReady,
}: {
  /** whether they've chosen a game, as the adventures need its settings */
  isReady: boolean;
}) => {
  const adventures = useSnapshot(getAdventuresStore());
  if (adventures.length === 0) return null;
  return (
    <section className={css({ marginBottom: "1em" })}>
      <h2 className={newWorldHeading}>
        <Translate>Adventures</Translate>
      </h2>
      <p className={css({ margin: "0.5em 0" })}>
        <Translate>
          {isReady ? "AdventuresHint" : "AdventuresHintChooseFirst"}
        </Translate>
      </p>
      <ul className={css({ listStyle: "none", margin: 0, padding: 0 })}>
        {adventures.map((adventure) => (
          <li key={`${adventure.pack}.${adventure.id}`}>
            <div
              {...(isReady ? clickable(() => openImporter(adventure)) : {})}
              className={cx(
                row({ interactive: isReady, divided: true }),
                css({
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75em",
                  padding: "0.6em 1em",
                }),
              )}
            >
              <span className={css({ flex: "[1]", minWidth: 0 })}>
                {adventure.name}
                {adventure.source && (
                  <span
                    className={cx(
                      mutedText({ size: "sm" }),
                      css({ display: "block" }),
                    )}
                  >
                    {adventure.source}
                  </span>
                )}
              </span>
              {adventure.imported && (
                <span className={badge({ tone: "success" })}>
                  <FaCheck /> <Translate>Imported</Translate>
                </span>
              )}
              {isReady && <FaChevronRight className={css({ opacity: 0.6 })} />}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

NewWorldAdventures.displayName = "NewWorldAdventures";
