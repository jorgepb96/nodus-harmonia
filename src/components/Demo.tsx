/** How the hand moves, drawn and animated here: the shape of the hand, letting the weight drop, the thumb passing under, and the pedal. */
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useLanguage, useT } from "../i18n";
import { noteName } from "../music/theory";
import { useApp } from "../state";
import { Button, Segmented } from "./ui";

export type DemoId = "hand" | "relax" | "thumb" | "thumbL" | "pedal";
type Pair = [string, string];
/** Each part of a movement: when it begins, from 0 to 1, what to look at, and whether it is the wrong way. */
const PARTS: Record<DemoId, { at: number; say: Pair; bad?: boolean }[]> = {
  hand: [{ at: 0, say: ["Curva natural: los dedos se apoyan en la yema y la muñeca queda a la altura del teclado.", "Natural curve: the fingers rest on their pads and the wrist is level with the keys."] }, { at: 0.36, bad: true, say: ["Así no: la muñeca hundida aprieta los tendones.", "Not like this: a sunken wrist strains the tendons."] }, { at: 0.62, bad: true, say: ["Así tampoco: con los dedos planos se pierde fuerza y control.", "Nor like this: flat fingers lose strength and control."] }, { at: 0.86, say: ["Vuelve a la curva, como si sostuvieras una pelota.", "Back to the curve, as if you were holding a ball."] }],
  relax: [{ at: 0, say: ["Sube la muñeca y deja que la mano cuelgue, sin apretar.", "Raise your wrist and let the hand hang, without squeezing."] }, { at: 0.36, say: ["Deja caer el brazo: es su peso el que hunde la tecla.", "Let the arm drop: its weight is what presses the key."] }, { at: 0.56, say: ["En cuanto suena, afloja. La tecla se queda abajo sin hacer fuerza.", "As soon as it sounds, let go of the effort. The key stays down without force."] }],
  thumb: [{ at: 0, say: ["Toca con 1, 2 y 3.", "Play with 1, 2 and 3."] }, { at: 0.22, say: ["Mientras suena el 3, el pulgar ya viaja por debajo de la mano.", "While 3 sounds, the thumb is already travelling under the hand."] }, { at: 0.335, say: ["El pulgar toca, y la mano se coloca encima. El codo acompaña, no empuja.", "The thumb plays and the hand settles over it. The elbow follows, it does not push."] }, { at: 0.45, say: ["Sigues con 2, 3, 4 y 5 sin que se note el cambio.", "On with 2, 3, 4 and 5, and nobody hears the change."] }],
  thumbL: [],
  pedal: [{ at: 0, say: ["Toca el acorde con el pedal arriba.", "Play the chord with the pedal up."] }, { at: 0.1, say: ["Justo después, pisa: el sonido queda recogido.", "Just after, press: the sound is caught."] }, { at: 0.46, say: ["Al tocar el acorde nuevo, levanta. Se apaga el anterior.", "As you play the new chord, lift. The old one stops."] }, { at: 0.58, say: ["Y vuelve a pisar enseguida. El talón no se despega del suelo.", "And press again at once. Your heel stays on the floor."] }],
};
PARTS.thumbL = PARTS.thumb;
const SECONDS: Record<DemoId, number> = { hand: 11, relax: 7, thumb: 9, thumbL: 9, pedal: 8 };
const NAMES: Record<Exclude<DemoId, "thumbL">, Pair> = { hand: ["La forma de la mano", "The shape of the hand"], relax: ["Soltar el peso", "Letting the weight drop"], thumb: ["El paso del pulgar", "Passing the thumb"], pedal: ["El pedal", "The pedal"] };
const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A value that goes through a few points in time, smoothly. */
const along = (p: number, ...pts: [number, number][]) => { let v = pts[0][1]; for (let i = 1; i < pts.length; i++) { const [a, x] = pts[i - 1], [b, y] = pts[i]; if (p >= b) v = y; else if (p > a) return mix(x, y, ease((p - a) / (b - a))); else break; } return v; };

