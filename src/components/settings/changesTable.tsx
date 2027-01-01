import { type Direction, Link } from "@lumphammer/minirouter";
import { Fragment } from "react";

import { css } from "../../styled-system/css";
import { Translate } from "../Translate";
import { type PageSetting, settingPages } from "./settingPages";

// What the tables of settings on the Changes page share

export const tableClass = css({
  width: "100%",
  margin: 0,
  border: "none",
  background: "transparent",
  borderCollapse: "collapse",
});

export const cellClass = css({
  padding: "0.4em 0.5em",
  textAlign: "left",
  verticalAlign: "top",
});

/** Settings, a page at a time. */
export const groupByPage = <T extends { setting: PageSetting }>(
  fields: T[],
) => {
  const groups = new Map<readonly Direction[], T[]>();
  for (const field of fields) {
    const { page } = settingPages[field.setting];
    // (settings on the same page don't always share the same array)
    const key =
      [...groups.keys()].find(
        (other) =>
          other.length === page.length &&
          other.every((direction, i) => direction === page[i]),
      ) ?? page;
    groups.set(key, [...(groups.get(key) ?? []), field]);
  }
  return [...groups];
};

/** A link to the page which the settings below it are on */
export const PageHeadingRow = ({
  page,
  pageLabels,
  columnCount,
}: {
  page: readonly Direction[];
  /** what each page is called, to translate */
  pageLabels: ReadonlyMap<unknown, string>;
  columnCount: number;
}) => (
  <tr>
    <th scope="rowgroup" colSpan={columnCount} className={cellClass}>
      <Link from="root" to={page.map((direction) => direction())}>
        {page.map((direction, i) => (
          <Fragment key={i}>
            {i > 0 && " › "}
            <Translate>{pageLabels.get(direction) ?? ""}</Translate>
          </Fragment>
        ))}
      </Link>
    </th>
  </tr>
);

PageHeadingRow.displayName = "PageHeadingRow";
