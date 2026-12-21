// GenRank.com API에서 질문별 주간 기록을 받아 src/data/market.json 을 만든다.
// 키는 .env(내 컴퓨터)나 GitHub Actions 비밀값에만 있고, 브라우저로 나가지 않는다.
// 자료는 한 주에 한 번 바뀌므로 한 주에 한 번만 돌린다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { change, OPENING, type Market, type Round, type Tip } from "../src/game.ts";
import { findTip } from "./tip.ts";

if (existsSync(".env")) process.loadEnvFile(".env");
const KEY = process.env.GENRANK_API_KEY;
if (!KEY) throw new Error("GENRANK_API_KEY가 없습니다");

const WEEKS = 9;
const AIS: [string, (model: string) => boolean][] = [
  ["ChatGPT", (m) => m.startsWith("openai/")],
  ["Claude", (m) => m.startsWith("anthropic/")],
  ["Gemini", (m) => m.startsWith("google/")], // 2026-11-15 주에 새 모델로 바뀌었지만 같은 서비스로 잇는다
  ["구글 AI 개요", (m) => m === "serpapi/google-ai-overview"],
  ["네이버 AI 브리핑", (m) => m === "serpapi/naver-ai-overview"],
  ["네이버 AI탭", (m) => m === "serpapi/naver-ai-mode"],
];

type Point = { week_start: string; entity_id: string; model_id: string | null; mentioned: boolean; rank: number | null };
type History = { entities: { id: string; name: string }[]; points: Point[] };
type Results = { responses: { model_id: string; response_text: string | null; citations: { domain: string }[] }[] };
type Entry = { slug: string; question: string; omit?: string[]; merge?: Record<string, string> };

const CACHE = "data/cache"; // 저장소에 올리지 않는다. 지난 주의 답변은 바뀌지 않으므로 다시 부르지 않는다
let calls = 0;

async function get<T>(path: string): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    calls++;
    const res = await fetch(`https://www.genrank.com/api/v2${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
    await new Promise((ok) => setTimeout(ok, 2100)); // 분당 30건 한도
    if (res.ok) return (await res.json()) as T;
    if (res.status !== 429 && res.status !== 503) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    await new Promise((ok) => setTimeout(ok, (Number(res.headers.get("retry-after")) || 20) * 1000));
  }
  throw new Error(`${path}: 여러 번 거절되었습니다`);
}

async function results(slug: string, week: string): Promise<Results> {
  const file = `${CACHE}/${slug}.${week}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const r = await get<Results>(`/questions/${encodeURIComponent(slug)}/results?language=ko&week=${week}`);
  writeFileSync(file, JSON.stringify({ responses: r.responses }));
  return r;
}

const clean = (name: string) => name.replace(/\s*[([（].*$/, "").trim() || name;
const aiOf = (model: string | null) => AIS.findIndex(([, is]) => model !== null && is(model));

// 그 주에 많이 오른 종목부터, 원문에 쓸 만한 문장이 있는 첫 종목을 고른다.
function pickTip(round: Round, full: string[], r: Results, week: number): Tip | null {
  const order = round.stocks.map((s, i) => [change(s, week), i]).filter(([c]) => c > 0).sort((a, b) => b[0] - a[0]);
  for (const dry of [false, true]) for (const [, stock] of order) {
    for (const res of r.responses) {
      const ai = aiOf(res.model_id);
      if (ai < 0 || !round.stocks[stock].ranks[ai][week] || !res.response_text) continue;
      const text = findTip(res.response_text, full[stock], full.filter((_, i) => i !== stock), dry);
      if (text) return { week, ai, stock, text, site: res.citations[0]?.domain };
    }
  }
  return null;
}

const list = JSON.parse(readFileSync("scripts/rounds.json", "utf8")) as Entry[];
const rounds: Round[] = [];
let weeks: string[] = [];
mkdirSync(CACHE, { recursive: true });

for (const { slug, question, omit = [], merge = {} } of list) {
  const h = await get<History>(`/questions/${encodeURIComponent(slug)}/history?language=ko&weeks=${WEEKS}`);
  const have = [...new Set(h.points.map((p) => p.week_start))].sort().slice(-WEEKS);
  if (!weeks.length) weeks = have;
  if (have.join() !== weeks.join()) {
    console.warn(`건너뜀(주가 다름): ${question}`);
    continue;
  }
  const at = new Map(h.points.map((p) => [`${p.entity_id}|${p.week_start}|${aiOf(p.model_id)}`, p]));
  const entities = h.entities.filter((e) => !omit.includes(e.name) && !merge[e.name]);
  // 같은 브랜드가 두 이름으로 나뉜 경우 둘 중 앞선 순서를 쓴다
  const ids = (name: string) => h.entities.filter((e) => e.name === name || merge[e.name] === name).map((e) => e.id);
  const round: Round = {
    id: slug,
    question,
    stocks: entities.map((e) => ({
      name: clean(e.name),
      ranks: AIS.map((_, ai) => weeks.map((w) => {
        const ranks = ids(e.name).map((id) => at.get(`${id}|${w}|${ai}`)).filter((p) => p?.mentioned).map((p) => p!.rank ?? 10);
        return ranks.length ? Math.min(...ranks) : 0;
      })),
    })),
    tips: [],
  };
  const full = entities.map((e) => e.name);
  for (let w = OPENING + 1; w < weeks.length; w++) {
    const tip = pickTip(round, full, await results(slug, weeks[w]), w);
    if (tip) round.tips.push(tip);
  }
  rounds.push(round);
  console.log(`${question} 종목 ${round.stocks.length}, 유출 ${round.tips.length}`);
}

const market: Market = { weeks, ais: AIS.map(([name]) => name), rounds };
mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/market.json", JSON.stringify(market));
console.log(`${rounds.length}판, ${weeks[0]} ~ ${weeks.at(-1)}, API ${calls}번 호출`);
