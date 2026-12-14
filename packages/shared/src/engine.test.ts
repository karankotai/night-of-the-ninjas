import assert from "node:assert/strict";
import { test } from "node:test";
import { buildHousePool, scoreRound, determineWinner, makeRng, shuffle } from "./engine";

test("buildHousePool: 4 players -> Crane 1-2 + Lotus 1-2", () => {
  const pool = buildHousePool(4);
  assert.deepEqual(
    pool.map((h) => h.id).sort(),
    ["crane-1", "crane-2", "lotus-1", "lotus-2"],
  );
});

test("buildHousePool: 7 players adds the Ronin", () => {
  const pool = buildHousePool(7);
  assert.equal(pool.length, 7);
  assert.ok(pool.some((h) => h.house === "RONIN"));
});

test("buildHousePool: 11 players uses 5 ranks per House + Ronin", () => {
  const pool = buildHousePool(11);
  assert.equal(pool.length, 11);
  assert.equal(pool.filter((h) => h.house === "CRANE").length, 5);
  assert.equal(pool.filter((h) => h.house === "LOTUS").length, 5);
});

test("scoreRound: best-ranked survivor's House wins", () => {
  const result = scoreRound([
    { seat: 0, house: "CRANE", rank: 2 },
    { seat: 1, house: "LOTUS", rank: 3 },
  ]);
  assert.equal(result.winningHouse, "CRANE");
});

test("scoreRound: tie on best rank is broken by second-best survivor", () => {
  const result = scoreRound([
    { seat: 0, house: "CRANE", rank: 1 },
    { seat: 1, house: "LOTUS", rank: 1 },
    { seat: 2, house: "LOTUS", rank: 2 },
    { seat: 3, house: "CRANE", rank: 3 },
  ]);
  assert.equal(result.winningHouse, "LOTUS");
});

test("scoreRound: surviving Ronin earns Honor", () => {
  const result = scoreRound([
    { seat: 0, house: "CRANE", rank: 1 },
    { seat: 1, house: "RONIN", rank: 0 },
  ]);
  assert.equal(result.roninSurvives, true);
  assert.equal(result.winningHouse, "CRANE");
});

test("scoreRound: a total tie means no House wins", () => {
  const result = scoreRound([
    { seat: 0, house: "CRANE", rank: 1 },
    { seat: 1, house: "LOTUS", rank: 1 },
    { seat: 2, house: "CRANE", rank: 2 },
    { seat: 3, house: "LOTUS", rank: 2 },
  ]);
  assert.equal(result.winningHouse, null);
  assert.equal(result.tie, true);
});

test("determineWinner: no one at/over 10 => no winner", () => {
  assert.deepEqual(determineWinner({ 0: 9, 1: 4 }), []);
});

test("determineWinner: highest total at/over 10 wins", () => {
  assert.deepEqual(determineWinner({ 0: 10, 1: 12, 2: 3 }), [1]);
});

test("shuffle is deterministic for a given seed", () => {
  const a = shuffle([1, 2, 3, 4, 5, 6, 7, 8], makeRng(42));
  const b = shuffle([1, 2, 3, 4, 5, 6, 7, 8], makeRng(42));
  assert.deepEqual(a, b);
});
