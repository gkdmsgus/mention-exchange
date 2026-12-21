// 게임 규칙. 화면과 네트워크를 모른다. 자료는 GenRank.com API에서 받은 "AI가 몇 번째로 언급했나"뿐이다.

export type Stock = { name: string; ranks: number[][] }; // ranks[AI][주], 0이면 그 주에 언급하지 않음
// 그 주에 AI가 실제로 답한 문장에서 종목 이름만 가린 것. site는 그 답변이 참고한 곳
export type Tip = { week: number; ai: number; stock: number; text: string; site?: string };
export type Round = { id: string; question: string; stocks: Stock[]; tips: Tip[] };
export type Market = { weeks: string[]; ais: string[]; rounds: Round[] };

export const SEED = 1_000_000;
export const SLOTS = 3;
export const OPENING = 3; // 앞의 네 주는 공개하고 다섯째 주부터 맞힌다

const points = (rank: number) => (rank === 0 ? 0 : Math.max(1, 11 - rank));

// 언급가. AI 하나가 첫 번째로 추천하면 1,000원, 열 번째면 100원씩 붙는다. 아무도 언급하지 않아도 1,000원은 남는다.
// GenRank.com 점수나 순위가 아니라 이 게임이 따로 계산한 값이다.
export function price(stock: Stock, week: number): number {
  return 1000 + 100 * stock.ranks.reduce((sum, ai) => sum + points(ai[week]), 0);
}

export const change = (stock: Stock, week: number) => price(stock, week) / price(stock, week - 1) - 1;

// 돈을 세 칸으로 똑같이 나눈다. 비워 둔 칸은 현금이라 오르지도 내리지도 않는다.
export function settle(money: number, held: Stock[], week: number): number {
  if (held.length > SLOTS) throw new Error(`최대 ${SLOTS}종목까지 살 수 있습니다`);
  const grown = held.reduce((sum, s) => sum + 1 + change(s, week), 0) + (SLOTS - held.length);
  return Math.round((money * grown) / SLOTS);
}

export type Reason = { ai: string; from: number; to: number; diff: number };

// 한 주 사이 가격을 가장 크게 움직인 AI부터 늘어놓는다.
export function reasons(market: Market, stock: Stock, week: number): Reason[] {
  return stock.ranks
    .map((r, i) => ({ ai: market.ais[i], from: r[week - 1], to: r[week], diff: points(r[week]) - points(r[week - 1]) }))
    .filter((r) => r.diff !== 0)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
}

export const pct = (from: number, to: number) => (to / from - 1) * 100;

// 비교 상대: 열 종목을 똑같이 사서 묻어 둔 경우, 매주 제일 비싼 셋을 산 경우, 매주 정답만 고른 경우
export function benchmarks(round: Round, weeks: number) {
  const { stocks } = round;
  const top = (score: (s: Stock) => number) => [...stocks].sort((a, b) => score(b) - score(a)).slice(0, SLOTS);
  let leaders = SEED, perfect = SEED;
  for (let w = OPENING + 1; w < weeks; w++) {
    leaders = settle(leaders, top((s) => price(s, w - 1)), w);
    perfect = settle(perfect, top((s) => change(s, w)).filter((s) => change(s, w) > 0), w);
  }
  const market = Math.round(stocks.reduce((sum, s) => sum + (SEED / stocks.length) * (price(s, weeks - 1) / price(s, OPENING)), 0));
  return { market, leaders, perfect };
}

export function title(mine: number, b: ReturnType<typeof benchmarks>): string {
  if (mine >= b.perfect * 0.7) return "객장의 전설";
  if (mine > b.market && mine > b.leaders) return "AI 속을 읽는 큰손";
  if (mine > b.market) return "시장은 이긴 개미";
  if (mine >= SEED) return "본전은 지킨 개미";
  return "AI에게 물린 개미";
}

// 한국 날짜로 하루 한 판. 같은 날에는 모두 같은 문제를 푼다.
export const DAY_ONE = Date.UTC(2026, 11, 21);
export function dayNumber(now: Date): number {
  return Math.max(0, Math.floor((now.getTime() + 9 * 3_600_000 - DAY_ONE) / 86_400_000));
}
export const roundOfDay = (market: Market, day: number) => market.rounds[day % market.rounds.length];

export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;

export function shareText(day: number | null, round: Round, history: number[], url: string): string {
  const marks = history.slice(1).map((v, i) => (v > history[i] ? "🟥" : v < history[i] ? "🟦" : "⬜")).join("");
  const head = day === null ? "언급증권 연습장" : `언급증권 ${day + 1}일째`;
  return `${head} ${signed(pct(history[0], history[history.length - 1]))}\n${marks}\n"${round.question}"\n${url}`;
}
