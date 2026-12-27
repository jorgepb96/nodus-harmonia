import { useT } from "../i18n";
import { useApp } from "../state";
import { Switch } from "./ui";

/** The same choice wherever there are exercises. Off, everything stays until one decides to go on. */
export function AutoSwitch({ hint = false }: { hint?: boolean }) {
  const t = useT(), { settings, setSettings } = useApp();
  return <Switch id="auto-next" label={t("Avance automático", "Auto-advance")} hint={hint ? t("Al completar un ejercicio sin fallos, pasa solo al siguiente. Si no, se queda para que lo repitas. Las explicaciones avanzan cuando la voz termina de leerlas.", "After an exercise without slips, the next one comes by itself. Otherwise it stays, so that you can repeat it. Explanations move on when the voice has finished reading them.") : undefined} checked={settings.autoNext} onChange={(autoNext) => setSettings({ autoNext })} />;
}
