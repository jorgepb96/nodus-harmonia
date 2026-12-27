/**
 * What an iPhone or an iPad shows while the app sounds: its name and its icon. The system only takes them from an audio element,
 * and the app makes its sound without one, so it showed a grey loudspeaker as if it were another app. A silent one keeps it company.
 */
const SECONDS = 12, RATE = 8000;
function silence(): Blob {
  const n = SECONDS * RATE * 2, b = new DataView(new ArrayBuffer(44 + n)), text = (at: number, s: string) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); b.setUint32(4, 36 + n, true); text(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, "data"); b.setUint32(40, n, true);
  return new Blob([b.buffer as ArrayBuffer], { type: "audio/wav" });
}
export function nowPlaying() {
  if (!("mediaSession" in navigator)) return;
  const quiet = new Audio(URL.createObjectURL(silence())); quiet.loop = true;
  // The picture goes inside: the system does not open the app's own addresses.
  void fetch("now-playing.png").then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no picture")))).then((b) => { const f = new FileReader(); f.onload = () => { navigator.mediaSession.metadata = new MediaMetadata({ title: "Nodus Harmonia", artist: "Piano", artwork: [{ src: String(f.result), sizes: "512x512", type: "image/png" }] }); }; f.readAsDataURL(b); }).catch(() => {});
  const on = () => { if (quiet.paused) void quiet.play().catch(() => {}); };
  addEventListener("pointerdown", on, true); addEventListener("pointerup", on, true); document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") quiet.pause(); });
}
