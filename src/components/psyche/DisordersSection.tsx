import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { liveItems } from "../../functions/liveItems";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { PCActor } from "../../module/actors/pc";
import { getDisordersIn } from "../../module/actors/pcDerived";
import { isDisorderItem } from "../../module/items/disorder";
import { getDisordersName } from "../../module/stability/settings";
import { DisorderRow } from "./DisorderRow";
import { PsycheSection } from "./PsycheSection";

/** A PC's disorders, on the Psyche tab, under whatever name the game uses */
export const DisordersSection = memo(function DisordersSection({
  actor,
}: {
  actor: PCActor;
}) {
  const heading = useSettings((s) => getDisordersName(s));
  // in order: each row reads its own
  const ids = useActorSnapshot(actor, ({ items }) =>
    getDisordersIn(items).map((item) => item._id ?? ""),
  );
  const { createDisorder } = useSystemMethods(actor);

  return (
    <PsycheSection
      testId="disorders"
      heading={heading}
      add="Add"
      addLabel={getTranslated("AddToName", { Name: heading })}
      onAdd={createDisorder}
      none="None yet!"
      isEmpty={ids.length === 0}
      // resist, cured, delete
      actionCount={3}
    >
      {liveItems(actor, ids, isDisorderItem).map((disorder) => (
        <DisorderRow key={disorder.id} disorder={disorder} />
      ))}
    </PsycheSection>
  );
});

DisordersSection.displayName = "DisordersSection";
