import { fireEvent, render } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import type { AbilityItem } from "../../module/items/exports";
import { setPoints } from "../../module/items/setPoints";
import { PointsPanel } from "./PointsPopover";

vi.mock("../../functions/getTranslated", () => ({
  getTranslated: (text: string) => text,
}));
vi.mock("../../module/items/setPoints", () => ({
  setPoints: vi.fn(() => Promise.resolve()),
}));
vi.mock("../Translate", () => ({
  Translate: ({ children }: { children: string }) => children,
}));
vi.mock("../characters/RollPopover", () => ({ RollPopover: () => null }));

const item = {} as AbilityItem;

beforeEach(() => {
  vi.mocked(setPoints).mockClear();
});

/**
 * Open the panel as a dev build does: in strict mode, which unmounts and
 * remounts everything once to begin with
 */
const open = () => {
  const close = vi.fn();
  const view = render(
    <StrictMode>
      <div popover="auto" data-testid="popover">
        <PointsPanel
          item={item}
          pool={7}
          rating={8}
          maxPool="rating"
          close={close}
        />
      </div>
    </StrictMode>,
  );
  const [pool, rating] = view.getAllByRole("spinbutton");
  const type = (value: string, input = pool) =>
    fireEvent.change(input, { target: { value } });
  const beginClosing = () => {
    const event = new Event("beforetoggle");
    Object.assign(event, { newState: "closed" });
    view.getByTestId("popover").dispatchEvent(event);
  };
  return { ...view, pool, rating, type, beginClosing, close };
};

it("sets the points once when its popover closes", () => {
  const { type, beginClosing, unmount } = open();
  type("4");
  expect(setPoints).not.toHaveBeenCalled();
  beginClosing();
  expect(setPoints).toHaveBeenCalledExactlyOnceWith(item, { pool: 4 });
  unmount();
  expect(setPoints).toHaveBeenCalledOnce();
});

it("sets the points if it's unmounted, when its sheet closes", () => {
  const { type, unmount } = open();
  type("4");
  unmount();
  expect(setPoints).toHaveBeenCalledExactlyOnceWith(item, { pool: 4 });
});

it("sets nothing if it's cancelled, or nothing was changed", () => {
  const cancelled = open();
  cancelled.type("4");
  fireEvent.click(cancelled.getByText("Cancel"));
  expect(cancelled.close).toHaveBeenCalled();
  cancelled.beginClosing();
  cancelled.unmount();

  const escaped = open();
  escaped.type("4");
  fireEvent.keyDown(escaped.pool, { key: "Escape" });
  escaped.beginClosing();
  escaped.unmount();

  const unchanged = open();
  unchanged.beginClosing();
  unchanged.unmount();
  expect(setPoints).not.toHaveBeenCalled();
});

it("sets neither if one's blank, or not allowed", () => {
  const warn = vi.fn();
  vi.stubGlobal("ui", { notifications: { warn } });
  for (const pool of ["", "11"]) {
    const { type, rating, unmount } = open();
    type(pool);
    type("10", rating);
    unmount();
  }
  expect(setPoints).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledTimes(2);
  vi.unstubAllGlobals();
});

it("sets both together, with the pool up to the new rating", () => {
  const { type, rating, unmount } = open();
  type("10");
  type("10", rating);
  unmount();
  expect(setPoints).toHaveBeenCalledExactlyOnceWith(item, {
    pool: 10,
    rating: 10,
  });
});

it("sets a rating below a pool that's left alone", () => {
  const { type, rating, unmount } = open();
  type("3", rating);
  unmount();
  expect(setPoints).toHaveBeenCalledExactlyOnceWith(item, { rating: 3 });
});
