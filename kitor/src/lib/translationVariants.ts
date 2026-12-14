const hebrewMarks = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/gu;

export function removeHebrewMarks(text: string) {
  return text.replace(hebrewMarks, "");
}

export function unpointHebrew(text: string) {
  // Decompose Hebrew presentation forms without changing other scripts or control tokens.
  return removeHebrewMarks(text.replace(/[\ufb1d-\ufb4f]/gu, (letter) => letter.normalize("NFD")));
}

export function carryNiqqud(regular: string, previousPointed: string) {
  if (regular === unpointHebrew(previousPointed)) return previousPointed;

  const tokens = /[א-ת\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\ufb1d-\ufb4f]+|[\s\S]/gu;
  const next = regular.match(tokens) ?? [];
  const previous = previousPointed.match(tokens) ?? [];
  const plain = previous.map(unpointHebrew);
  let start = 0;
  while (start < next.length && next[start] === plain[start]) {
    next[start] = previous[start];
    start++;
  }
  let nextEnd = next.length;
  let previousEnd = previous.length;
  while (nextEnd > start && previousEnd > start && next[nextEnd - 1] === plain[previousEnd - 1]) {
    next[--nextEnd] = previous[--previousEnd];
  }
  if (nextEnd === previousEnd) {
    for (let index = start; index < nextEnd; index++) {
      if (next[index] === plain[index]) next[index] = previous[index];
    }
  }
  return next.join("");
}

type Cell = { key: string; hebrew: string };
type Edits = Record<string, string>;

export function setTranslationCell(edits: Edits, cell: Cell, value: string) {
  if (value === cell.hebrew) delete edits[cell.key];
  else edits[cell.key] = value;
}

export function reconcileTranslationVariants(rows: Cell[], edits: Edits) {
  const next = { ...edits };
  for (let index = 0; index + 1 < rows.length; index += 2) {
    const regular = rows[index];
    const pointed = rows[index + 1];
    const regularEdit = edits[regular.key];
    const pointedEdit = edits[pointed.key];
    if (regularEdit === undefined && pointedEdit === undefined) continue;

    const regularText = regularEdit ?? regular.hebrew;
    const pointedText = pointedEdit ?? pointed.hebrew;
    const plainRegular = unpointHebrew(regularText);
    const plainPointed = unpointHebrew(pointedText);
    if (
      regularEdit !== undefined &&
      pointedEdit !== undefined &&
      plainRegular !== plainPointed &&
      plainRegular !== unpointHebrew(regular.hebrew) &&
      plainPointed !== unpointHebrew(pointed.hebrew)
    ) {
      // Keep conflicting explicit wording edits until the contributor edits either version.
      continue;
    }
    const regularOwnsWording =
      regularEdit !== undefined &&
      (pointedEdit === undefined || plainPointed === unpointHebrew(pointed.hebrew));
    const wording = regularOwnsWording ? plainRegular : plainPointed;
    setTranslationCell(next, regular, wording);
    setTranslationCell(next, pointed, carryNiqqud(wording, pointedText));
  }
  const keys = Object.keys(next);
  return keys.length === Object.keys(edits).length && keys.every((key) => next[key] === edits[key])
    ? edits
    : next;
}
