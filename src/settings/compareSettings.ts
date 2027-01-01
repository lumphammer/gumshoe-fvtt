/** properties holding records whose order is the GM's choice */
const orderedRecords = new Set(["fields"]);

/**
 * A setting's value with what doesn't matter taken out: the order of an
 * object's properties (but not of an equipment category's fields), and
 * properties which are there but undefined.
 */
const normalize = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(normalize);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => [
        k,
        orderedRecords.has(k) && typeof v === "object" && v !== null
          ? Object.entries(v).map(normalize)
          : normalize(v),
      ]),
  );
};

const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));

type Item = { key: string; name: string; value: unknown };

const getName = (value: unknown, fallback: string): string => {
  if (typeof value === "string") return value;
  const { name, singleName } = (value ?? {}) as Record<string, unknown>;
  const found = name ?? singleName;
  return typeof found === "string" && found !== "" ? found : fallback;
};

/**
 * The items in a setting which is a list: an array (of names, or of objects
 * with an id or a name), or an object with a property for each. Undefined if
 * it isn't one.
 */
export const getListItems = (value: unknown): Item[] | undefined => {
  if (typeof value !== "object" || value === null) return undefined;
  if (!Array.isArray(value)) {
    return Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => ({ key, name: getName(item, key), value: item }));
  }
  const seen = new Map<string, number>();
  return value.map((item: unknown) => {
    const id = (item as { id?: unknown } | null)?.id;
    const base = typeof id === "string" ? id : getName(item, "");
    // there can be two with the same name, or with none yet
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return {
      key: JSON.stringify([base, count]),
      name: getName(item, ""),
      value: item,
    };
  });
};

export type ListChanges = {
  /** names, as are the others */
  added: string[];
  removed: string[];
  changed: string[];
  /** whether what's in both is in a different order */
  reordered: boolean;
};

/** How a list differs from another. Undefined if either isn't a list. */
export const getListChanges = (
  from: unknown,
  to: unknown,
): ListChanges | undefined => {
  const before = getListItems(from);
  const after = getListItems(to);
  if (!before || !after) return undefined;
  const beforeByKey = new Map(before.map((item) => [item.key, item]));
  const afterKeys = new Set(after.map(({ key }) => key));
  const inBoth = after.filter(({ key }) => beforeByKey.has(key));
  const names = (items: Item[]) => items.map(({ name }) => name);
  return {
    added: names(after.filter(({ key }) => !beforeByKey.has(key))),
    removed: names(before.filter(({ key }) => !afterKeys.has(key))),
    changed: names(
      inBoth.filter(
        ({ key, value }) => !isSame(beforeByKey.get(key)?.value, value),
      ),
    ),
    reordered: !isSame(
      before.filter(({ key }) => afterKeys.has(key)).map(({ key }) => key),
      inBoth.map(({ key }) => key),
    ),
  };
};

/**
 * Whether two values of a setting come to the same thing.
 *
 * @param isOrdered whether the order matters, if it's a list
 */
export const isSameSetting = (a: unknown, b: unknown, isOrdered: boolean) => {
  const changes = getListChanges(a, b);
  if (!changes) return isSame(a, b);
  const { added, removed, changed, reordered } = changes;
  return (
    added.length + removed.length + changed.length === 0 &&
    !(isOrdered && reordered)
  );
};
