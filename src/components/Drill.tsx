import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Volume2, X } from "lucide-react";
import { keys, out, playSequence } from "../audio";
import { useLanguage, useT } from "../i18n";
import { chordQuestion, type ChordId } from "../music/chords";
import { answerKey, judgeRhythm, makeQuestion, START_ANSWER, type ExerciseType, type KeyAnswer, type Level, type Question } from "../music/exercises";
import { noteName } from "../music/theory";
import { useApp } from "../state";
import { Keyboard, type KeyboardHandle } from "./Keyboard";
import { StaffFigure } from "./Staff";
import { Button } from "./ui";

/** A run of questions of one kind; the same component for the course and the gym. */
export function Drill({ type, level, n, kinds, roots, questions, onEnd, onAnswer }: { type: ExerciseType | "symbol"; level: Level; n: number; /** Only these chords, and only on these roots. */ kinds?: ChordId[]; roots?: string[]; /** Prepared beforehand, in this order; otherwise they are drawn as they are needed. */ questions?: Question[]; onEnd: (right: number) => void; onAnswer?: (right: boolean) => void }) {
  const t = useT(), lang = useLanguage(), { settings, active } = useApp(), draw = useRef(() => (kinds ? chordQuestion(type as "chord", level, kinds, roots) : makeQuestion(type as ExerciseType, level))), [q, setQ] = useState<Question>(() => questions?.[0] ?? draw.current()), [log, setLog] = useState<boolean[]>([]);
  const [a, setA] = useState<KeyAnswer>(START_ANSWER), [pick, setPick] = useState<number | null>(null), board = useRef<KeyboardHandle>(null), nm = (m: number) => noteName(m, lang, settings.notes);
  const [taps, setTaps] = useState<{ t0: number; on: boolean; beat: number; res: ReturnType<typeof judgeRhythm> | null } | null>(null), hits = useRef<number[]>([]), beatSec = 60 / 76, done = a.done, answered = useRef(false);
  const end = useCallback((right: boolean) => { if (answered.current) return; answered.current = true; setLog((l) => [...l, right]); onAnswer?.(right); }, [onAnswer]);
  const hear = useCallback(() => { if (q.sound) { out.silence(); playSequence(q.sound, 0.55); } }, [q]);
  useEffect(() => { board.current?.clear(); const id = q.sound ? setTimeout(hear, 350) : undefined; return () => clearTimeout(id); }, [q, hear]);
  const next = useCallback(() => {
    if (log.length >= n) { onEnd(log.filter(Boolean).length); return; }
    let x = questions?.[log.length] ?? draw.current(); for (let i = 0; !questions && i < 6 && JSON.stringify(x) === JSON.stringify(q); i++) x = draw.current();
    answered.current = false; hits.current = []; setTaps(null); setPick(null); setA(START_ANSWER); setQ(x);
  }, [log, n, onEnd, q, questions]);
  // Right at the first try: the next question comes by itself, if they want it so.
  useEffect(() => { if (!settings.autoNext || !a.done || !a.right) return; const id = setTimeout(next, 1500); return () => clearTimeout(id); }, [settings.autoNext, a.done, a.right, next]);
  // Rhythm: four beats of notice, then one's own turn, timed with the sound clock.
  const total = (q.rhythm ?? []).reduce((s, x) => s + x, 0);
  const begin = () => { hits.current = []; const t0 = out.now() + 0.2, bars = Math.ceil(total / 4) * 4; for (let k = 0; k < 4 + bars; k++) out.click(t0 + k * beatSec, k % 4 === 0); setTaps({ t0, on: true, beat: -4, res: null }); };
  useEffect(() => {
    if (!taps?.on) return;
    const id = setInterval(() => {
      const b = (out.now() - taps.t0) / beatSec - 4;
      if (b < total + 0.4) { setTaps((x) => (x && x.on ? { ...x, beat: b } : x)); return; }
      const res = judgeRhythm(q.rhythm!, hits.current); out.silence(); setTaps({ ...taps, on: false, beat: b, res }); setA((x) => ({ ...x, done: true, right: res.right })); end(res.right);
    }, 60);
    return () => clearInterval(id);
  }, [taps, total, q, beatSec, end]);
  const tap = useCallback((time: number) => { if (!taps?.on) return; const b = (out.now() - (performance.now() - time) / 1000 - (out.latencyMs + settings.latencyMs) / 1000 - taps.t0) / beatSec - 4; if (b > -0.4) hits.current.push(b); }, [taps, settings.latencyMs, beatSec]);
  // For a microphone: what would be right now.
  useEffect(() => { if (q.choices || q.rhythm || a.done) return; keys.expect(q.pc !== undefined ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((o) => 12 * o + 12 + q.pc!).filter((m) => m > 35 && m < 97) : q.key !== undefined ? [q.key] : q.seq ? [q.seq[a.hits.length]].filter((m) => m !== undefined) : (q.set ?? []).filter((m) => !a.hits.some((h) => (q.loose ? (h - m) % 12 === 0 : h === m))).flatMap((m) => (q.loose ? [m - 12, m, m + 12] : [m])), q.seq ? q.seq.slice(a.hits.length + 1, a.hits.length + 2) : []); return () => keys.expect([]); }, [q, a]);
  useEffect(() => keys.on((e) => {
    if (e.type !== "on") return; active();
    if (q.rhythm) { tap(e.time); return; }
    if (q.choices || a.done) return;
    const b = answerKey(q, a, e.midi); setA(b);
    if (b.bad !== null) board.current?.flash(e.midi, "bad", 600); else for (const h of b.hits) board.current?.set(h, "ok", true);
    if (b.done) { if (!b.right && q.key !== undefined) board.current?.set(q.key, "next", true); if (q.set && b.done) setTimeout(() => playSequence([{ midi: q.set!, at: 0, len: 3 }]), 450); end(b.right); }
  }), [q, a, tap, end, active]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code === "Space" && q.rhythm && taps?.on) { e.preventDefault(); if (!e.repeat) { active(); tap(e.timeStamp); } return; }
      if (e.key === "Enter" && done && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); next(); }
      if (q.choices && !done && /^[1-8]$/.test(e.key) && q.choices[Number(e.key) - 1]) choose(Number(e.key) - 1);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  const choose = (i: number) => { if (done) return; active(); setPick(i); const ok = q.choices![i].ok; setA({ ...START_ANSWER, done: true, right: ok }); if (q.type === "name") playSequence([{ midi: q.note!, at: 0, len: 2 }]); end(ok); };
  const label = (c: NonNullable<Question["choices"]>[number]) => (c.pc !== undefined ? nm(c.pc) : q.type === "quality" ? t(...c.text!).replace(/^./u, (x) => x.toUpperCase()) : t(...c.text!)), fill = (s: string) => s.replace("{n}", q.note !== undefined ? nm(q.note) : "");
  const good = q.choices?.find((c) => c.ok), right = log.filter(Boolean).length;
  const say = !done ? (a.bad !== null ? `${t("Esa era", "That was")} ${nm(a.bad)}. ${t("Prueba otra.", "Try another.")}` : q.seq || q.set ? `${a.hits.length}/${(q.seq ?? q.set)!.length}` : "")
    : a.right ? t("Correcto", "Correct") + (q.staff && q.key !== undefined ? `: ${nm(q.key)}` : "") + "." : q.rhythm ? t("Alguna nota llegó fuera de tiempo o faltó.", "A note was off the beat or missing.") : good ? `${t("Era", "It was")}: ${label(good)}.` : q.key !== undefined || q.pc !== undefined ? `${t("Era", "It was")} ${nm(q.note!)}${a.bad !== null ? `, ${t("y tocaste", "and you played")} ${nm(a.bad)}` : ""}.` : t("Completado, con algún tropiezo.", "Done, with a slip on the way.");
  return (
    <div className="drill" data-type={q.type} data-answer={JSON.stringify({ pc: q.pc, key: q.key, seq: q.seq, set: q.set, rhythm: q.rhythm, choice: q.choices?.findIndex((c) => c.ok) })} data-done={done}>
      <div className="dots" role="img" aria-label={`${log.length} / ${n}, ${right} ${t("aciertos", "right")}`}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < log.length ? (log[i] ? "ok" : "bad") : i === log.length ? "now" : ""} />)}</div>
      <h2>{fill(t(...q.title))}</h2>{q.sub && <p className="muted">{t(...q.sub)}</p>}
      {q.staff && <StaffFigure example={q.staff} label={q.rhythm ? `${t("Ritmo", "Rhythm")}: ${q.rhythm.join(", ")}` : t("Nota en el pentagrama", "Note on the staff")} small={!q.rhythm} />}
      {q.sound && <Button className="hear" onClick={hear}><Volume2 size={19} />{t("Escuchar otra vez", "Listen again")}</Button>}
      {q.rhythm && (taps?.on ? <button type="button" className="tap-pad on" onPointerDown={(e) => { active(); tap(e.timeStamp); }}><b>{taps.beat < -0.35 ? Math.max(1, Math.min(4, Math.floor(taps.beat + 5))) : t("Toca aquí", "Tap here")}</b></button> : <>{taps?.res && <div className="taps">{taps.res.notes.map((ok, i) => <i key={i} className={ok ? "ok" : "bad"}>{ok ? <Check size={14} /> : <X size={14} />}</i>)}</div>}{!done && <Button primary className="big" onClick={begin}>{t("Empezar", "Start")}</Button>}</>)}
      {q.choices && <div className="choices">{q.choices.map((c, i) => <button type="button" key={i} disabled={done} className={done ? (c.ok ? "ok" : pick === i ? "bad" : "") : ""} onClick={() => choose(i)}>{label(c)}</button>)}</div>}
      <div className="drill-foot" aria-live="polite"><p className={done ? (a.right ? "good" : "bad") : a.bad !== null ? "bad" : ""}>{say}</p>{done && <Button primary onClick={next} autoFocus>{log.length >= n ? t("Ver resultado", "See result") : t("Siguiente", "Next")}<ArrowRight size={17} /></Button>}</div>
      {!q.rhythm && (!q.choices || q.mark) && <Keyboard ref={board} low={q.type === "bass" ? 36 : 48} high={q.type === "bass" ? 72 : 84} height={170} names={settings.showNames && !["name", "treble", "bass", "find"].includes(q.type) ? "all" : "none"} style={settings.notes} marked={q.mark && Object.fromEntries(q.mark.map((m) => [m, q.type === "name" ? (done ? nm(m) : "?") : nm(m)]))} />}
    </div>
  );
}
