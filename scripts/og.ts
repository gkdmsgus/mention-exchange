// 공유 미리보기 그림을 만든다. 질문을 바꿨을 때 내 컴퓨터에서만 돌리고 결과(public/og)를 커밋한다.
// 쓰는 법: BROWSER=<Chrome이나 Edge 실행 파일> npm run og
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const browser = process.env.BROWSER;
if (!browser) throw new Error("BROWSER에 Chrome이나 Edge 실행 파일 경로를 적어 주세요");
const run = promisify(execFile);
const list = JSON.parse(readFileSync("scripts/rounds.json", "utf8")) as { slug: string; question: string }[];
const cards = [{ slug: "home", big: "AI한테 물어보면 답이 매주 바뀐다", small: "진짜 답변 기록으로 하는 3분 브랜드 주식 게임" },
  ...list.map((r) => ({ slug: r.slug, big: `“${r.question}”`, small: "다음 주에 AI는 누구를 부를까" }))];
const dir = mkdtempSync(join(tmpdir(), "og-"));
mkdirSync("public/og", { recursive: true });

async function draw({ slug, big, small }: (typeof cards)[number]) {
  const page = join(dir, `${slug}.html`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@700;900&display=block">
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f1f2ee;color:#111412;word-break:keep-all;font:700 32px/1.4 "Noto Sans KR";font-variant-numeric:tabular-nums}
b{position:absolute;left:60px;top:44px;font:400 46px/1 "Black Han Sans"}h1{position:absolute;left:60px;right:60px;top:128px;margin:0;font:400 ${big.length > 20 ? 82 : 98}px/1.14 "Black Han Sans";letter-spacing:-.02em;text-wrap:balance}
ol{position:absolute;left:0;right:0;bottom:92px;margin:0;padding:0;list-style:none;border-top:6px solid #111412;background:#fff}li{display:flex;align-items:center;gap:24px;padding:12px 60px;border-bottom:2px solid #c9cdc6}li.on{background:#ffe100}i{width:36px;height:36px;border:4px solid #111412;border-radius:6px;background:#fff}.on i{background:#111412}li span{margin-left:auto;font-weight:900}.u{color:#d0101d}.d{color:#0b50d0}.on .u{color:#b00612}
p{position:absolute;left:0;right:0;bottom:0;margin:0;height:92px;padding:22px 60px;background:#111412;color:#fff;display:flex;justify-content:space-between}p span{color:#ffe100}</style>
<b>언급증권</b><h1>${big}</h1><ol><li class="on"><i></i>다음 주에 더 많이 불릴 이름<span class="u">오름</span></li><li><i></i>다음 주에 빠질 이름<span class="d">내림</span></li></ol><p>${small}<span>출처: GenRank.com</span></p>`);
  await run(browser!, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630", "--virtual-time-budget=6000",
    `--user-data-dir=${join(dir, `p-${slug}`)}`, `--screenshot=${resolve(`public/og/${slug}.png`)}`, pathToFileURL(page).href], { timeout: 45_000 });
}
for (let i = 0; i < cards.length; i += 4) await Promise.all(cards.slice(i, i + 4).map(draw));
console.log(`그림 ${cards.length}장`);
