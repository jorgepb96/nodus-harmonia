import { forwardRef, useMemo, type ComponentProps } from "react";
import { HANDHELD } from "../device";
import { keysOf } from "../engine/fit";
import { spanOf } from "../engine/span";
import { whiteIndex } from "../music/theory";
import { useApp } from "../state";
import { Keyboard, type KeyboardHandle } from "./Keyboard";
import { KEY, KeyWindow, useRoom } from "./KeyWindow";

/** Thinner than this, in pixels, a key can be neither seen well nor pressed. */
const THIN = 11;
/**
 * The keyboard of the lessons and the exercises: all the keys the player has, once they have said how many.
 * Until then, or where they would be too thin, the part the exercise needs. On a phone or a tablet, always
 * that part and no more: `need` says which notes are played.
 */
export const Board = forwardRef<KeyboardHandle, ComponentProps<typeof Keyboard> & { low: number; high: number; need?: readonly number[] }>(function Board({ low, high, need, ...rest }, ref) {
  const { settings } = useApp(), [room, width] = useRoom<HTMLDivElement>(), [a, b] = keysOf(settings.piano), whites = whiteIndex(b) - whiteIndex(a) + 1, whole = !HANDHELD && settings.piano !== 0 && width / whites >= THIN;
  const played = need?.length ? need.join() : `${low},${high}`, span = useMemo(() => (HANDHELD && width ? spanOf(played.split(",").map(Number), width, KEY.good, KEY.least) : null), [played, width]);
  const marked = rest.marked && Object.keys(rest.marked).map(Number), focus = need?.length || !marked?.length ? undefined : marked[0];
  return <div ref={room} className={`board ${settings.piano && !HANDHELD ? "whole" : ""}`}>{span ? <KeyWindow span={span} focus={focus}><Keyboard ref={ref} {...rest} low={span.low} high={span.high} /></KeyWindow> : <Keyboard ref={ref} {...rest} low={whole ? a : low} high={whole ? b : high} />}</div>;
});
