// 오늘 끝낸 판만 이 기기에 남긴다. 저장이 막힌 브라우저에서도 게임은 된다.
export type Played = { id: string; history: number[] };
const key = (day: number) => `mention-exchange-${day}`;

export function load(day: number, id: string): Played | null {
  try {
    const p = JSON.parse(localStorage.getItem(key(day)) ?? "null") as Played | null;
    return p?.id === id && Array.isArray(p.history) ? p : null;
  } catch {
    return null;
  }
}
export function save(day: number, played: Played) {
  try {
    localStorage.setItem(key(day), JSON.stringify(played));
  } catch {
    // 저장하지 못해도 결과 화면은 보인다.
  }
}
