import assert from "node:assert/strict";
import test from "node:test";
import { benchmarks, dayNumber, price, reasons, roundOfDay, SEED, settle, shareText, title, type Market, type Stock } from "../src/game.ts";

const flat = (name: string, ranks: number[]): Stock => ({ name, ranks: [ranks] });
const up = flat("오름", [0, 0, 0, 10, 5, 4, 3, 2, 1]);
const down = flat("내림", [1, 1, 1, 1, 2, 3, 4, 5, 0]);
const still = flat("그대로", [3, 3, 3, 3, 3, 3, 3, 3, 3]);
const market: Market = { weeks: Array(9).fill("w"), ais: ["ChatGPT"], rounds: [{ id: "a", question: "?", stocks: [up, down, still], tips: [] }, { id: "b", question: "??", stocks: [still], tips: [] }] };

test("언급가는 첫 번째 추천에 1,000원, 열 번째에 100원, 언급이 없으면 기본 1,000원만", () => {
  assert.equal(price(down, 0), 2000);
  assert.equal(price(up, 3), 1100);
  assert.equal(price(up, 0), 1000);
});

test("열 번째보다 뒤로 밀려도 언급되면 100원은 붙는다", () => assert.equal(price(flat("x", [14]), 0), 1100));

test("빈칸은 현금이라 움직이지 않는다", () => {
  assert.equal(settle(SEED, [], 4), SEED);
  assert.equal(settle(900, [up], 4), Math.round((900 * (1600 / 1100 + 2)) / 3));
});

test("네 종목은 살 수 없다", () => assert.throws(() => settle(SEED, [up, down, still, up], 4)));

test("정답만 고른 경우가 시장과 1등 따라가기보다 낫거나 같다", () => {
  const b = benchmarks(market.rounds[0], 9);
  assert.ok(b.perfect >= b.leaders && b.perfect >= SEED);
  assert.equal(title(b.perfect, b), "객장의 전설");
});

test("가격이 움직인 이유는 많이 움직인 AI부터, 그대로인 AI는 빼고", () => {
  assert.deepEqual(reasons(market, up, 4), [{ ai: "ChatGPT", from: 10, to: 5, diff: 5 }]);
  assert.deepEqual(reasons(market, still, 4), []);
});

test("한국 자정에 문제가 바뀌고, 목록 끝에서 처음으로 돌아간다", () => {
  assert.equal(dayNumber(new Date("2026-12-21T14:59:59Z")), 0);
  assert.equal(dayNumber(new Date("2026-12-21T15:00:00Z")), 1);
  assert.equal(roundOfDay(market, 2).id, "a");
});

test("공유 문구에 주마다 오르내림이 한 칸씩 들어간다", () => {
  const text = shareText(0, market.rounds[0], [100, 120, 110, 110], "https://x");
  assert.match(text, /1일째 \+10\.0%/);
  assert.match(text, /🟥🟦⬜/);
});