/** From the side: forearm, back of the hand and one finger that stands for all, over the keys. */
function Side({ p, id }: { p: number; id: "hand" | "relax" }) {
  const shape = id === "hand", sink = shape ? along(p, [0.34, 0], [0.4, 1], [0.58, 1], [0.64, 0]) : 0, flat = shape ? along(p, [0.6, 0], [0.66, 1], [0.84, 1], [0.9, 0]) : 0, lift = shape ? 0 : along(p, [0.02, 0], [0.3, 1], [0.36, 1], [0.46, 0]), give = shape ? 0 : along(p, [0.44, 0], [0.5, 1], [0.6, 0.35]), down = shape ? 0 : along(p, [0.41, 0], [0.46, 1], [0.94, 1], [1, 0]);
  const key = 158 + down * 7, tip = { x: mix(262, 282, flat), y: mix(key - 9, 128, lift) }, wrist = { x: 150, y: 112 + sink * 40 - lift * 34 + give * 9 + flat * 8 }, elbow = { x: 8, y: 116 - lift * 6 + give * 3 }, knuckle = { x: 206, y: 100 + sink * 14 - lift * 2 + give * 5 + flat * 34 }, mid = { x: mix(246, 246, flat), y: mix(104 + sink * 6 + give * 4, 146, flat) - lift * 2 }, thumb = { x: mix(226, 238, flat), y: tip.y - 1 };
  const line = (a: { x: number; y: number }, b: { x: number; y: number }, w: number) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, w }), limbs = [line(elbow, wrist, 38), line(wrist, knuckle, 34), line({ x: knuckle.x - 20, y: knuckle.y + 8 }, thumb, 17), line(knuckle, mid, 21), line(mid, tip, 18)], bad = sink > 0.5 || flat > 0.5;
  return <g className={bad ? "wrong" : ""}><rect className="wood" x="190" y="176" width="130" height="24" rx="3" />{[0, 1].map((i) => <rect key={i} className={`white ${i === 0 && down > 0.5 ? "on" : ""}`} x="200" y={(i === 0 ? key : 158) + i * 0} width="120" height="18" rx="3" opacity={i ? 0 : 1} />)}
    {(["edge", "skin"] as const).map((k) => <g key={k} className={k}>{limbs.map((l, i) => <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth={l.w + (k === "edge" ? 3 : 0)} />)}</g>)}
    {!bad && shape && <path className="ghost" d="M190 112 Q214 92 244 104 T262 150" />}{bad && <path className="cross" d={`M${wrist.x - 9} ${sink > 0.5 ? wrist.y + 26 : 60}l18 18m0-18l-18 18`} transform={flat > 0.5 ? "translate(98 -14)" : undefined} />}
    {!shape && down > 0.5 && give > 0.2 && <circle className="pulse" cx="262" cy="152" r={14 + 20 * (1 - give)} opacity={give} />}</g>;
}
const WHITE = 36, X0 = 16, WHITES = [0, 1, 2, 3, 4, 5, 6, 7], C_UP = [60, 62, 64, 65, 67, 69, 71, 72], C_DOWN = [60, 59, 57, 55, 53, 52, 50, 48];
/** From above, along an octave of C major. The left hand is the same going down, in a mirror. */
function Thumb({ p, left, name }: { p: number; left: boolean; name: (midi: number) => string }) {
  const beat = Math.min(8.2, (p / 0.92) * 8.2), at = (n: number) => X0 + WHITE * (n + 0.5), base = along(beat, [2.75, 0], [3.7, 3]), now = Math.min(7, Math.floor(beat)), press = beat < 8 ? [1, 2, 3, 1, 2, 3, 4, 5][now] : 0;
  const thumb = along(beat, [1.6, 0], [2.85, 3]), tips = [thumb, base + 1, base + 2, base + 3, base + 4], tipY = [150, 118, 108, 114, 132];
  const x = (i: number) => (i === 2 && beat > 2.6 && beat < 3.3 ? mix(2, base + 2, ease((beat - 3) / 0.3)) : tips[i]), under = thumb - base > 0.4 && beat < 3.6, palm = X0 + WHITE * (base + 2.6), root = [palm - 38, palm - 30, palm - 9, palm + 12, palm + 32], flip = left ? "translate(320 0) scale(-1 1)" : undefined, names = left ? C_DOWN : C_UP;
  const limbs = root.map((r, i) => ({ x1: r, y1: i ? 196 : 206, x2: at(x(i)), y2: tipY[i] - (press === i + 1 ? 5 : 0), w: i ? 21 : 23 })), order = [limbs[0], ...limbs.slice(1)], blacks = [0, 1, 2, 3, 4, 5, 6].filter((n) => Math.abs(names[n + 1] - names[n]) === 2);
  const draw = (l: (typeof limbs)[number], k: "edge" | "skin", i: number) => <line key={`${k}${i}`} className={k} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth={l.w + (k === "edge" ? 3 : 0)} />;
  return <g transform={flip}>{WHITES.map((n) => <g key={n}><rect className={`white ${n === now && beat < 8 ? "on" : ""}`} x={X0 + n * WHITE} y="14" width={WHITE - 1.5} height="150" rx="3" /><text className="name" x={left ? -at(n) : at(n)} y="30" transform={left ? "scale(-1 1)" : undefined}>{name(names[n])}</text></g>)}{blacks.map((n) => <rect key={n} className="black" data-between={`${names[n] % 12},${names[n + 1] % 12}`} x={X0 + (n + 1) * WHITE - 11.5} y="14" width="22" height="86" rx="2" />)}
    {draw(order[0], "edge", 0)}{draw(order[0], "skin", 0)}<g opacity={under ? 0.86 : 1}><ellipse className="palm edge-fill" cx={palm} cy="212" rx="50" ry="31" />{order.slice(1).map((l, i) => draw(l, "edge", i + 1))}<ellipse className="palm" cx={palm} cy="212" rx="48.5" ry="29.5" />{order.slice(1).map((l, i) => draw(l, "skin", i + 1))}</g>
    {limbs.map((l, i) => <g key={i} className={`tip ${press === i + 1 ? "lit" : ""}`}><circle cx={l.x2} cy={l.y2} r="10" /><text x={left ? -l.x2 : l.x2} y={l.y2 + 4.5} transform={left ? "scale(-1 1)" : undefined}>{i + 1}</text></g>)}</g>;
}
/** Hands above, foot below, on the same line of time. */
function PedalView({ p, words }: { p: number; words: [string, string] }) {
  const x = (k: number) => 62 + 246 * k, down = along(p, [0.09, 0], [0.13, 1], [0.46, 1], [0.49, 0], [0.57, 0], [0.61, 1], [0.95, 1], [0.98, 0]), row = (y: number, a: number, b: number, c: string) => <rect className={c} x={x(a)} y={y} width={x(b) - x(a)} height="13" rx="3" />;
  return <g><text className="side" x="0" y="42">{words[0]}</text><text className="side" x="0" y="92">{words[1]}</text>{[18, 34, 50].map((y) => <g key={y}>{row(y, 0.02, 0.44, "note")}{row(y - 4, 0.47, 0.94, "note two")}</g>)}
    <path className="foot-line" d={`M${x(0)} 82H${x(0.1)}V96H${x(0.47)}L${x(0.485)} 82H${x(0.575)}V96H${x(0.96)}V82`} /><line className="now" x1={x(p)} x2={x(p)} y1="8" y2="104" />
    <line className="floor" x1="60" x2="312" y1="206" y2="206" /><g transform={`rotate(${-down * 9} 266 171)`}><rect className="brass" x="196" y="166" width="74" height="9" rx="4.5" /></g><rect className="wood" x="262" y="130" width="22" height="76" rx="3" />
    <g transform={`rotate(${mix(-15, -7, down)} 100 204)`}><path className="shoe" d="M96 204 Q90 172 112 158 L128 156 Q142 176 178 180 Q214 184 218 196 Q218 204 206 204 Z" /><path className="leg" d="M99 164 L96 116 L132 112 L134 164 Z" /></g></g>;
}
export function DemoFigure({ id }: { id: DemoId }) {
  const t = useT(), lang = useLanguage(), { settings } = useApp(), still = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches), parts = PARTS[id], [p, setP] = useState(0), [on, setOn] = useState(!still.current), box = useRef<HTMLElement>(null);
  useEffect(() => { setP(0); setOn(!still.current); }, [id]);
  useEffect(() => {
    if (!on) return; let raf = 0, was = performance.now();
    const step = (now: number) => { const d = Math.min(60, now - was) / 1000; was = now; raf = requestAnimationFrame(step); if (box.current && box.current.getBoundingClientRect().bottom > 0) setP((x) => (x + d / SECONDS[id]) % 1); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [on, id]);
  const i = parts.reduce((k, x, j) => (p >= x.at ? j : k), 0), part = parts[i], show = (j: number) => { setOn(false); const end = parts[j + 1]?.at ?? 1; setP(mix(parts[j].at, end, 0.62)); };
  return (
    <figure className="demo" ref={box} data-demo={id} data-part={i}>
      <svg viewBox="0 0 320 232" role="img" aria-label={parts.map((x) => t(...x.say)).join(" ")}>{id === "hand" || id === "relax" ? <Side p={p} id={id} /> : id === "pedal" ? <PedalView p={p} words={[t("Manos", "Hands"), t("Pie", "Foot")]} /> : <Thumb p={p} left={id === "thumbL"} name={(m) => noteName(m, lang, settings.notes)} />}</svg>
      <figcaption><p className={part.bad ? "bad" : ""}>{t(...part.say)}</p><div className="row"><Button icon aria-label={on ? t("Pausa", "Pause") : t("Reproducir", "Play")} onClick={() => setOn(!on)}>{on ? <Pause size={17} /> : <Play size={17} />}</Button>{parts.map((_, j) => <button type="button" key={j} className="dot" aria-current={j === i || undefined} aria-label={t(`Ver la parte ${j + 1}`, `See part ${j + 1}`)} onClick={() => show(j)} />)}</div></figcaption>
    </figure>
  );
}
/** All of them, one at a time. */
export function Demos({ first = "hand" }: { first?: DemoId }) {
  const t = useT(), [id, setId] = useState<DemoId>(first), kind = id === "thumbL" ? "thumb" : id;
  return <section className="demos" id="demos"><div className="section-head"><h2>{t("Mira cómo se hace", "See how it is done")}</h2></div><Segmented label={t("Movimiento", "Movement")} value={kind} onChange={(x) => setId(x)} options={(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((k) => ({ value: k, label: t(...NAMES[k]) }))} />
    {kind === "thumb" && <Segmented small label={t("Mano", "Hand")} value={id} onChange={setId} options={[{ value: "thumb", label: t("Mano derecha", "Right hand") }, { value: "thumbL", label: t("Mano izquierda", "Left hand") }] as { value: DemoId; label: string }[]} />}<DemoFigure id={id} key={id} /><p className="muted small">{t("Tocar nunca debe doler. Si notas tensión o dolor, para y descansa.", "Playing must never hurt. If you feel tension or pain, stop and rest.")}</p></section>;
}
