import { memo } from "react";

import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useItemSheetContext } from "../../hooks/useSheetContexts";
import { isPCActor } from "../../module/actors/pc";
import { assertPersonalDetailItem } from "../../module/items/personalDetail";
import { ModeSelect } from "../ItemSheetFramework/ModeSelect";
import { ItemSheetFramework } from "../ItemSheetFramework/SheetFramework";
import { ItemSheetMode } from "../ItemSheetFramework/types";
import { PersonalDetailConfig } from "./PersonalDetailConfig";
import { PersonalDetailMain } from "./PersonalDetailMain";

/**
 * Reads the item and settings through snapshots, passed down as props (the
 * item itself only to write through). Memoised (it has no props).
 */
export const PersonalDetailSheet = memo(function PersonalDetailSheet() {
  const { item } = useItemSheetContext();
  assertPersonalDetailItem(item);
  const view = useItemSelector(item, (snapshot) => ({
    name: snapshot.name,
    system: snapshot.system,
  }));
  const detailNames = useSettings((s) =>
    s.personalDetails.map((detail) => detail.name),
  );
  const occupationLabel = useSettings((s) => s.occupationLabel);
  const isDrive = useSettings(
    (s) => s.personalDetails[view.system.slotIndex]?.drive ?? false,
  );
  // a Drive can only be followed by the PC who has it
  const driveActor = isDrive && isPCActor(item.actor) ? item.actor : null;

  return (
    <ItemSheetFramework>
      <ModeSelect mode={ItemSheetMode.Main}>
        <PersonalDetailMain
          item={item}
          system={view.system}
          detailNames={detailNames}
          occupationLabel={occupationLabel}
          name={view.name}
          driveActor={driveActor}
        />
      </ModeSelect>
      <ModeSelect mode={ItemSheetMode.Config}>
        <PersonalDetailConfig item={item} />
      </ModeSelect>
    </ItemSheetFramework>
  );
});
