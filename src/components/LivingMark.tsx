/** The mark of Harmonia, piece by piece, so that it can play: its twelve tiles are the twelve notes, going round like a clock from C at the top. */
import { useImperativeHandle, useMemo, useRef, type Ref } from "react";
import mark from "../../build/nodus-harmonia-mark.svg?raw";

export interface LivingMarkHandle { /** The tile of a note stretches out, and pulls its neighbours along. */ strike: (midi: number, force?: number) => void; /** The last chord: everything opens, turns and settles. */ burst: () => void }
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Along the line from the centre to the tile. */
const pull = (i: number, s: number) => `rotate(${i * 30}deg) scale(${1 + (s - 1) * 0.22}, ${s}) rotate(${-i * 30}deg)`;
export function LivingMark({ size, handle }: { size: number; handle: Ref<LivingMarkHandle> }) {
  const tiles = useRef<(SVGPathElement | null)[]>([]), ring = useRef<SVGGElement>(null), heart = useRef<SVGGElement>(null);
  const [paths, inner] = useMemo(() => { const at = mark.indexOf("<g transform"); return [[...mark.slice(0, at).matchAll(/<path d="([^"]+)" fill="(#\w+)"/g)].map((m) => ({ d: m[1], fill: m[2] })), mark.slice(at, mark.lastIndexOf("</svg>")).replace("url(#nh1)", "url(#nh-living)")]; }, []);
  useImperativeHandle(handle, () => ({
    strike: (midi, force = 1) => {
      if (calm()) return; const k = midi % 12;
      for (const [d, s] of [[0, 1.42], [1, 1.16], [-1, 1.16], [2, 1.06], [-2, 1.06]]) { const i = (k + d + 12) % 12; tiles.current[i]?.animate([{ transform: pull(i, 1) }, { transform: pull(i, 1 + (s - 1) * force), filter: d ? "none" : "brightness(1.25)", offset: 0.22 }, { transform: pull(i, 0.95), offset: 0.62 }, { transform: pull(i, 1) }], { duration: 430, easing: "ease-out", composite: "add" }); }
      heart.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 200 });
    },
    burst: () => {
      if (calm()) return;
      ring.current?.animate([{ transform: "rotate(0)" }, { transform: "rotate(375deg)", offset: 0.72 }, { transform: "rotate(357deg)", offset: 0.87 }, { transform: "rotate(360deg)" }], { duration: 1900, easing: "cubic-bezier(.2,.7,.25,1)" });
      tiles.current.forEach((t, i) => { t?.animate([{ transform: pull(i, 1) }, { transform: pull(i, 1.6), offset: 0.16 }, { transform: pull(i, 0.82), offset: 0.4 }, { transform: pull(i, 1.22), offset: 0.62 }, { transform: pull(i, 0.97), offset: 0.82 }, { transform: pull(i, 1) }], { duration: 1500, delay: i * 26, easing: "ease-in-out" });
        // And it goes on breathing, one tile after another, while nobody touches anything.
        t?.animate([{ transform: pull(i, 1) }, { transform: pull(i, 1.1), offset: 0.08 }, { transform: pull(i, 1), offset: 0.2 }, { transform: pull(i, 1) }], { duration: 3600, delay: 2400 + i * 130, iterations: Infinity, easing: "ease-in-out" }); });
      heart.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.32) rotate(-9deg)", offset: 0.2 }, { transform: "scale(.93) rotate(4deg)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 1200, easing: "ease-out" });
    },
  }), []);
  return (
    <svg className="living-mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true"><defs><linearGradient id="nh-living" gradientUnits="userSpaceOnUse" x1="14" y1="10" x2="50" y2="54"><stop offset="0" stopColor="#DDD6FE" /><stop offset=".45" stopColor="#A78BFA" /><stop offset="1" stopColor="#7C3AED" /></linearGradient></defs>
      <g ref={ring}>{paths.map((p, i) => <path key={i} ref={(e) => { tiles.current[i] = e; }} d={p.d} fill={p.fill} stroke={p.fill} strokeWidth="1.2" strokeLinejoin="round" />)}</g><g ref={heart} dangerouslySetInnerHTML={{ __html: inner }} /></svg>
  );
}
