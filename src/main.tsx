import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";

// 미리 만들어 둔 HTML은 검색엔진과 첫 화면용이다. 오늘 날짜와 이 기기의 기록이 필요하므로 새로 그린다.
const roundId = location.pathname.match(/\/q\/([^/]+)/)?.[1];
createRoot(document.getElementById("root")!).render(<App roundId={roundId} now={new Date()} />);
