import { Translate } from "../Translate";

/** What an extra die cost (Mastery: Trail of Cthulhu 2e, PG p. 85), if one was bought */
export const MasterySpend = ({ spend }: { spend: number }) =>
  spend > 0 ? (
    <div data-testid="mastery-spend">
      <Translate values={{ N: String(spend) }}>MasterySpentN</Translate>
    </div>
  ) : null;

MasterySpend.displayName = "MasterySpend";
