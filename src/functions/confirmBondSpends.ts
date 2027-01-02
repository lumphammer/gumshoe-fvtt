import { doesSpendBreakBond } from "../module/bonds/rules";
import type { BondItem } from "../module/items/bond";
import { confirmADoodleDo } from "./confirmADoodleDo";

/** Check they mean it, if these spends would break any Bonds */
export async function confirmBondSpends(
  spends: readonly { bond: BondItem; spend: number }[],
): Promise<boolean> {
  const breaking = spends.filter(({ bond, spend }) =>
    doesSpendBreakBond(bond.system.points, spend),
  );
  if (breaking.length === 0) return true;
  return confirmADoodleDo({
    message: "SpendBreaksBondsConfirm",
    confirmText: "Test",
    cancelText: "Cancel",
    confirmIconClass: "fa-dice",
    resolveFalseOnCancel: true,
    values: {
      BondNames: new Intl.ListFormat(game.i18n?.lang).format(
        breaking.map(({ bond }) => bond.name ?? ""),
      ),
    },
  });
}
