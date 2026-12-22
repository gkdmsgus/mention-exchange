import { Fragment, useEffect, useMemo, useRef, useState } from "react";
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
      <button className="go" onClick={onStart}>이 질문으로 한 판 하기</button>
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
      <p className="lead">다음 주에 AI가 더 많이 부를 이름을 맞혀 100만 원을 굴려 보세요. AI 6곳의 진짜 답변 기록으로 하는 3분 게임입니다.</p>
      <div className="slate">
        <span>{round ? `${day + 1}일째 장` : "오늘의 장"}</span>
        <strong>{round ? `“${round.question}”` : "자정마다 새 질문이 하나 열립니다"}</strong>
        <button className="go" onClick={onStart}>{done ? "오늘 결과 보기" : "오늘의 장 열기"}</button>
        {round && <Source round={round} weeks={`${date(market.weeks[0])} ~ ${date(market.weeks[LAST])}`} />}
      </div>
      <ol className="rules">
        <li><b>힌트를 읽습니다.</b> 다음 주 AI 답에서 이름만 가린 한 줄입니다.</li>
        <li><b>오를 종목을 세 개까지 담습니다.</b> AI가 많이, 앞에서 부를수록 비싸집니다.</li>
        <li><b>한 주를 넘깁니다.</b> 다섯 번 넘기면 끝입니다.</li>
      </ol>
      <button className="link" onClick={onPractice}>다른 질문으로 연습하기</button>
      <Shelf title="질문 골라서 하기" rounds={market.rounds.filter((r) => r !== round)} />
    </main>
  );
}

function Play({ round, day, onEnd }: { round: Round; day: number | null; onEnd: (history: number[]) => void }) {
  const [week, setWeek] = useState(OPENING);
  const [picked, setPicked] = useState<number[]>([]);
  const [history, setHistory] = useState([SEED]);
  const [full, setFull] = useState(false);
  const [detail, setDetail] = useState(false);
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

  const turn = week - OPENING, turns = LAST - OPENING;
  return (
    <main className="play">
      <header className="ticker">
        <div><b>{turns}주 중 {turn + 1}주째</b><ol className="pips" aria-hidden="true">{Array.from({ length: turns }, (_, i) => {
          const c = i < turn ? history[i + 1] / history[i] - 1 : 0;
          return <li key={i} className={i < turn ? tone(c) : i === turn ? "now" : undefined} />;
        })}</ol></div>
        <div className="purse"><small>내 돈</small><b key={week}>{won(money)}</b></div>
      </header>
      <h1 className="ask">“{round.question}”{day === null && <small> 연습</small>}</h1>

      <section ref={news} className="news" aria-live="polite">
        {moved && <News round={round} week={week} picked={picked} before={history[history.length - 2]} now={money} />}
        {tip && <Leak tip={tip} round={round} />}
      </section>

      <div className="listhead">
        <h2>다음 주에 오를 종목을 고르세요</h2>
        <p>{full ? <strong role="alert">세 개까지만 담을 수 있습니다. 하나를 빼고 고르세요.</strong> : "세 개까지 담습니다. AI가 더 많이, 더 앞에서 부르면 오릅니다."}</p>
        <button className="link" aria-pressed={detail} onClick={() => setDetail(!detail)}>{detail ? "AI별 순서 접기" : "AI별 순서 펼치기"}</button>
      </div>
      <ol className="board" key={week}>
        {round.stocks.map((s, i) => <Row key={s.name} stock={s} week={week} held={picked.includes(i)} detail={detail} onPick={() => toggle(i)} />)}
      </ol>
      <Source round={round} weeks={date(market.weeks[week])} />

      <div className="desk">
        <ul aria-label="담은 종목">{Array.from({ length: SLOTS }, (_, n) => {
          const i = picked[n];
          return <li key={n} className={i === undefined ? undefined : "full"}>{i === undefined ? "빈 칸" : round.stocks[i].name}</li>;
        })}</ul>
        <button className="go" onClick={next}>{turn + 1 === turns ? "마지막 주 결과 보기" : "다음 주로 넘기기"}</button>
      </div>
    </main>
  );
}

function Leak({ tip, round }: { tip: Tip; round: Round }) {
  return (
    <figure className="leak">
      <figcaption>힌트. 다음 주에 {market.ais[tip.ai]}가 할 말</figcaption>
      <blockquote>{tip.text.split("■■■").map((s, i) => <Fragment key={i}>{i > 0 && <>{"\u2060"}<span className="blank" role="img" aria-label="가려진 이름">누구?</span>{"\u2060"}</>}{s}</Fragment>)}</blockquote>
      {tip.site && <p>이 답이 참고한 곳: {tip.site}</p>}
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
      <p className={`mine ${tone(mine)}`}><small>지난 한 주 내 수익</small><b>{signed(mine * 100)}</b></p>
      {leaked && <p>힌트의 주인공은 <b>{round.stocks[leaked.stock].name}</b>였습니다. {picked.includes(leaked.stock) ? "맞혔습니다." : "담지 않았습니다."}</p>}
      <p>가장 오름 <b className="up">{best.name} {signed(change(best, week) * 100)}</b><br />{why(best, week)}</p>
      {change(worst, week) < 0 && <p>가장 내림 <b className="down">{worst.name} {signed(change(worst, week) * 100)}</b><br />{why(worst, week)}</p>}
    </div>
  );
}

function Spark({ stock, week }: { stock: Stock; week: number }) {
  const p = Array.from({ length: week + 1 }, (_, w) => price(stock, w));
  // 종목마다 자기 값의 폭에 맞춘다. 거의 안 움직였으면 납작하게 둔다
  const low = Math.min(...p), span = Math.max(600, Math.max(...p) - low), mid = (Math.max(...p) + low) / 2;
  const x = (i: number) => 4 + (i / week) * 72, y = (v: number) => 15 - ((v - mid) / span) * 22;
  return (
    <svg className="spark" viewBox="0 0 80 30" aria-hidden="true">
      <polyline points={p.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
      <circle cx={x(week)} cy={y(p[week])} r="3.4" />
    </svg>
  );
}

function Row({ stock, week, held, detail, onPick }: { stock: Stock; week: number; held: boolean; detail: boolean; onPick: () => void }) {
  const c = change(stock, week);
  const calls = stock.ranks.filter((r) => r[week]).length, firsts = stock.ranks.filter((r) => r[week] === 1).length;
  return (
    <li>
      <button className={`row ${tone(c)}`} aria-pressed={held} onClick={onPick}>
        <span className="box" aria-hidden="true" />
        <span className="name"><b>{stock.name}</b><small>{!calls ? "아무도 안 부름" : firsts === calls ? `AI ${calls}곳이 맨 먼저` : `AI ${calls}곳${firsts ? `, ${firsts}곳은 맨 먼저` : ""}`}</small></span>
        <Spark stock={stock} week={week} />
        <span className="price"><b>{price(stock, week).toLocaleString("ko-KR")}원</b><i className="diff">{signed(c * 100)}</i></span>
        {detail && <span className="ranks">
          {stock.ranks.map((r, ai) => {
            const now = r[week], was = r[week - 1];
            const t = now === was ? "flat" : !was || (now && now < was) ? "up" : "down";
            return <span key={ai}>{SHORT[ai]} <i className={t}>{now ? `${now}번째` : "없음"}</i></span>;
          })}
        </span>}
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
        <button className="go" onClick={share}>단톡방에 수익률 보내기</button>
        <button className="link" onClick={onPractice}>다른 질문으로 연습하기</button>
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
        <button className="go" onClick={copy}>이 질문 복사하기</button>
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
