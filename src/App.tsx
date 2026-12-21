import { useEffect, useMemo, useRef, useState } from "react";
import { clap } from "./clap.ts";
import raw from "./data/market.json";
import { benchmarks, change, dayNumber, OPENING, pct, price, reasons, roundOfDay, SEED, settle, shareText, signed, SLOTS, title, type Market, type Round, type Stock, type Tip } from "./game.ts";
import { load, save } from "./store.ts";
import { askAgain, temper } from "./temper.ts";

const market = raw as Market;
const LAST = market.weeks.length - 1;
const SHORT = ["GPT", "클로드", "제미나이", "구글", "네이버", "네이버탭"];
const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const date = (iso: string) => `${+iso.slice(5, 7)}월 ${+iso.slice(8)}일`;
const BASE = import.meta.env.BASE_URL;
const pageOf = (r: Round) => `${BASE}q/${r.id}/`;
const tone = (n: number) => (n > 0.0005 ? "up" : n < -0.0005 ? "down" : "flat");

type Screen = { at: "door" } | { at: "play"; round: Round; day: number | null } | { at: "end"; round: Round; day: number | null; history: number[] };

// roundId: 질문 페이지(/q/...)로 열렸을 때 그 질문. now: 미리 만들어 두는 HTML에서는 오늘을 모르므로 null
export default function App({ roundId, now }: { roundId?: string; now: Date | null }) {
  const day = now ? dayNumber(now) : 0;
  const today = roundOfDay(market, day);
  const asked = market.rounds.find((r) => r.id === roundId);
  const [screen, setScreen] = useState<Screen>({ at: "door" });
  const go = (s: Screen) => { setScreen(s); scrollTo(0, 0); };
  const practice = (not: string) => {
    const rest = market.rounds.filter((r) => r.id !== not && r.id !== today.id);
    const round = rest[Math.floor(Math.random() * rest.length)];
    history.pushState(null, "", pageOf(round));
    go({ at: "play", round, day: null });
  };
  useEffect(() => {
    const back = () => location.reload();
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const done = load(day, today.id);

  return (
    <div className="hall">
      {screen.at === "door" && asked && <Question round={asked} onStart={() => go({ at: "play", round: asked, day: null })} />}
      {screen.at === "door" && !asked && (
        <Door round={now ? today : null} day={day} done={!!done} onStart={() => go(done ? { at: "end", round: today, day, history: done.history } : { at: "play", round: today, day })} onPractice={() => practice(today.id)} />
      )}
      {screen.at === "play" && (
        <Play key={screen.round.id} round={screen.round} day={screen.day} onEnd={(history) => {
          if (screen.day !== null) save(screen.day, { id: screen.round.id, history });
          go({ at: "end", round: screen.round, day: screen.day, history });
        }} />
      )}
      {screen.at === "end" && <End {...screen} onPractice={() => practice(screen.round.id)} />}
      <footer>
        <p>
          출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noreferrer">GenRank.com</a>, {market.weeks[0].replaceAll("-", ".")} ~ {market.weeks[LAST].replaceAll("-", ".")} 주 측정.
          언급가와 수익률은 이 게임이 따로 계산한 값입니다. GenRank.com 순위나 실제 주가, 제품 품질을 뜻하지 않습니다. 답안지 문장은 AI가 한 말이라 사실과 다를 수 있습니다.
        </p>
      </footer>
    </div>
  );
}

// 자료를 보여 주는 곳마다 붙이는 출처. 그 질문의 GenRank.com 페이지로 간다.
function Source({ round, weeks }: { round: Round; weeks: string }) {
  return <p className="source">출처: <a href={`https://www.genrank.com/ko-kr/q/${round.id}`} target="_blank" rel="noreferrer">GenRank.com 질문 페이지</a>, {weeks} 주 측정</p>;
}

function Question({ round, onStart }: { round: Round; onStart: () => void }) {
  const t = temper(market, round);
  const others = market.rounds.filter((r) => r !== round);
  return (
    <main className="door asked">
      <p className="logo"><a href={BASE}>언급증권</a></p>
      <h1>“{round.question}”</h1>
      <p className="lead">GenRank.com이 AI 6곳에 {market.weeks.length}주 동안 매주 이 질문을 던졌습니다. 이번 주에 나온 이름이 다음 주에도 나온 비율은 <b>{Math.round(t.kept * 100)}%</b>입니다. 다음 주 답을 맞혀 보세요.</p>
      <button className="clapper" onClick={onStart}>이 질문으로 한 판 하기</button>
      <details>
        <summary>게임 없이 기록부터 보기</summary>
        <Lesson round={round} />
      </details>
      <Shelf title="다른 질문" rounds={others} />
    </main>
  );
}

function Shelf({ title, rounds }: { title: string; rounds: Round[] }) {
  return (
    <nav className="shelf" aria-label={title}>
      <h2>{title}</h2>
      <ul>{rounds.map((r) => <li key={r.id}><a href={pageOf(r)}>{r.question}</a></li>)}</ul>
    </nav>
  );
}

function Door({ round, day, done, onStart, onPractice }: { round: Round | null; day: number; done: boolean; onStart: () => void; onPractice: () => void }) {
  return (
    <main className="door">
      <p className="logo">언급증권</p>
      <h1>AI한테 물어보면<br />답이 매주 바뀐다</h1>
      <p className="lead">같은 질문을 AI 6곳에 매주 던진 진짜 기록입니다. 다음 주에 AI가 더 많이 부를 브랜드를 골라 100만 원을 굴려 보세요. 3분이면 끝납니다.</p>
      <div className="slate">
        <span>{round ? `${day + 1}일째 장` : "오늘의 장"}</span>
        <strong>{round ? `“${round.question}”` : "자정마다 새 질문이 하나 열립니다"}</strong>
        <button className="clapper" onClick={onStart}>{done ? "오늘 결과 보기" : "오늘의 장 열기"}</button>
        {round && <Source round={round} weeks={`${date(market.weeks[0])} ~ ${date(market.weeks[LAST])}`} />}
      </div>
      <ul className="rules">
        <li><b>AI가 앞에서 부를수록 비싸집니다.</b> 아무도 안 부르면 1,000원입니다.</li>
        <li><b>매주 답안지 한 줄이 샙니다.</b> 이름이 가려진 다음 주 AI 답변을 보고 누군지 맞히세요.</li>
        <li><b>세 종목까지 담고 딱딱이를 치면</b> 한 주가 지나갑니다. 다섯 번이면 끝입니다.</li>
      </ul>
      <button className="chalk-link" onClick={onPractice}>다른 질문으로 연습하기</button>
      <Shelf title="질문 골라서 하기" rounds={market.rounds.filter((r) => r !== round)} />
    </main>
  );
}

function Play({ round, day, onEnd }: { round: Round; day: number | null; onEnd: (history: number[]) => void }) {
  const [week, setWeek] = useState(OPENING);
  const [picked, setPicked] = useState<number[]>([]);
  const [history, setHistory] = useState([SEED]);
  const [full, setFull] = useState(false);
  const news = useRef<HTMLElement>(null);
  const money = history[history.length - 1];
  const tip = round.tips.find((t) => t.week === week + 1);
  const moved = week > OPENING;

  const toggle = (i: number) => {
    if (picked.includes(i)) { setPicked(picked.filter((p) => p !== i)); setFull(false); }
    else if (picked.length < SLOTS) setPicked([...picked, i]);
    else setFull(true);
  };
  const next = () => {
    clap();
    const w = week + 1;
    const h = [...history, settle(money, picked.map((i) => round.stocks[i]), w)];
    if (w === LAST) return onEnd(h);
    setHistory(h);
    setWeek(w);
    setFull(false);
    news.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <main className="play">
      <header className="ticker">
        <div><small>{market.weeks[week].slice(0, 4)}년 {date(market.weeks[week])} 주</small><b>{LAST - week}번 남음</b></div>
        <div className="purse"><small>내 돈</small><b key={week} className={tone(money / SEED - 1)}>{won(money)}</b></div>
      </header>
      <h1 className="ask">“{round.question}”{day === null && <small> 연습</small>}</h1>

      <section ref={news} className="news" aria-live="polite">
        {moved && <News round={round} week={week} picked={picked} before={history[history.length - 2]} now={money} />}
        {tip && <Leak tip={tip} round={round} />}
      </section>

      <p className="hint">{full ? <strong role="alert">세 종목까지만 담을 수 있습니다. 하나를 빼고 고르세요.</strong> : "담을 종목을 누르세요. 다시 누르면 뺍니다."}</p>
      <ol className="board" key={week}>
        <li className="legend" aria-hidden="true"><span>AI별 추천 순서</span>{SHORT.map((s) => <i key={s}>{s}</i>)}</li>
        {round.stocks.map((s, i) => <Row key={s.name} stock={s} week={week} held={picked.includes(i)} onPick={() => toggle(i)} />)}
      </ol>
      <Source round={round} weeks={date(market.weeks[week])} />

      <div className="desk">
        <p>{picked.length ? picked.map((i) => round.stocks[i].name).join(", ") : "담은 종목 없음"}{picked.length < SLOTS && <small> 빈 칸 {SLOTS - picked.length}개는 현금</small>}</p>
        <button className="clapper" onClick={next}>딱! 한 주 넘기기</button>
      </div>
    </main>
  );
}

function Leak({ tip, round }: { tip: Tip; round: Round }) {
  return (
    <figure className="leak">
      <figcaption>유출된 답안지, 다음 주 {market.ais[tip.ai]}</figcaption>
      <blockquote>{tip.text}</blockquote>
      {tip.site && <p>이 답변이 참고한 곳: {tip.site}</p>}
      <Source round={round} weeks={date(market.weeks[tip.week])} />
    </figure>
  );
}

function why(stock: Stock, week: number): string {
  const [r] = reasons(market, stock, week);
  if (!r) return "";
  if (!r.from) return `${r.ai}의 답에 ${r.to}번째로 새로 나왔습니다.`;
  if (!r.to) return `${r.ai}의 답에서 이름이 빠졌습니다.`;
  return `${r.ai}의 답에서 ${r.from}번째에서 ${r.to}번째로 옮겼습니다.`;
}

function News({ round, week, picked, before, now }: { round: Round; week: number; picked: number[]; before: number; now: number }) {
  const order = [...round.stocks].sort((a, b) => change(b, week) - change(a, week));
  const best = order[0], worst = order[order.length - 1];
  const leaked = round.tips.find((t) => t.week === week);
  const mine = now / before - 1;
  return (
    <div className="report">
      <p className="mine">이번 주 내 수익 <b className={tone(mine)}>{signed(mine * 100)}</b></p>
      {leaked && <p>답안지의 주인공은 <b>{round.stocks[leaked.stock].name}</b>. {picked.includes(leaked.stock) ? "맞혔습니다." : "담지 않았습니다."}</p>}
      <p><b className="up">{best.name} {signed(change(best, week) * 100)}</b> {why(best, week)}</p>
      {change(worst, week) < 0 && <p><b className="down">{worst.name} {signed(change(worst, week) * 100)}</b> {why(worst, week)}</p>}
    </div>
  );
}

function Spark({ stock, week }: { stock: Stock; week: number }) {
  const p = Array.from({ length: week + 1 }, (_, w) => price(stock, w));
  const x = (i: number) => 3 + (i / LAST) * 74, y = (v: number) => 27 - ((v - 1000) / 6000) * 24;
  return (
    <svg className="spark" viewBox="0 0 80 30" aria-hidden="true">
      <polyline points={p.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
      <circle cx={x(week)} cy={y(p[week])} r="2.6" />
    </svg>
  );
}

function Row({ stock, week, held, onPick }: { stock: Stock; week: number; held: boolean; onPick: () => void }) {
  const c = change(stock, week);
  return (
    <li>
      <button className="row" aria-pressed={held} onClick={onPick}>
        <span className="name">{stock.name}</span>
        <Spark stock={stock} week={week} />
        <span className="price">{price(stock, week).toLocaleString("ko-KR")}</span>
        <span className={`diff ${tone(c)}`}>{signed(c * 100)}</span>
        <span className="ranks">
          {stock.ranks.map((r, ai) => {
            const now = r[week], was = r[week - 1];
            const t = now === was ? "flat" : !was || (now && now < was) ? "up" : "down";
            return <i key={ai} className={t} aria-label={`${market.ais[ai]} ${now ? `${now}번째` : "언급 없음"}`}>{now || "·"}</i>;
          })}
        </span>
      </button>
    </li>
  );
}

function End({ round, day, history, onPractice }: { round: Round; day: number | null; history: number[]; onPractice: () => void }) {
  const mine = history[history.length - 1];
  const b = useMemo(() => benchmarks(round, market.weeks.length), [round]);
  const [notice, setNotice] = useState("");
  const result = pct(SEED, mine);
  const longest = Math.max(mine, b.market, b.leaders);

  const share = async () => {
    const text = shareText(day, round, history, location.origin + (day === null ? pageOf(round) : BASE));
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setNotice("결과를 복사했습니다. 단톡방에 붙여 넣으세요.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNotice("복사하지 못했습니다. 화면을 캡처해서 보내 주세요.");
    }
  };

  return (
    <main className="end">
      <p className="ask">“{round.question}”</p>
      <h1><span className={tone(result)}>{signed(result)}</span>{title(mine, b)}</h1>
      <p className="lead">100만 원이 {won(mine)}이 되었습니다.</p>
      <ol className="steps" aria-label="주마다 오르내림">
        {history.slice(1).map((v, i) => {
          const c = v / history[i] - 1;
          return <li key={i} className={tone(c)}><small>{date(market.weeks[OPENING + 1 + i])}</small>{signed(c * 100)}</li>;
        })}
      </ol>
      <dl className="rivals">
        <Rival name="나" value={mine} max={longest} me />
        <Rival name="모두 똑같이 담고 묻어 둠" value={b.market} max={longest} />
        <Rival name="매주 제일 비싼 셋" value={b.leaders} max={longest} />
      </dl>
      <p className="best">매주 정답만 골랐다면 {signed(pct(SEED, b.perfect))}였습니다.</p>
      <div className="actions">
        <button className="clapper" onClick={share}>단톡방에 수익률 보내기</button>
        <button className="chalk-link" onClick={onPractice}>다른 질문으로 연습하기</button>
      </div>
      <p className="notice" role="status">{notice}</p>

      <section className="lesson">
        <h2>이 질문, AI한테 한 번만 물어봐도 될까?</h2>
        <Lesson round={round} />
      </section>
      {day !== null && <Countdown />}
    </main>
  );
}

function Lesson({ round }: { round: Round }) {
  const t = useMemo(() => temper(market, round), [round]);
  const again = askAgain(round.question, t.often);
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(again);
      setCopied("복사했습니다. 쓰던 AI에 붙여 넣으세요.");
    } catch {
      setCopied("복사하지 못했습니다. 위 글을 길게 눌러 복사하세요.");
    }
  };
  return (
    <>
      <p className="big">AI가 이번 주에 부른 이름을 다음 주에도 부른 비율은 <b>{Math.round(t.kept * 100)}%</b>였습니다.</p>
      <ul>
        {t.flips.count > 0 && (
          <li>
            <b>{t.flips.name}</b>에서는 맨 먼저 부르는 이름이 {t.flips.firsts.length}주 기록에서 <b>{t.flips.count}번</b> 바뀌었습니다.
            <ol className="firsts">{t.flips.firsts.map((f, i) => <li key={f.week} className={i > 0 && f.name !== t.flips.firsts[i - 1].name ? "new" : undefined}><small>{date(f.week)}</small>{f.name}</li>)}</ol>
          </li>
        )}
        <li>{t.steady.length ? <>언제 물어도 거의 나온 이름은 <b>{t.steady.join(", ")}</b>입니다.</> : <>언제 물어도 나오는 이름은 <b>하나도 없었습니다.</b></>}</li>
        <li>답이 가장 꾸준한 곳은 <b>{t.calm.name}</b>({Math.round(t.calm.kept * 100)}%), 가장 자주 바꾼 곳은 <b>{t.moody.name}</b>({Math.round(t.moody.kept * 100)}%)입니다.</li>
        <li><b>{t.swing.name}</b>의 언급가는 {won(t.swing.low)}에서 {won(t.swing.high)}까지 움직였습니다.</li>
      </ul>
      <Source round={round} weeks={`${date(market.weeks[0])} ~ ${date(market.weeks[LAST])}`} />
      <div className="again">
        <h3>진짜로 고를 거라면 이렇게 다시 물어보세요</h3>
        <p>{market.weeks.length}주 동안 가장 많이 나온 이름 셋을 넣었습니다. 맛이나 품질 순서는 아닙니다.</p>
        <blockquote>{again}</blockquote>
        <button className="clapper" onClick={copy}>이 질문 복사하기</button>
        <p className="notice" role="status">{copied}</p>
      </div>
    </>
  );
}

function Rival({ name, value, max, me }: { name: string; value: number; max: number; me?: boolean }) {
  return (
    <div className={me ? "me" : undefined}>
      <dt>{name}</dt>
      <dd><i style={{ width: `${Math.max(4, (value / max) * 100)}%` }} /><span>{signed(pct(SEED, value))}</span></dd>
    </div>
  );
}

function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const left = 86_400_000 - ((now + 9 * 3_600_000) % 86_400_000);
  return <p className="tomorrow">다음 장은 {Math.floor(left / 3_600_000)}시간 {Math.floor((left / 60_000) % 60)}분 뒤 자정에 열립니다.</p>;
}
