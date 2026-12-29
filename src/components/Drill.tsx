import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Volume2, X } from "lucide-react";
import { keys, out, playSequence } from "../audio";
import { useLanguage, useT } from "../i18n";
import { sawKey } from "../octaves";
import { chordQuestion, type ChordId } from "../music/chords";
import { answerKey, judgeRhythm, makeQuestion, START_ANSWER, type ExerciseType, type KeyAnswer, type Level, type Question } from "../music/exercises";
import { cue, FREE, named as nameOf, way } from "../music/coach";
import type { Text } from "../music/lesson";
import { cardQuestion, Deck, type Card } from "../music/reading";
import { noteName } from "../music/theory";
import { mayInterrupt, useTell, voice } from "../voice";
import { useApp } from "../state";
import { useChoiceKeys } from "../choices";
import { useKeyStart } from "../practice";
import { Board } from "./Board";
import type { KeyboardHandle } from "./Keyboard";
import { StaffFigure } from "./Staff";
import { Button } from "./ui";

/** The keys that would be right now. */
const wantedOf = (q: Question, a: KeyAnswer): number[] => (q.pc !== undefined ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((o) => 12 * o + 12 + q.pc!).filter((m) => m > 35 && m < 97) : q.key !== undefined ? [q.key] : q.seq ? [q.seq[a.hits.length]].filter((m) => m !== undefined) : (q.set ?? []).filter((m) => !a.hits.some((h) => (q.loose ? (h - m) % 12 === 0 : h === m))).flatMap((m) => (q.loose ? [m - 12, m, m + 12] : [m])));
/** A run of questions of one kind; the same component for the course and the gym. A question stays until it is answered well, and counts as right only at the first try. */
export function Drill({ type, level, n, kinds, roots, card, notes: pool, questions, onEnd, onAnswer }: { type: ExerciseType | "symbol"; level: Level; n: number; /** Only these chords, and only on these roots. */ kinds?: ChordId[]; roots?: string[]; /** A run of cards with only these notes. */ card?: Card; notes?: string; /** Prepared beforehand, in this order; otherwise they are drawn as they are needed. */ questions?: Question[]; onEnd: (right: number) => void; onAnswer?: (right: boolean) => void }) {
  const t = useT(), lang = useLanguage(), { settings, active } = useApp(), among = useRef((pool ?? "").split(" ").filter(Boolean)), deck = useRef<Deck | null>(null), draw = useRef(() => (card && among.current.length ? cardQuestion(card, (deck.current ??= new Deck(among.current)).next(), among.current, type === "bass" ? true : type === "treble" ? false : undefined) : kinds ? chordQuestion(type as "chord", level, kinds, roots) : makeQuestion(type as ExerciseType, level))), [q, setQ] = useState<Question>(() => questions?.[0] ?? draw.current()), [log, setLog] = useState<boolean[]>([]);
  const [a, setA] = useState<KeyAnswer>(START_ANSWER), [picks, setPicks] = useState<number[]>([]), [misses, setMisses] = useState(0), board = useRef<KeyboardHandle>(null), nm = (m: number) => noteName(m, lang, settings.notes);
  const [taps, setTaps] = useState<{ t0: number; on: boolean; beat: number; res: ReturnType<typeof judgeRhythm> | null } | null>(null), hits = useRef<number[]>([]), beatSec = 60 / 76, done = a.done, answered = useRef(false);
  const end = useCallback((right: boolean) => { if (answered.current) return; answered.current = true; setLog((l) => [...l, right]); onAnswer?.(right); }, [onAnswer]);
  const miss = useCallback(() => { setMisses((x) => x + 1); deck.current?.missed(); end(false); }, [end]);
  // What is said of each answer. Of those that come out right one after another, only some aloud.
  const tell = useTell(), [word, setWord] = useState<Text | null>(null), run = useRef(0);
  const well = useCallback((clean: boolean) => { const x = cue(clean ? "right" : "fixed"); setWord(x); if (!clean) run.current = 0; if (!q.set && run.current++ % 3 === 0) tell([x], 300); }, [q, tell]);
  const slip = useCallback((x: Text | null, first?: Text) => { run.current = 0; setWord(x); if (mayInterrupt()) tell([first, x], 200); }, [tell]);
  useEffect(() => () => voice.stop(), []);
  const hear = useCallback(() => { if (q.sound) { out.silence(); playSequence(q.sound, 0.55); } }, [q]);
  useEffect(() => { board.current?.clear(); const id = q.sound ? setTimeout(hear, 350) : undefined; return () => clearTimeout(id); }, [q, hear]);
  const next = useCallback(() => {
    if (log.length >= n) { onEnd(log.filter(Boolean).length); return; }
    let x = questions?.[log.length] ?? draw.current(); for (let i = 0; !questions && !card && i < 6 && JSON.stringify(x) === JSON.stringify(q); i++) x = draw.current();
    answered.current = false; hits.current = []; setWord(null); setTaps(null); setPicks([]); setMisses(0); setA(START_ANSWER); setQ(x);
  }, [log, n, onEnd, q, questions, card]);
  // A slip in the middle of a scale or a chord is told at the end; the others were already put right.
  const good = done && (a.right || !(q.seq || q.set));
  // Answered well: the next question comes by itself, if they want it so.
  useEffect(() => { if (!settings.autoNext || !good) return; const id = setTimeout(next, 1500); return () => clearTimeout(id); }, [settings.autoNext, good, next]);
  // Rhythm: four beats of notice, then one's own turn, timed with the sound clock.
  const total = (q.rhythm ?? []).reduce((s, x) => s + x, 0);
  const begin = () => { hits.current = []; const t0 = out.now() + 0.2, bars = Math.ceil(total / 4) * 4; for (let k = 0; k < 4 + bars; k++) out.click(t0 + k * beatSec, k % 4 === 0); setTaps({ t0, on: true, beat: -4, res: null }); };
  useEffect(() => {
    if (!taps?.on) return;
    const id = setInterval(() => {
      const b = (out.now() - taps.t0) / beatSec - 4;
      if (b < total + 0.4) { setTaps((x) => (x && x.on ? { ...x, beat: b } : x)); return; }
      const res = judgeRhythm(q.rhythm!, hits.current); out.silence(); setTaps({ ...taps, on: false, beat: b, res }); if (!res.right) { miss(); slip(FREE.rhythm); return; } well(misses === 0); setA((x) => ({ ...x, done: true, right: misses === 0 })); end(misses === 0);
    }, 60);
    return () => clearInterval(id);
  }, [taps, total, q, beatSec, end, miss, misses, slip, well]);
  const tap = useCallback((time: number) => { if (!taps?.on) return; const b = (out.now() - (performance.now() - time) / 1000 - (out.latencyMs + settings.latencyMs) / 1000 - taps.t0) / beatSec - 4; if (b > -0.4) hits.current.push(b); }, [taps, settings.latencyMs, beatSec]);
  // For a microphone: what would be right now.
  useEffect(() => { if (q.choices || q.rhythm || a.done) return; keys.expect(wantedOf(q, a), q.seq ? q.seq.slice(a.hits.length + 1, a.hits.length + 2) : []); return () => keys.expect([]); }, [q, a]);
  useEffect(() => keys.on((e) => {
    if (e.type !== "on") return; active();
    if (q.rhythm) { tap(e.time); return; }
    if (q.choices || a.done) return;
    sawKey(e, wantedOf(q, a)); const b = answerKey(q, a, e.midi); setA(b); if (b.bad !== null) slip(way(e.midi, wantedOf(q, a)), nameOf(e.midi)); else if (b.done) well(b.right && misses === 0);
    if (b.bad !== null) board.current?.flash(e.midi, "bad", 600); else for (const h of b.hits) board.current?.set(h, "ok", true);
    if (b.bad !== null && !q.seq && !q.set) { miss(); if (misses > 0) board.current?.set(q.note ?? q.key!, "next", true); }
    if (b.done) { board.current?.clear("next"); if (q.set && b.done) setTimeout(() => playSequence([{ midi: q.set!, at: 0, len: 3 }]), 450); end(b.right); }
  }), [q, a, tap, end, active, miss, misses, slip, well]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === "Space" && q.rhythm && taps?.on) { e.preventDefault(); if (!e.repeat) { active(); tap(e.timeStamp); } return; }
      if (done && ((e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) || (e.key === "ArrowRight" && !e.repeat && !(e.target as HTMLElement).closest?.("input,textarea,select,.keyboard")))) { e.preventDefault(); next(); }
      if (q.choices && !done && /^[1-8]$/.test(e.key) && q.choices[Number(e.key) - 1]) choose(Number(e.key) - 1);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const choose = (i: number) => { if (done || picks.includes(i)) return; active(); setPicks((x) => [...x, i]); if (!q.choices![i].ok) { miss(); slip(cue(q.sound ? "listen" : "no")); return; } well(misses === 0); setA({ ...START_ANSWER, done: true, right: misses === 0 }); if (q.type === "name" || (q.staff && q.note !== undefined)) playSequence([{ midi: q.note!, at: 0, len: 2 }]); end(misses === 0); };
  const onKey = useChoiceKeys(q, q.choices?.length ?? 0, Boolean(q.choices) && !done, choose, undefined, q.choices?.every((c) => c.pc !== undefined) ? q.choices.map((c) => c.pc!) : undefined);
  useKeyStart(Boolean(q.rhythm) && !taps?.on && !done, begin, misses ? 1500 : 400);
  const label = (c: NonNullable<Question["choices"]>[number]) => (c.pc !== undefined ? nm(c.pc) : q.type === "quality" ? t(...c.text!).replace(/^./u, (x) => x.toUpperCase()) : t(...c.text!)), fill = (s: string) => s.replace("{n}", q.note !== undefined ? nm(q.note) : "");
  const named = q.staff && misses < 2 ? "" : ` ${t("Busca", "Look for")} ${nm(q.note ?? q.key ?? 60)}.`, right = log.filter(Boolean).length;
  const say = done ? (!good ? t("Completado, con algún tropiezo.", "Done, with a slip on the way.") : word ? `${q.staff && q.key !== undefined ? `${nm(q.key).replace(/^./u, (x) => x.toUpperCase())}. ` : ""}${t(...word)}` : t("Ahora sí.", "That’s it now."))
    : q.seq || q.set ? (a.bad !== null ? `${t("Esa era", "That was")} ${nm(a.bad)}. ${word ? t(...word) : t("Prueba otra.", "Try another.")}` : `${a.hits.length}/${(q.seq ?? q.set)!.length}`)
      : !misses || taps?.on ? "" : q.rhythm ? t(...FREE.rhythm) : q.choices ? (word ? t(...word) : "")
        : a.bad !== null ? `${t("Esa era", "That was")} ${nm(a.bad)}.${named || (word ? ` ${t(...word)}` : "")}` : "";
  // Whole octaves, so that where the keyboard begins and ends does not give the answer away.
  const asked = q.seq ?? q.set ?? (q.note ?? q.key) ?? null, notes = asked === null ? (q.pc !== undefined ? [60, 71] : undefined) : [asked].flat(), need = notes && [Math.floor(Math.min(...notes) / 12) * 12, Math.floor(Math.max(...notes) / 12) * 12 + 11];
  return (
    <div className="drill" data-type={q.type} data-answer={JSON.stringify({ pc: q.pc, key: q.key, seq: q.seq, set: q.set, rhythm: q.rhythm, choice: q.choices?.findIndex((c) => c.ok) })} data-done={done}>
      <div className="drill-head"><div className="dots" role="img" aria-label={`${log.length} / ${n}, ${right} ${t("aciertos", "right")}`}>{Array.from({ length: n }, (_, i) => <i key={i} className={`${i < log.length ? (log[i] ? "ok" : "bad") : ""} ${i === (misses || done ? log.length - 1 : log.length) ? "now" : ""}`} />)}</div>
      <h2>{fill(t(...q.title))}</h2>{q.sub && <p className="muted">{t(...q.sub)}</p>}</div>
      {q.staff && <StaffFigure example={q.staff} label={q.rhythm ? `${t("Ritmo", "Rhythm")}: ${q.rhythm.join(", ")}` : t("Nota en el pentagrama", "Note on the staff")} small={!q.rhythm} />}
      {q.sound && <Button className="hear" onClick={hear}><Volume2 size={19} />{t("Escuchar otra vez", "Listen again")}</Button>}
      {q.rhythm && (taps?.on ? <button type="button" className="tap-pad on" onPointerDown={(e) => { active(); tap(e.timeStamp); }}><b>{taps.beat < -0.35 ? Math.max(1, Math.min(4, Math.floor(taps.beat + 5))) : t("Toca aquí", "Tap here")}</b></button> : <>{taps?.res && <div className="taps">{taps.res.notes.map((ok, i) => <i key={i} className={ok ? "ok" : "bad"}>{ok ? <Check size={14} /> : <X size={14} />}</i>)}</div>}{!done && <Button primary className="big" onClick={begin}>{misses ? t("Repetir", "Try again") : t("Empezar", "Start")}</Button>}</>)}
      {q.choices && <div className="choices">{q.choices.map((c, i) => <button type="button" key={i} data-key={onKey(i)} disabled={done || picks.includes(i)} className={picks.includes(i) ? (c.ok ? "ok" : "bad") : ""} onClick={() => choose(i)}>{label(c)}</button>)}</div>}
      <div className="drill-foot" aria-live="polite"><p className={done ? (good ? "good" : "bad") : a.bad !== null || misses ? "bad" : ""}>{say}</p>{done && <Button primary onClick={next} autoFocus>{log.length >= n ? t("Ver resultado", "See result") : t("Siguiente", "Next")}<ArrowRight size={17} /></Button>}{!done && q.rhythm && misses > 2 && !taps?.on && <Button onClick={next}>{t("Seguir con el siguiente", "Go on to the next one")}<ArrowRight size={17} /></Button>}</div>
      {!q.rhythm && (!q.choices || q.mark) && <Board ref={board} need={need} low={q.type === "bass" ? 36 : 48} high={q.type === "bass" ? 72 : 84} height={170} names={settings.showNames && !["name", "treble", "bass", "find"].includes(q.type) ? "all" : "none"} style={settings.notes} marked={q.mark && Object.fromEntries(q.mark.map((m) => [m, q.type === "name" ? (done ? nm(m) : "?") : nm(m)]))} />}
    </div>
  );
}
