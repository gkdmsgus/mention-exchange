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
  return { steady, swing, calm: byAi[0], moody: byAi[byAi.length - 1], kept: byAi.reduce((n, a) => n + a.kept, 0) / byAi.length };
}
