import assert from "node:assert/strict";
import test from "node:test";
import { findTip, MASK, maskName } from "../scripts/tip.ts";
import { temper } from "../src/temper.ts";
import type { Market } from "../src/game.ts";

const others = ["맘스터치", "맥도날드"];

test("다른 종목이 함께 나오는 문장은 힌트로 쓰지 않는다", () => {
  assert.equal(findTip("버거킹과 맘스터치는 둘 다 인기가 많은 햄버거 프랜차이즈입니다.", "버거킹", others), null);
});

test("이름을 모두 가리고 마크다운과 각주를 지운다", () => {
  const t = findTip("- **버거킹**: 직화 패티의 진한 불맛이 강점이고 버거킹 와퍼가 유명합니다.[1, 2]", "버거킹", others)!;
  assert.ok(t.startsWith(MASK));
  assert.ok(!t.includes("버거킹") && !t.includes("[") && !t.includes("*"));
});

test("괄호 속 다른 이름과 띄어쓰기가 다른 이름도 가린다", () => {
  assert.ok(!maskName("노브랜드버거는 싸고, 노브랜드 버거는 담백합니다", "노브랜드 버거").includes("노브랜드"));
  assert.ok(!maskName("환승 연애 시즌4가 화제입니다", "환승연애 (예능)").includes("환승"));
});

test("다른 표기로 정답이 새지 않고, 매장 수 같은 숫자 줄은 쓰지 않는다", () => {
  assert.ok(!findTip("황금올리브로 유명한 비비큐는 바삭한 튀김옷이 강점인 브랜드입니다.", "BBQ", [])!.includes("비비큐"));
  assert.equal(findTip("BBQ는 전국 가맹점 수가 2,387개로 가장 많은 편이라고 합니다.", "BBQ", []), null);
});

test("괄호 속 갈래 말은 이름으로 보지 않고, 줄 앞의 1위는 남긴다", () => {
  assert.equal(findTip("요즘 네이버 웹툰 인기작을 장르별로 섞어서 골라 봤습니다.", "스위트홈 (웹툰)", []), null);
  assert.ok(findTip("1위: 스위트홈은 괴물과 싸우는 이야기로 몰입감이 좋습니다.", "스위트홈 (웹툰)", [])!.startsWith("1위"));
});

test("너무 짧은 문장은 버린다", () => assert.equal(findTip("버거킹 추천", "버거킹", others), null));

test("다음 주에도 불린 비율은 이번 주에 부른 이름만 놓고 센다", () => {
  const m: Market = { weeks: ["1", "2", "3"], ais: ["가"], rounds: [] };
  const t = temper(m, { id: "x", question: "?", tips: [], stocks: [{ name: "꾸준", ranks: [[1, 1, 1]] }, { name: "반짝", ranks: [[2, 0, 2]] }] });
  assert.equal(t.kept, 2 / 3);
  assert.deepEqual(t.steady, ["꾸준"]);
});
