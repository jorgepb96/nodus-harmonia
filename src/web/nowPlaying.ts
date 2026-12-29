/**
 * What an iPhone or an iPad shows while the app sounds: its name and its icon. The system only takes them from an audio element,
 * and the app makes its sound without one, so it showed a grey loudspeaker as if it were another app. A silent one keeps it company, only while something sounds.
 */
const SECONDS = 12, RATE = 8000;
function silence(): Blob {
  const n = SECONDS * RATE * 2, b = new DataView(new ArrayBuffer(44 + n)), text = (at: number, s: string) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); b.setUint32(4, 36 + n, true); text(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, "data"); b.setUint32(40, n, true);
  return new Blob([b.buffer as ArrayBuffer], { type: "audio/wav" });
}
/** How long the app may be quiet before the system is told that nothing is playing. Long enough to think: the first note after it takes a little longer. */
const REST = 30000;
/** What it returns is to be called whenever something sounds. `rest` is called when it has been quiet for a while, or the app is left. */
export function nowPlaying(busy: () => boolean, rest: () => void): () => void {
  if (!("mediaSession" in navigator)) return () => {};
  const src = URL.createObjectURL(silence()), media = navigator.mediaSession; let quiet: HTMLAudioElement | null = null, card: MediaMetadata | null = null, id: ReturnType<typeof setTimeout> | undefined;
  // The picture goes inside: the system does not open the app's own addresses.
  void fetch("now-playing.png").then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no picture")))).then((b) => { const f = new FileReader(); f.onload = () => { card = new MediaMetadata({ title: "Nodus Harmonia", artist: "Piano", artwork: [{ src: String(f.result), sizes: "512x512", type: "image/png" }] }); if (quiet) media.metadata = card; }; f.readAsDataURL(b); }).catch(() => {});
  // Pausing is not enough: a paused element stays on the lock screen. Without anything to play, it goes.
  const stop = () => { clearTimeout(id); rest(); if (!quiet) return; quiet.pause(); quiet.removeAttribute("src"); quiet.load(); quiet = null; media.metadata = null; media.playbackState = "none"; };
  const check = () => { if (busy()) id = setTimeout(check, REST); else stop(); };
  const wait = () => { clearTimeout(id); id = setTimeout(check, REST); };
  wait(); document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") stop(); else wait(); }); addEventListener("pagehide", stop);
  return () => {
    if (document.visibilityState !== "visible") return; wait();
    if (!quiet) { quiet = new Audio(src); quiet.loop = true; if (card) media.metadata = card; media.playbackState = "playing"; } if (quiet.paused) void quiet.play().catch(() => {});
  };
}
