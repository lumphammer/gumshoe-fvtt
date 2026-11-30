import type { AbilityCategory } from "@lumphammer/investigator-fvtt-types";

import { useContext } from "react";

import { getTranslated } from "../../../functions/getTranslated";
import { FilePicker } from "../../../fvtt-exports";
import { css, cx } from "../../../styled-system/css";
import { AbilityCategoryIcon } from "../../abilities/AbilityCategoryIcon";
import { Button } from "../../inputs/Button";
import { ModifyContext } from "../contexts";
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

type CategoriesKey =
  | "investigativeAbilityCategories"
  | "generalAbilityCategories";

/** Choose (or remove) a category's icon */
const CategoryIconPicker = ({
  which,
  category,
}: {
  which: CategoriesKey;
  category: AbilityCategory;
}) => {
  const modify = useContext(ModifyContext);
  const { iconPath, name } = category;
  // change the category as it is in the draft when this runs: the picker
  // isn't modal, so the list may have changed since it opened. Found by name,
  // and left alone if it's been renamed or deleted since.
  const update = (change: (category: AbilityCategory) => AbilityCategory) => {
    modify((settings) => {
      const categories = settings[which];
      const index = categories.findIndex((cat) => cat.name === name);
      if (index !== -1) categories[index] = change(categories[index]);
    });
  };
  const onClickChoose = () => {
    const picker = new FilePicker.implementation({
      type: "image",
      current: iconPath,
      callback: (path: string) => {
        update((current) => ({ ...current, iconPath: path }));
      },
    });
    // (it works out where to browse from `current`, including S3 buckets)
    void picker.browse();
  };
  const onClickRemove = () => {
    update((current) => ({ name: current.name }));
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

/** The ability categories, each with an optional icon */
export const AbilityCategoriesSettings = ({
  which,
  value,
  onChange,
}: {
  which: CategoriesKey;
  value: readonly AbilityCategory[];
  onChange: (value: AbilityCategory[]) => void;
}) => {
  const renderExtra = (category: AbilityCategory) => (
    <CategoryIconPicker which={which} category={category} />
  );
  return (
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
};

AbilityCategoriesSettings.displayName = "AbilityCategoriesSettings";
