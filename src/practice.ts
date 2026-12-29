/** Joins a practice session to the window: keys in, marks on the page and lights on the keyboard out. */
import { HANDHELD } from "./device";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { keys, out, synth } from "./audio";
import { useMic } from "./mic";
import { sawKey } from "./octaves";
import { PracticeSession, type SessionOptions } from "./engine/session";
import type { ScoreModel, ScoreNote } from "./engine/model";
import { following, soundingAt } from "./following";
import type { JudgeEvent, NoteState, PracticeResult } from "./engine/practice";
import type { Sheet } from "./engine/sheet";
import type { KeyboardHandle } from "./components/Keyboard";
import type { FallingHandle } from "./components/FallingNotes";
import { useApp } from "./state";

export interface PracticeHooks { onPass?: (r: PracticeResult, last: boolean, notes: number[]) => void; onJudge?: (e: JudgeEvent) => void }
/** The notes of the next few seconds, in order. */
const soonOf = (model: ScoreModel, next: readonly { ms: number }[]) => (next.length ? model.notes.filter((n) => n.ms >= next[0].ms && n.ms < next[0].ms + 2600).map((n) => n.midi) : []);
interface Parts { sheet: RefObject<Sheet | null>; board: RefObject<KeyboardHandle | null>; falling?: RefObject<FallingHandle | null>; /** One staff alone, and it is for the left hand: its keys light up in the colour of the left. */ left?: boolean; /** Nothing says what comes next: neither the keys nor the page. */ dark?: boolean; /** The page says what comes next, but the keys do not. */ dim?: boolean; /** Where the example has got to while it is heard. */ hearing?: (model: ScoreModel) => number | null }
export interface Live { running: boolean; active: boolean; count: number; hit: number; wrong: number; streak: number; speed: number; bar: number; last: JudgeEvent | null }
const REST: Live = { running: false, active: false, count: 0, hit: 0, wrong: 0, streak: 0, speed: 1, bar: 0, last: null };

