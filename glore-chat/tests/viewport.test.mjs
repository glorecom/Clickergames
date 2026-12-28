import test from "node:test";
import assert from "node:assert/strict";
import { viewportTracker } from "../app/viewport.ts";

const initial = {
  width: 390,
  height: 844,
  visibleHeight: 844,
  offsetTop: 0,
  scale: 1,
  editing: false,
};

test("a panned keyboard viewport follows the keyboard edge, including fractional offsets", () => {
  const size = viewportTracker();
  assert.deepEqual(size(initial), { top: 0, height: 844, keyboard: false });
  for (const [visibleHeight, offsetTop] of [
    [509, 0],
    [485, 74.5],
    [442.5, 121],
    [503, 0],
  ]) {
    const next = size({ ...initial, visibleHeight, offsetTop, editing: true });
    assert.equal(next.top + next.height, offsetTop + visibleHeight);
    assert.equal(next.keyboard, true);
  }
  assert.deepEqual(size({ ...initial, offsetTop: 84 }), {
    top: 0,
    height: 844,
    keyboard: false,
  });
});

test("resizing both viewports removes the safe area only while typing and also handles keyboard dismissal without blur", () => {
  const size = viewportTracker();
  size(initial);
  assert.deepEqual(
    size({ ...initial, editing: true, height: 486, visibleHeight: 486 }),
    { top: 0, height: 486, keyboard: true },
  );
  assert.deepEqual(size({ ...initial, editing: true }), {
    top: 0,
    height: 844,
    keyboard: false,
  });
  assert.equal(
    size({ ...initial, editing: true, visibleHeight: 805 }).keyboard,
    false,
  );
  assert.equal(
    size({
      ...initial,
      width: 844,
      height: 390,
      visibleHeight: 390,
      editing: true,
    }).keyboard,
    false,
  );
});

test("ignore pinch zoom, invalid dimensions and temporary overscroll", () => {
  const size = viewportTracker();
  size(initial);
  assert.equal(size({ ...initial, scale: 2, visibleHeight: 422 }), null);
  assert.equal(size({ ...initial, visibleHeight: 0 }), null);
  assert.equal(size({ ...initial, offsetTop: -6 }).top, 0);
  assert.equal(
    size({ ...initial, offsetTop: 410, visibleHeight: 600 }).top,
    244,
  );
});
