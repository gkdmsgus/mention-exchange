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
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=East+Sea+Dokdo&family=Gaegu:wght@700&display=block">
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;padding:54px 70px;background:#1d4538;color:#f3efdf;border-bottom:22px solid #a86a35;display:flex;flex-direction:column;justify-content:space-between;font:700 38px/1.3 Gaegu;word-break:keep-all}
b{font:400 72px/1 "East Sea Dokdo";color:#ffe07d}h1{margin:0;font:400 ${big.length > 20 ? 118 : 140}px/.95 "East Sea Dokdo"}p{margin:0;display:flex;justify-content:space-between}span{color:#b9cbbd}</style>
<b>언급증권</b><h1>${big}</h1><p>${small}<span>출처: GenRank.com</span></p>`);
  await run(browser!, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1200,630", "--virtual-time-budget=6000",
    `--user-data-dir=${join(dir, `p-${slug}`)}`, `--screenshot=${resolve(`public/og/${slug}.png`)}`, pathToFileURL(page).href], { timeout: 45_000 });
}
for (let i = 0; i < cards.length; i += 4) await Promise.all(cards.slice(i, i + 4).map(draw));
console.log(`그림 ${cards.length}장`);
