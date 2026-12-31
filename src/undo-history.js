// Copy editable data while retaining references to files, blobs and decoded images.
export function copyUndoState(value) {
  if (Array.isArray(value)) return value.map(copyUndoState);
  if (value instanceof Map)
    return new Map([...value].map(([key, item]) => [key, copyUndoState(item)]));
  if (value && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, copyUndoState(item)]),
    );
  return value;
}

function sameState(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || Object.getPrototypeOf(left) !== Object.getPrototypeOf(right))
    return false;
  if (left instanceof Map)
    return left.size === right.size &&
      [...left].every(([key, value]) => right.has(key) && sameState(value, right.get(key)));
  if (Array.isArray(left) || Object.getPrototypeOf(left) === Object.prototype) {
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length &&
      keys.every((key) => Object.hasOwn(right, key) && sameState(left[key], right[key]));
  }
  return false;
}

// Keep one snapshot per edit. Capture the live inverse on travel so late media
// loads are included and a reversible edit never retains two copies by default.
export function createUndoHistory(limit = 50) {
  const undo = [], redo = [];
  let mergeKey = null;
  return {
    get latest() { return undo.at(-1); },
    get next() { return redo.at(-1); },
    breakGroup() { mergeKey = null; },
    record(tool, before, after, key) {
      if (sameState(before, after)) return;
      redo.length = 0;
      const previous = undo.at(-1);
      if (key && key === mergeKey && previous?.tool === tool) {
        if (sameState(previous.state, after)) { undo.pop(); mergeKey = null; }
        return;
      }
      undo.push({ tool, state: before });
      if (undo.length > limit) undo.shift();
      mergeKey = key || null;
    },
    step(direction, current) {
      mergeKey = null;
      const [from, to] = direction === "redo" ? [redo, undo] : [undo, redo];
      const entry = from.pop();
      if (entry) to.push({ tool: entry.tool, state: current });
      return entry;
    },
  };
}
