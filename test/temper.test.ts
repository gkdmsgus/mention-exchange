import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Market } from "../src/game.ts";
import { askAgain, temper } from "../src/temper.ts";

const weeks = ["w1", "w2", "w3", "w4"];
const market: Market = { weeks, ais: ["A", "B"], rounds: [] };

test("맨 먼저 부른 이름이 바뀐 횟수를 세고, 첫 번째 이름이 없는 주는 건너뛴다", () => {
  const t = temper(market, { id: "x", question: "?", tips: [], stocks: [
    { name: "가", ranks: [[1, 2, 0, 1], [1, 1, 1, 1]] },
    { name: "나", ranks: [[2, 1, 0, 2], [2, 2, 2, 2]] },
  ] });
  assert.equal(t.flips.name, "A");
  assert.deepEqual(t.flips.firsts.map((f) => f.name), ["가", "나", "가"]);
  assert.equal(t.flips.count, 2);
});

test("모든 질문에서 맨 먼저 부른 이름은 실제 기록에서 1번째로 언급된 이름이다", () => {
  const real = JSON.parse(readFileSync("src/data/market.json", "utf8")) as Market;
  for (const r of real.rounds) {
    const t = temper(real, r);
    assert.equal(t.often.length, 3);
    for (const f of t.flips.firsts) {
      const ai = real.ais.indexOf(t.flips.name), s = r.stocks.find((s) => s.name === f.name)!;
      assert.equal(s.ranks[ai][real.weeks.indexOf(f.week)], 1);
    }
  }
});

test("다시 물을 말에는 질문과 견줄 이름이 모두 들어간다", () => {
  const s = askAgain("어디가 좋아?", ["가", "나", "다"]);
  for (const part of ["어디가 좋아?", "가, 나, 다"]) assert.ok(s.includes(part));
});
