import { price, type Market, type Round } from "./game.ts";

// 이 질문에서 AI 답이 얼마나 흔들렸는지. "한 번 물어보고 믿어도 되나"에 답하려고 쓴다.
export function temper(market: Market, round: Round) {
  const weeks = market.weeks.length;
  const cells = market.ais.length * weeks;
  const share = (s: Round["stocks"][number]) => s.ranks.flat().filter((r) => r > 0).length / cells;
  const byAi = market.ais.map((name, ai) => {
    let kept = 0, total = 0;
    for (const s of round.stocks)
      for (let w = 1; w < weeks; w++) {
        if (!s.ranks[ai][w - 1]) continue;
        total++;
        if (s.ranks[ai][w]) kept++;
      }
    return { name, kept: total ? kept / total : 0 };
  }).sort((a, b) => b.kept - a.kept);
  const steady = round.stocks.filter((s) => share(s) >= 0.9).map((s) => s.name);
  const swing = round.stocks
    .map((s) => {
      const p = market.weeks.map((_, w) => price(s, w));
      return { name: s.name, low: Math.min(...p), high: Math.max(...p) };
    })
    .sort((a, b) => b.high / b.low - a.high / a.low)[0];
  // 맨 먼저 부르는 이름을 가장 자주 바꾼 AI. 기록에 첫 번째 이름이 없는 주는 건너뛴다.
  const flips = market.ais.map((name, ai) => {
    const firsts = market.weeks.flatMap((week, w) => {
      const s = round.stocks.find((s) => s.ranks[ai][w] === 1);
      return s ? [{ week, name: s.name }] : [];
    });
    return { name, firsts, count: firsts.filter((f, i) => i > 0 && f.name !== firsts[i - 1].name).length };
  }).sort((a, b) => b.count - a.count)[0];
  // 다시 물을 때 견줄 이름: 9주 동안 많이 나온 순서로 셋
  const often = [...round.stocks].sort((a, b) => share(b) - share(a)).slice(0, 3).map((s) => s.name);
  return { steady, swing, flips, often, calm: byAi[0], moody: byAi[byAi.length - 1], kept: byAi.reduce((n, a) => n + a.kept, 0) / byAi.length };
}

// 한 번 묻고 끝내지 않게, 기록에서 뽑은 이름을 넣어 다시 물을 말을 만든다.
export const askAgain = (question: string, often: string[]) =>
  `${question} 다음 이름은 꼭 넣어서 견줘 줘: ${often.join(", ")}. 이름마다 고른 이유와 참고한 곳을 적고, 확실하지 않은 내용은 확실하지 않다고 표시해 줘.`;
