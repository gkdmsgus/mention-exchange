// AI 답변 원문에서 종목 하나만 나오는 문장을 찾아 이름을 가린다. "유출된 답안지"의 재료다.
export const MASK = "■■■";

const tidy = (s: string) =>
  s
    .replace(/\\?\[강조 표시 (시작|끝)\\?\]/g, "")
    .replace(/\(\[[^\]]*\]\([^)]*\)\)|\[[\d,\s]+\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>\\]/g, "")
    .replace(/^[\s\-•|]+/, "")
    .replace(/^\d{1,2}[.)]\s+/, "")
    .replace(/\s*\|\s*/g, ", ")
    .replace(/[,\s]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

// 자료에는 한 이름으로 적혀 있지만 AI 답변에는 다르게 나오는 표기. 가리지 않으면 정답이 샌다.
const ALSO: Record<string, string[]> = {
  BBQ: ["비비큐"], bhc: ["비에이치씨"], 투썸: ["투썸플레이스"], 이디야: ["이디야커피"], 메가엠지씨커피: ["메가MGC커피", "메가커피", "메가 커피"],
  모태솔로지만: ["모솔연애"], 애플뮤직: ["Apple Music", "애플 뮤직"], 넷플릭스: ["Netflix"], TVING: ["티빙"], Wavve: ["웨이브"], Melon: ["멜론"],
  Spotify: ["스포티파이"], FLO: ["플로"], Aestura: ["에스트라"], IOPE: ["아이오페"], "Dr.G": ["닥터지"], "KT M모바일": ["KT엠모바일", "케이티엠모바일"],
};
const also = (name: string) => Object.entries(ALSO).flatMap(([k, v]) => (name.startsWith(k) ? v : []));

// 매장 수 같은 숫자 줄은 힌트로 재미가 없어 다른 문장이 없을 때만 쓰고, 매출과 폐점 이야기는 아예 쓰지 않는다.
const NEVER = /매출|폐점|만\s*원|논란|위생/;
const DRY = /매출|점포|가맹점|폐점|창업|\d[\d,]*\s*(개|원|명|만|억|%)/;

// 이름 옆 괄호에 붙은 갈래 말. 이것까지 가리면 엉뚱한 문장이 힌트가 된다.
const KIND = /^(웹툰|웹소설|드라마|영화|소설|예능|콘텐츠|앱|음악 서비스)$|프랜차이즈|시리즈$|오리지널/;

// "투썸 (Twosome)"처럼 괄호가 붙은 이름은 앞과 괄호 안을 모두 이름으로 본다.
export const aliases = (name: string) =>
  [...new Set([name, ...also(name), name.split(/[(（]/)[0], ...name.split(/[()（）]/).slice(1).filter((s) => !KIND.test(s.trim()))].map((s) => s.trim()).filter((s) => s.length > 1))].sort((a, b) => b.length - a.length);

const letters = (s: string) => s.toLowerCase().replace(/\s/g, "");

export function maskName(text: string, name: string): string {
  let out = text;
  for (const a of aliases(name)) {
    const loose = [...a.replace(/\s/g, "")].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*");
    out = out.replace(new RegExp(loose, "gi"), MASK);
  }
  return out.replace(/■■■\s*\([^)]{1,40}\)/g, MASK).replace(/(■■■\s*)+/g, (m) => MASK + (/\s$/.test(m) ? " " : ""));
}

export function findTip(text: string, target: string, others: string[], allowDry = false): string | null {
  const names = others.flatMap(aliases).map(letters);
  const own = aliases(target).map(letters);
  const pieces = text.split(/\n+/).flatMap((line) => {
    const t = tidy(line);
    return t.length <= 110 ? [t] : t.split(/(?<=[.!?])\s+/);
  });
  for (const p of pieces) {
    if (p.length < 24 || p.length > 110 || NEVER.test(p) || (!allowDry && DRY.test(p))) continue;
    const flat = letters(p);
    if (!own.some((n) => flat.includes(n)) || names.some((n) => !own.includes(n) && flat.includes(n))) continue;
    const masked = maskName(p, target);
    if (/■■■\s*(보다|플레이스)|\(■■■\)/.test(masked)) continue;
    if (masked.includes(MASK) && masked.replaceAll(MASK, "").trim().length >= 16) return masked;
  }
  return null;
}