export function usePractice(model: ScoreModel | null, asked: Partial<SessionOptions>, parts: Parts, hooks: PracticeHooks, tap = false) {
  const heard = useMic().on, options: Partial<SessionOptions> = { ...asked, graceMs: heard ? 200 : 0 };
  const { settings, active } = useApp(), [live, setLive] = useState<Live>(REST), session = useRef<PracticeSession | null>(null);
  const cb = useRef(hooks), opts = useRef(options), shown = useRef(new Map<ScoreNote, NoteState>()); cb.current = hooks; opts.current = options;
  const latency = useCallback(() => settings.latencyMs + (opts.current.mode === "wait" ? 0 : out.latencyMs), [settings.latencyMs]);
  const hearing = useRef(parts.hearing); hearing.current = parts.hearing; const dark = useRef(false); dark.current = Boolean(parts.dark); const dim = useRef(false); dim.current = Boolean(parts.dim);
  const lat = useRef(latency); lat.current = latency; const fing = useRef(true); fing.current = settings.fingers !== "off";
  useEffect(() => {
    if (!model) return;
    const clear = () => { shown.current.clear(); parts.sheet.current?.clear(); parts.board.current?.clear(); };
    let hit = 0, wrong = 0, streak = 0, last: JudgeEvent | null = null, bar = 0, stale = true;
    const s = new PracticeSession(model, out, { ...opts.current, latencyMs: lat.current() }, {
      onJudge(e) {
        last = e;
        if (e.note) { shown.current.set(e.note, e.state); parts.sheet.current?.mark(e.note.id, e.state); }
        if (e.state === "wrong") { wrong++; streak = 0; parts.board.current?.flash(e.midi, "bad", 420); } else if (e.loose) { streak = 0; parts.board.current?.flash(e.midi, "ok", 420); } else if (e.state !== "pending") { hit++; streak++; parts.board.current?.flash(e.midi, "ok", 420); }
        cb.current.onJudge?.(e); push();
      },
      onMissed(n) { streak = 0; for (const x of n) { if (shown.current.has(x)) continue; /* Its key was pressed, too soon. */ shown.current.set(x, "missed"); parts.sheet.current?.mark(x.id, "missed"); } push(); },
      onPass(r, end, notes) { cb.current.onPass?.(r, end, notes); if (!end) { clear(); hit = wrong = streak = 0; } push(); },
      onSpeed() { push(); },
      // Stopped, not paused: the next pass counts from nothing.
      onState() { if (!s.active) stale = true; else if (stale) { stale = false; hit = wrong = streak = 0; last = null; } push(); },
    });
    const push = () => setLive({ running: s.running, active: s.active, count: s.player.countdown, hit, wrong, streak, speed: s.options.speed, bar, last });
    (window as { __probe?: (s: PracticeSession) => void }).__probe?.(s); // Only the simulated pupil of the tests listens here.
    session.current = s; s.target = Math.max(1, s.options.speed); push();
    let raf = 0, count = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop); s.frame();
      const ear = s.hearing; keys.expect(ear.now, ear.soon); out.hush = s.running && s.options.mode !== "listen";
      const wait = s.options.mode === "wait", pos = s.position;
      if (s.running) active();
      // What is heard before playing has the line, until the first note is played.
      const heardAt = s.judge && (!wait || s.judge.stepIndex > 0) ? null : hearing.current?.(model) ?? null;
      parts.sheet.current?.place(heardAt ?? (wait ? pos : Math.max(s.player.startMs, Math.min(pos, s.player.endMs - 1))), !wait || heardAt !== null); const next = heardAt !== null ? soundingAt(model, heardAt) : dark.current && s.options.mode !== "listen" ? [] : s.next, light = (n: typeof next) => parts.board.current?.guide(parts.left ? n.map((x) => ({ ...x, hand: "L" as const })) : n, fing.current, HANDHELD ? soonOf(model, n) : undefined); parts.sheet.current?.next(next.map((n) => n.id));
      parts.falling?.current?.draw(pos, (n) => shown.current.get(n), (n) => s.options.mode === "listen" || s.options.hands.includes(n.hand), fing.current);
      if (s.options.mode === "listen") { light(s.running ? soundingAt(model, pos) : []); } else light(dim.current && heardAt === null ? [] : next);
      const c = s.player.countdown; let b = 0; for (const m of model.measures) { if (m.ms > pos + 1) break; b = m.written; }
      if (c !== count || b !== bar) { count = c; bar = b; push(); }
    };
    raf = requestAnimationFrame(loop);
    const off = keys.on((e) => {
      if (e.type === "off") s.noteOff(e.midi, Math.max(0, Math.min(250, performance.now() - e.time)));
      if (e.type !== "on" || !s.running) return;
      active();
      // In the first beats of the count-in nothing is due yet: it is the key that started it, or a finger finding its place.
      if (s.player.countdown > 1) return;
      const age = Math.max(0, Math.min(e.source === "mic" ? 420 : 250, performance.now() - e.time));
      sawKey(e, s.next.map((n) => n.midi));
      s.noteOn(tap ? nearest(s, e.midi, age) : e.midi, e.vel, age);
    }), offPedal = keys.onPedal((down, time) => s.pedal(down, Math.max(0, performance.now() - time)));
    return () => { cancelAnimationFrame(raf); keys.expect([]); out.hush = false; off(); offPedal(); s.dispose(); session.current = null; shown.current.clear(); setLive(REST); }; // eslint-disable-line react-hooks/exhaustive-deps
  }, [model, tap, active]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = JSON.stringify(options), sent = useRef<Partial<SessionOptions>>(options);
  useEffect(() => {
    // Only what changed: the tempo may have moved by itself and must not jump back when the metronome is switched on.
    const s = session.current, was = sent.current, now = opts.current; sent.current = now; if (!s) return;
    const diff = Object.fromEntries((Object.keys(now) as (keyof SessionOptions)[]).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(was[k])).map((k) => [k, now[k]])) as Partial<SessionOptions>;
    if (["mode", "hands", "range"].some((k) => k in diff)) { shown.current.clear(); parts.sheet.current?.clear(); parts.board.current?.clear(); }
    if (now.speed !== undefined) s.target = Math.max(1, now.speed);
    s.set({ ...diff, latencyMs: lat.current() });
  }, [key, latency]); // eslint-disable-line react-hooks/exhaustive-deps
  const wipe = useCallback(() => { shown.current.clear(); parts.sheet.current?.clear(); parts.board.current?.clear(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const start = useCallback(async () => { const s = session.current; if (!s || s.running) return; await synth.resume(); if (!s.active) wipe(); s.options.latencyMs = lat.current(); s.options.hasPedal = keys.hasPedal; s.start(); }, [wipe]);
  return useMemo(() => ({ live, session, start, wipe, pause: () => session.current?.pause(), toggle: () => (session.current?.running ? session.current.pause() : void start()), reset: () => { session.current?.reset(); wipe(); }, finish: () => session.current?.finish() ?? null, skip: () => session.current?.skip(),
    /** After a new layout the marks are put back. */
    repaint: () => { for (const [n, st] of shown.current) parts.sheet.current?.mark(n.id, st); } }), [live, start, wipe]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Any key begins what is waiting to begin. `calm` leaves time for the last notes of the try before, which are not a new start. */
export function useKeyStart(ready: boolean, start: () => void, calm = 400) {
  const go = useRef(start); go.current = start;
  useEffect(() => {
    if (!ready) return; const since = performance.now();
    return keys.on((e) => { if (e.type !== "on" || performance.now() - since < calm || (e.source === "mic" && following.on) || document.querySelector("dialog[open]")) return; go.current(); });
  }, [ready, calm]);
}
export type PracticeControl = ReturnType<typeof usePractice>;
/** For rhythm alone any key will do: it stands for the written note nearest in time. */
function nearest(s: PracticeSession, midi: number, age: number) {
  const j = s.judge, at = s.player.position - (age + s.options.latencyMs) * s.options.speed; let best = midi, d = 260;
  for (const n of j?.expected ?? []) { if (j!.states.get(n) !== "pending") continue; const k = Math.abs(n.ms - at); if (k < d) { d = k; best = n.midi; } if (n.ms > at + 300) break; }
  return best;
}
