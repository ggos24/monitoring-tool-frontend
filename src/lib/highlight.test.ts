import assert from "node:assert/strict";
import test from "node:test";

// @ts-ignore Node's built-in TypeScript stripping requires the source suffix.
import { splitHighlights } from "./highlight.ts";

const hits = (text: string, terms: string[]) =>
  splitHighlights(text, terms).filter((p) => p.hit).map((p) => p.text);

test("marks whole words, any case", () => {
  assert.deepEqual(hits("Russia raises bonuses; Prussia does not", ["russia"]), ["Russia"]);
});

test("a trailing * means any ending", () => {
  assert.deepEqual(hits("Mobilization widens as recruiters fail", ["mobiliz*", "recruit*"]), [
    "Mobilization",
    "recruiters",
  ]);
});

test("the longest phrase wins", () => {
  assert.deepEqual(hits("The Russian war economy slows", ["russian*", "russian war economy"]), [
    "Russian war economy",
  ]);
});

test("typographic apostrophes match straight ones", () => {
  assert.deepEqual(hits("Ukraine’s power grid hit", ["ukraine's power grid"]), ["Ukraine’s power grid"]);
});

test("pieces join back into the text", () => {
  const text = "Kyiv faces blackouts after strike";
  assert.equal(splitHighlights(text, ["kyiv", "blackout*"]).map((p) => p.text).join(""), text);
});

test("no terms, no marks", () => {
  assert.deepEqual(splitHighlights("Plain headline", []), [{ text: "Plain headline", hit: false }]);
});
