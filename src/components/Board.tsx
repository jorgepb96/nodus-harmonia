import { forwardRef, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { keysOf } from "../engine/fit";
import { whiteIndex } from "../music/theory";
import { useApp } from "../state";
import { Keyboard, type KeyboardHandle } from "./Keyboard";

/** Thinner than this, in pixels, a key can be neither seen well nor pressed. */
const THIN = 11;
/**
 * The keyboard of the lessons and the exercises: all the keys the player has, once they have said how many.
 * Until then, or where they would be too thin, the part the exercise needs.
 */
export const Board = forwardRef<KeyboardHandle, ComponentProps<typeof Keyboard> & { low: number; high: number }>(function Board({ low, high, ...rest }, ref) {
  const { settings } = useApp(), room = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0), [a, b] = keysOf(settings.piano), whites = whiteIndex(b) - whiteIndex(a) + 1, whole = settings.piano !== 0 && width / whites >= THIN;
  useLayoutEffect(() => { const el = room.current!, see = () => setWidth(el.clientWidth), o = new ResizeObserver(see); see(); o.observe(el); return () => o.disconnect(); }, []);
  return <div ref={room} className={`board ${settings.piano ? "whole" : ""}`}><Keyboard ref={ref} {...rest} low={whole ? a : low} high={whole ? b : high} /></div>;
});
