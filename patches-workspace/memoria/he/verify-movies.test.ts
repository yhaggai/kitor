import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { verifyMovies } from "./verify-movies.ts";

const files = (path: string) =>
  Object.keys(JSON.parse(readFileSync(join(path, "report.json"), "utf8")));
test("missing movie set fails before staging", () => {
  assert.throws(() => verifyMovies(".", []), /Missing subtitle entries/);
});
const current = process.env.MEMORIA_MOVIES;
const older = process.env.MEMORIA_MOVIES_41;
test("actual Hebrew tracks in both resolutions match the current catalog and title cards", {
  skip: !current,
}, () => {
  verifyMovies(current!, files(current!));
});
test("reject the pre-edit captions even with a matching report", { skip: !older }, () => {
  assert.throws(() => verifyMovies(older!, files(older!)), /video\/004\/3/);
});
