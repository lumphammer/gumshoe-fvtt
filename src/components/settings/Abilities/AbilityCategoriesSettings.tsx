import type { AbilityCategory } from "@lumphammer/investigator-fvtt-types";

import { getTranslated } from "../../../functions/getTranslated";
import { FilePicker } from "../../../fvtt-exports";
import { css, cx } from "../../../styled-system/css";
import { AbilityCategoryIcon } from "../../abilities/AbilityCategoryIcon";
import { Button } from "../../inputs/Button";
import { SettingsList } from "../SettingsStringList";

const getName = (category: AbilityCategory) => category.name;
const withName = (category: AbilityCategory, name: string) => ({
  ...category,
  name,
});
const create = (): AbilityCategory => ({ name: "" });

const fitClass = css({ flex: "[0 0 auto]", width: "auto", margin: 0 });
const hiddenClass = css({ visibility: "hidden" });
// as wide as Font Awesome's `fa-fw`, so the button's the same size either way
const fixedWidthClass = css({
  display: "inline-flex",
  justifyContent: "center",
  width: "[1.25em]",
});

/** Choose (or remove) a category's icon */
const CategoryIconPicker = ({
  category,
  onChange,
}: {
  category: AbilityCategory;
  onChange: (category: AbilityCategory) => void;
}) => {
  const { iconPath } = category;
  const onClickChoose = () => {
    const picker = new FilePicker.implementation({
      type: "image",
      current: iconPath,
      callback: (path: string) => {
        onChange({ ...category, iconPath: path });
      },
    });
    void picker.browse(iconPath ?? "");
  };
  const onClickRemove = () => {
    onChange({ name: category.name });
  };
  const chooseLabel = getTranslated("Choose icon");
  return (
    <>
      <Button
        className={fitClass}
        onClick={onClickChoose}
        title={chooseLabel}
        aria-label={chooseLabel}
      >
        {iconPath ? (
          <span className={fixedWidthClass}>
            <AbilityCategoryIcon name={category.name} iconPath={iconPath} />
          </span>
        ) : (
          <i className="fas fa-fw fa-image" />
        )}
      </Button>
      {/* always there, so every row's name lines up; hidden (which takes it
          out of the tab order too) when there's nothing to remove */}
      <Button
        className={cx(fitClass, !iconPath && hiddenClass)}
        onClick={onClickRemove}
        title={getTranslated("Remove icon")}
        aria-label={getTranslated("Remove icon")}
      >
        <i className="fas fa-fw fa-xmark" />
      </Button>
    </>
  );
};

const renderExtra = (
  category: AbilityCategory,
  onChange: (category: AbilityCategory) => void,
) => <CategoryIconPicker category={category} onChange={onChange} />;

/** The ability categories, each with an optional icon */
export const AbilityCategoriesSettings = ({
  value,
  onChange,
}: {
  value: readonly AbilityCategory[];
  onChange: (value: AbilityCategory[]) => void;
}) => (
  <SettingsList
    value={value}
    onChange={onChange}
    getName={getName}
    withName={withName}
    create={create}
    renderExtra={renderExtra}
    nonempty
    addLabel="Add ability category"
    emptyMessage="No categories yet."
  />
);

AbilityCategoriesSettings.displayName = "AbilityCategoriesSettings";
