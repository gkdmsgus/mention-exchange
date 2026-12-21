// 빌드가 끝난 뒤 첫 화면과 질문마다의 페이지를 HTML로 미리 만든다. 검색엔진과 공유 미리보기가 읽는다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";
import type { Market } from "../src/game.ts";
import { temper } from "../src/temper.ts";

const BASE = "/mention-exchange/";
const SITE = `https://gkdmsgus.github.io${BASE}`;
const market = JSON.parse(readFileSync("src/data/market.json", "utf8")) as Market;
const shell = readFileSync("dist/index.html", "utf8");
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const vite = await createServer({ base: BASE, cacheDir: "node_modules/.vite-pages", server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { default: App } = await vite.ssrLoadModule("/src/App.tsx");

function write(path: string, title: string, description: string, image: string, roundId?: string) {
  const url = SITE + path;
  const head = `<title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="언급증권" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}og/${image}.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />`;
  const body = renderToString(createElement(App, { roundId, now: null }));
  const html = shell.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => head).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
  if (!html.includes(url) || !html.includes(body)) throw new Error(`페이지를 만들지 못했습니다: ${path}`);
  mkdirSync(`dist/${path}`, { recursive: true });
  writeFileSync(`dist/${path}index.html`, html);
}

write("", "언급증권: AI가 다음 주에 누구를 부를까", "같은 질문에 AI 답은 매주 바뀝니다. AI 6곳의 진짜 답변 기록으로 하는 3분 브랜드 주식 게임. 출처: GenRank.com", "home");
for (const r of market.rounds) {
  const t = temper(market, r);
  const flips = t.flips.count ? ` ${t.flips.name}에서는 맨 먼저 부르는 이름이 ${t.flips.count}번 바뀌었습니다.` : "";
  write(`q/${r.id}/`, `“${r.question}” AI 답은 매주 얼마나 바뀔까 | 언급증권`,
    `AI 6곳에 ${market.weeks.length}주 동안 물었더니, 이번 주에 나온 이름이 다음 주에도 나온 비율은 ${Math.round(t.kept * 100)}%였습니다.${flips} 출처: GenRank.com`, r.id, r.id);
}
const urls = ["", ...market.rounds.map((r) => `q/${r.id}/`)];
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
await vite.close();
console.log(`페이지 ${urls.length}개`);
