import { Translate } from "../Translate";

/** What an extra die cost (Mastery: Trail of Cthulhu 2e, PG p. 85), if one was bought */
export const ExtraDieSpend = ({ spend }: { spend: number }) =>
  spend > 0 ? (
    <div data-testid="extra-die-spend">
      <Translate values={{ N: String(spend) }}>ExtraDieSpentN</Translate>
    </div>
  ) : null;

ExtraDieSpend.displayName = "ExtraDieSpend";
