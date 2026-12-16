import assert from "node:assert/strict";
import { journalLayout } from "./rtl.ts";
import { wrapLogical } from "./subtitles.ts";

const pages = {
  journal_text: [
    [630390, 630783, 631153, 631217],
    [630390, 630966, 631153, 631268],
    [631320, 631530, 631817, 631988],
    [631320, 631530, 631902, 631988],
    [632093, 632295, 632483, 632591],
    [632093, 632295, 632537, 632591],
    [632738, 633137],
    [633262],
  ],
  lbl_notepad: [
    [640902, 641119, 641373, 641620],
    [641857, 642059, 642217, 642401],
    [642681, 643091, 643364, 643574],
    [642681, 643091, 643468, 643574],
  ],
  lbl_bankEmail: [
    [654987, 655193, 655402],
    [655476],
    [655737],
    [656028],
    [656294],
    [656702],
    [656899],
    [657346],
    [657570],
  ],
  lbl_travis_email: [
    [4687044],
    [4687337],
    [4687535],
    [4687756],
    [4687834],
    [4688229],
    [4688598],
    [4688808],
    [4689139],
    [4689303],
  ],
  lbl_smithtext: [
    [663847, 664065, 664325],
    [664693, 665032],
    [665876, 666148],
    ...[666775, 666838, 666888].map((origin) => [666592, origin, 666944, 667100]),
  ],
};
export const panels = Object.entries(pages);
const trailing = new Set([631320, 631530, 632295, 632738]);
export function documentText(n: number, text: string) {
  // Retain date breaks. Keep the sign-off next to the last sentence.
  if (n === 4688229) text = text.replace("[[-", "[-");
  if ([640902, 641119, 643574].includes(n)) text = text.replace("[[", "[");
  if (n === 631153) {
    assert(text.startsWith(" "));
    return "[" + text.slice(1);
  }
  if (trailing.has(n)) {
    assert(text.endsWith(" "));
    return text.slice(0, -1) + "[";
  }
  return journalLayout("game28.dta." + n, text, false);
}
export function documentLayout(
  n: number,
  text: string,
  measure: (s: string) => number,
  width: number
) {
  const phrases = n === 642681 ? ["לא החזיקה"] : n === 657570 ? ["את זה"] : [];
  return wrapLogical(documentText(n, text), measure, width - 18, phrases);
}

type Control = { name: string; id: string; width: number; height: number; english: string };
const specs: Record<string, number[]> = {
  // width, height, original slot, new slot, point size
  journal_text: [564, 279, 5, 14, 14],
  lbl_notepad: [543, 274, 15, 15, 12],
  lbl_bankEmail: [492, 319, 4, 14, 14],
  lbl_travis_email: [559, 187, 5, 14, 14],
  lbl_smithtext: [462, 310, 17, 14, 14],
};
export function documentPanels(controls: Control[]) {
  return panels.map(([name, paths]) => {
    const control = controls.find((c) => c.name === name);
    assert(control, name);
    const [width, height, oldSlot, slot, size] = specs[name];
    assert.deepEqual([control.width, control.height], [width, height]);
    const at = Number(control.id.split(".")[1]) + Buffer.byteLength(control.english, "latin1");
    return { name, paths, width, height, oldSlot, slot, size, at };
  });
}
export const panelSpacing = (size: number) => Math.ceil(size * 1.25);
export function patchPanels(data: Buffer, base: number, controls: Control[]) {
  const writes = new Map<number, number>();
  assert.equal(data.readInt32LE(base + 1810), 19);
  for (const { slot, at, oldSlot, size } of documentPanels(controls)) {
    assert.equal(data.readInt32LE(base + 4060 + slot * 20), size);
    // AGS otherwise uses a 12 px baseline interval for the 12 px notebook.
    const spacing = base + 4072 + slot * 20;
    if (!writes.has(spacing)) {
      assert.equal(data.readInt32LE(spacing), 0);
      data.writeInt32LE(panelSpacing(size), spacing);
      writes.set(spacing, 4);
    }
    assert.equal(data.readInt32LE(base + at), oldSlot);
    assert.equal(data.readInt32LE(base + at + 8), 1);
    data.writeInt32LE(slot, base + at);
    data.writeInt32LE(4, base + at + 8); // AGS top right
    writes.set(base + at, 12);
  }
  return writes;
}
