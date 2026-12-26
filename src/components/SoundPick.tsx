import { Laptop, Layers2, Piano, Smartphone, Tablet } from "lucide-react";
import type { Settings } from "../../shared/api";
import { DEVICE } from "../device";
import { hub } from "../audio";
import { lookForPianos } from "../web/midi";
import { useT } from "../i18n";
import { useApp } from "../state";
import { useMidi } from "./Shell";
import { Segmented } from "./ui";

/**
 * Where it sounds: the keyboard that is connected, this device, or both.
 * In a lesson it shows what really sounds: with nothing connected, the device, and choosing another says what is missing.
 */
export function SoundPick({ live = false }: { live?: boolean }) {
  const t = useT(), { settings, setSettings, notify } = useApp(), midi = useMidi(), alone = live && !midi.output, plug = t("Conecta un teclado para elegir por dónde suena", "Connect a keyboard to choose where it sounds");
  const option = (value: Settings["output"], Icon: typeof Piano, name: string, says: string) => ({ value, title: alone ? plug : says, label: <><Icon size={17} aria-hidden="true" /><span>{name}</span></> });
  // With nothing connected, it looks once more before saying so: a phone may be late to find the piano.
  const choose = async (output: Settings["output"]) => {
    if (live && !hub.canSend && output !== "computer") { await lookForPianos(); if (!hub.canSend) { notify(plug); return; } }
    if (!alone || output !== "computer") setSettings({ output, ...(output === "computer" ? { echoKeys: true } : {}) });
  };
  return <Segmented label={t("Por dónde suena", "Where it sounds")} value={alone ? "computer" : settings.output} onChange={(output) => void choose(output)} options={[
    option("piano", Piano, t("Teclado", "Keyboard"), t("Suena en el teclado conectado", "It sounds on the connected keyboard")), option("computer", DEVICE === "phone" ? Smartphone : DEVICE === "tablet" ? Tablet : Laptop, DEVICE === "phone" ? t("Móvil", "Phone") : DEVICE === "tablet" ? t("Tablet", "Tablet") : t("Dispositivo", "Device"), t("Suena en este dispositivo", "It sounds on this device")), option("both", Layers2, t("Ambos", "Both"), t("Suena en los dos a la vez", "It sounds on both at once"))]} />;
}
