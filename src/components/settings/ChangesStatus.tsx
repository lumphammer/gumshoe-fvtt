import { Link } from "@lumphammer/minirouter";
import { useContext } from "react";
import { FaCircle } from "react-icons/fa6";

import { css, cx } from "../../styled-system/css";
import { mutedText, outcome } from "../../styled-system/recipes";
import { Translate } from "../Translate";
import { ComparisonContext, getChangedFields } from "./compareWithPreset";
import { settingsChanges } from "./directions";

/** How much has been changed, linking to the page which says what. */
export const ChangesStatus = ({
  hasChanges,
  className,
}: {
  /** whether anything at all is unsaved */
  hasChanges: boolean;
  className?: string;
}) => {
  const comparison = useContext(ComparisonContext);
  const changed = comparison ? getChangedFields(comparison) : [];
  const unsaved = changed.filter(({ status }) => status === "unsaved").length;
  const modified = changed.length - unsaved;

  const getText = () => {
    if (unsaved === 1) return "One unsaved change";
    if (unsaved > 1) return "N unsaved changes";
    // (something that isn't on a page)
    if (hasChanges) return "Unsaved changes";
    if (!comparison?.preset) return "No unsaved changes";
    if (modified === 0) return "No modifications";
    return modified === 1 ? "One modification" : "N modifications";
  };

  return (
    <div
      role="status"
      className={cx(
        hasChanges ? outcome({ tone: "warning" }) : mutedText(),
        className,
      )}
    >
      <Link
        from="root"
        to={settingsChanges()}
        className={css({ color: "[inherit]" })}
      >
        {hasChanges && (
          <>
            <FaCircle
              className={css({ fontSize: "0.6em", verticalAlign: "middle" })}
            />{" "}
          </>
        )}
        <Translate values={{ N: String(unsaved || modified) }}>
          {getText()}
        </Translate>
      </Link>
    </div>
  );
};

ChangesStatus.displayName = "ChangesStatus";
