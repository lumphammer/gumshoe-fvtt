import type React from "react";
import { useCallback, useEffect, useRef } from "react";

import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { Button } from "../inputs/Button";
import { SortableTable } from "../sortableTable";
import { Translate } from "../Translate";
import { SettingsEmptyState } from "./SettingsEmptyState";
import { input } from "../../styled-system/recipes";
import { css, cx } from "../../styled-system/css";

type SettingsListProps<T> = {
  value: readonly T[];
  onChange: (value: T[]) => void;
  /** the text each row edits */
  getName: (item: T) => string;
  /** the item with its text changed */
  withName: (item: T, name: string) => T;
  /** a new, blank item */
  create: () => T;
  /** anything else a row shows, before its text box */
  renderExtra?: (item: T, onChangeItem: (item: T) => void) => React.ReactNode;
  /** don't allow deleting the last item */
  nonempty?: boolean;
  /** allow drag-to-reorder. Turn this off where order doesn't mean anything */
  sortable?: boolean;
  addLabel?: string;
  /** shown instead of the list when it's empty */
  emptyMessage?: string;
  className?: string;
};

/**
 * An editable list: each row is a text box (for whatever `getName` and
 * `withName` say it edits) and a delete button, optionally with a drag handle
 * for reordering, and anything else `renderExtra` gives.
 */
export const SettingsList = <T,>({
  value,
  onChange,
  getName,
  withName,
  create,
  renderExtra,
  nonempty = false,
  sortable = true,
  addLabel = "Add item",
  emptyMessage = "Nothing here yet.",
  className,
}: SettingsListProps<T>) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // index of a row whose input should grab focus after the next render
  const focusIndexRef = useRef<number | null>(null);

  useEffect(() => {
    if (focusIndexRef.current === null) return;
    containerRef.current
      ?.querySelectorAll<HTMLInputElement>("input[data-index]")
      [focusIndexRef.current]?.focus();
    focusIndexRef.current = null;
  });

  const handleChangeItem = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const index = Number(e.currentTarget.dataset["index"]);
      const newList = [...value];
      newList[index] = withName(value[index], e.currentTarget.value);
      onChange(newList);
    },
    [onChange, value, withName],
  );

  const handleDelete = useCallback(
    async (index: number) => {
      const name = getName(value[index]);
      // no need to ask about blank rows
      if (name.trim() !== "") {
        const aye = await confirmADoodleDo({
          message: "DeleteItemName",
          confirmText: "Delete",
          cancelText: "Cancel",
          confirmIconClass: "fa-trash",
          resolveFalseOnCancel: true,
          values: { Name: name },
        });
        if (!aye) return;
      }
      onChange(value.toSpliced(index, 1));
    },
    [getName, onChange, value],
  );

  const handleAdd = useCallback(() => {
    focusIndexRef.current = value.length;
    onChange([...value, create()]);
  }, [create, onChange, value]);

  const handleReorder = useCallback(
    (newOrder: string[]) => {
      onChange(newOrder.map((i) => value[Number(i)]));
    },
    [onChange, value],
  );

  const renderRow = useCallback(
    (id: string) => {
      const index = Number(id);
      const name = getName(value[index]);
      return (
        <div
          className={css({
            gridColumn: "1/-1",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: "0.5em",
          })}
        >
          {renderExtra?.(value[index], (item) =>
            onChange(value.with(index, item)),
          )}
          <input
            className={cx(input(), css({ flex: "[1]", minWidth: 0 }))}
            type="text"
            data-index={index}
            aria-label={`Item ${index + 1}`}
            value={name}
            onChange={handleChangeItem}
          />
          <Button
            className={css({ flex: "[0 0 auto]", width: "auto", margin: 0 })}
            onClick={() => void handleDelete(index)}
            disabled={nonempty && value.length < 2}
            title={name}
            aria-label={`Delete ${name}`}
          >
            <i className="fas fa-trash" />
          </Button>
        </div>
      );
    },
    [
      getName,
      handleChangeItem,
      handleDelete,
      nonempty,
      onChange,
      renderExtra,
      value,
    ],
  );

  const ids = value.map((_, i) => i.toString());

  return (
    <div
      ref={containerRef}
      className={cx(
        className,
        css({ display: "flex", flexDirection: "column", gap: "0.5em" }),
      )}
    >
      {value.length === 0 ? (
        <SettingsEmptyState message={emptyMessage} />
      ) : sortable ? (
        <SortableTable
          className={css({ position: "relative", padding: 0 })}
          items={ids}
          setItems={handleReorder}
          renderItem={renderRow}
          headers={[]}
        />
      ) : (
        <div
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "0.5em",
          })}
        >
          {ids.map((id) => (
            <div key={id}>{renderRow(id)}</div>
          ))}
        </div>
      )}
      <Button className={css({ width: "100%", margin: 0 })} onClick={handleAdd}>
        <i className="fas fa-plus" /> <Translate>{addLabel}</Translate>
      </Button>
    </div>
  );
};

SettingsList.displayName = "SettingsList";

const identity = (item: string) => item;
const replace = (_: string, name: string) => name;
const blank = () => "";

type SettingsStringListProps = Omit<
  SettingsListProps<string>,
  "value" | "onChange" | "getName" | "withName" | "create" | "renderExtra"
> & {
  value: readonly string[];
  onChange: (value: string[]) => void;
};

/**
 * An editable list of strings: each row is a text box and a delete button,
 * optionally with a drag handle for reordering.
 */
export const SettingsStringList = (props: SettingsStringListProps) => (
  <SettingsList
    {...props}
    getName={identity}
    withName={replace}
    create={blank}
  />
);

SettingsStringList.displayName = "SettingsStringList";
