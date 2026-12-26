import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { localTodayDate } from "@/lib/dateUtils";
import { MEMBER_ROLE_LABELS, type MemberRole } from "@/types/common";

// Capture elapsed time only. Never retain the events or their targets.
function startClock() {
  let elapsed = 0;
  let since: number | null = performance.now();
  const read = () => elapsed + (since === null ? 0 : Math.min(60_000, performance.now() - since));
  const transition = () => {
    elapsed = read();
    since = document.hidden || !document.hasFocus() ? null : performance.now();
  };
  const events = ["pointerdown", "keydown", "wheel", "focus", "blur", "visibilitychange"];
  const controller = new AbortController();
  for (const name of events) window.addEventListener(name, transition, { passive: true, signal: controller.signal });
  return { read, stop: () => controller.abort() };
}

type Clock = ReturnType<typeof startClock>;
const Timing = createContext<{ clock: Clock | null; start: () => void; stop: () => void } | null>(null);

// The timer survives navigation to other records. Switching identity retires the provider.
export function TimingProvider({ children }: { children: ReactNode }) {
  const [clock, setClock] = useState<Clock | null>(null);
  useEffect(() => () => clock?.stop(), [clock]);
  return <Timing.Provider value={{ clock, start: () => setClock(startClock()), stop: () => setClock(null) }}>
    {children}
  </Timing.Provider>;
}

const outcomes = ["Done", "Blocked", "Repeated entry", "Corrected suggestion", "Missed blocker"];
type Day = { date: string; minutes: number; outcomes: string[] };

function readDays(key: string): Day[] {
  const days: Day[] = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(days) || days.some(day => !day || typeof day.date !== "string" ||
    !Number.isFinite(day.minutes) || day.minutes < 0 || !Array.isArray(day.outcomes) ||
    day.outcomes.some(value => !outcomes.includes(value)))) throw Error("Invalid local measurement");
  return days;
}

function duration(minutes: number) {
  const seconds = Math.round(minutes * 60);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function History({ days }: { days: Day[] }) {
  const values = days.map(day => day.minutes).sort((a, b) => a - b);
  const n = values.length;
  const median = (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2;
  return <>
    <p>{n} measured {n === 1 ? "day" : "days"} · Median {duration(median)} · P90 {duration(values[Math.ceil(n * .9) - 1])}</p>
    <p>{values.filter(m => m <= 5).length}/{n} within 5 min · {values.filter(m => m <= 10).length}/{n} within 10 min</p>
    <details>
      <summary>Daily outcomes</summary>
      <ul>{days.map(day => <li key={day.date}>{day.date} · {duration(day.minutes)} · {day.outcomes.join(", ")}</li>)}</ul>
    </details>
  </>;
}

export function WorkflowTiming({ memberId, role }: { memberId: string; role: MemberRole }) {
  const timer = useContext(Timing);
  const clock = timer?.clock;
  const [open, setOpen] = useState(!!clock);
  const key = `meco.workflow-timing.v1:${memberId}:${role}`;
  const [error, setError] = useState(false);
  const [days, setDays] = useState<Day[]>([]);
  const [minutes, setMinutes] = useState(0);
  useEffect(() => {
    try { setDays(readDays(key)); }
    catch { setError(true); }
  }, [key]);
  useEffect(() => {
    if (!clock) return;
    const tick = () => setMinutes(clock.read() / 60_000);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [clock]);
  if (!timer) return null;
  const finish = (outcome: string) => {
    if (!clock) return;
    try {
      const today = localTodayDate(new Date());
      const previous = readDays(key);
      const day = previous.find(row => row.date === today) ?? { date: today, minutes: 0, outcomes: [] };
      day.minutes += clock.read() / 60_000;
      day.outcomes.push(outcome);
      const next = [day, ...previous.filter(row => row.date !== today)].slice(0, 90);
      localStorage.setItem(key, JSON.stringify(next));
      setDays(next);
      setError(false);
      timer.stop();
    } catch { setError(true); }
  };
  return <details className="home-timing" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Check-in timing · {clock ? duration(minutes) : MEMBER_ROLE_LABELS[role]}</summary>
    <p>Opt in for this check-in. Return to Today to finish. Timing pauses outside this tab and after 60 seconds idle. Only dates, times and outcomes stay in this browser for this member and role.</p>
    {clock ? <div className="checkbox-row">
      {outcomes.map(outcome => <button key={outcome} type="button" className="secondary-action" onClick={() => finish(outcome)}>Finish · {outcome}</button>)}
      <button className="secondary-action" type="button" onClick={timer.stop}>Discard timing</button>
    </div> : <button type="button" className="secondary-action" onClick={timer.start}>Start timing</button>}
    {days.length > 0 && <History days={days} />}
    {error && <p role="alert">Could not access timing history. Check browser storage or reset the saved measurements.</p>}
    {(days.length > 0 || error) && <button type="button" className="secondary-action" onClick={() => {
      if (!window.confirm("Delete this member’s local timing history for this role?")) return;
      try { localStorage.removeItem(key); setDays([]); setError(false); }
      catch { setError(true); }
    }}>Reset timing history</button>}
  </details>;
}
