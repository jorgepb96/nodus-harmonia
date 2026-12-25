import { LANGUAGES, LANGUAGE_CODES } from "../../shared/i18n";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { HarmoniaMark } from "../components/HarmoniaMark";
import { Button, Segmented } from "../components/ui";
import { useT } from "../i18n";
import { LESSONS } from "../music/course";
import { useApp } from "../state";
import { AFFIRM, GOALS } from "./goals";
import { PianoTab } from "./Settings";

/** Four short questions; every one can be changed later in Settings. */
export function Onboarding() {
  const { settings, setSettings, go } = useApp(), t = useT(), [i, setI] = useState(0), end = (first: boolean) => { setSettings({ onboarded: true }); go(first && settings.experience === "none" ? { at: "lesson", id: LESSONS[0].id } : { at: "home" }); };
  return (
    <main className="onboarding" data-step={i}><div className="card">
      <ol className="steps" aria-label={`${i + 1} / 4`}>{[0, 1, 2, 3].map((k) => <li key={k} className={k < i ? "ok" : k === i ? "now" : ""} />)}</ol>
      {i === 0 && <><HarmoniaMark size={84} /><h1>{t("Aprende piano, a tu ritmo", "Learn piano, at your own pace")}</h1><p className="lead">{t("Un curso desde cero, ejercicios y más de mil obras. Gratis, sin cuenta y sin conexión.", "A course from scratch, exercises and over a thousand works. Free, no account, no connection needed.")}</p><Segmented label={t("Idioma", "Language")} value={settings.language} onChange={(language) => setSettings({ language, notes: language === "en" ? "letters" : "names" })} options={LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES[value] }))} /></>}
      {i === 1 && <><h1>{t("¿Has tocado antes?", "Have you played before?")}</h1><p className="lead">{t("Es solo para empezar. La app se irá ajustando a lo que tocas.", "It is just to begin with. The app will adjust to what you play.")}</p><div className="choices column">{AFFIRM.map(([v, es, en]) => <button type="button" key={v} aria-pressed={settings.experience === v} onClick={() => setSettings({ experience: v })}>{t(es, en)}{settings.experience === v && <Check size={18} />}</button>)}</div></>}
      {i === 2 && <><h1>{t("¿Cuánto al día?", "How much a day?")}</h1><p className="lead">{t("Poco y a menudo funciona mejor que mucho de golpe.", "Little and often beats a lot at once.")}</p><Segmented label={t("Objetivo diario", "Daily goal")} value={settings.goalMinutes} onChange={(goalMinutes) => setSettings({ goalMinutes })} options={GOALS.slice(0, 6).map((n) => ({ value: n, label: `${n} min` }))} /></>}
      {i === 3 && <><h1>{t("Conecta tu piano", "Connect your piano")}</h1><p className="lead">{t("Si aún no tienes, sigue adelante: puedes tocar en la pantalla o con el teclado del ordenador.", "If you do not have one yet, carry on: you can play on screen or with the computer keyboard.")}</p><PianoTab /></>}
      <div className="row spread">{i > 0 ? <Button onClick={() => setI(i - 1)}><ArrowLeft size={17} />{t("Atrás", "Back")}</Button> : <span />}{i === 3 && settings.experience !== "none" && <Button data-testid="skip-test" onClick={() => end(true)}>{t("Empezar sin prueba", "Start without the test")}</Button>}{i < 3 ? <Button primary onClick={() => setI(i + 1)}>{t("Continuar", "Continue")}<ArrowRight size={17} /></Button> : <Button primary onClick={() => { if (settings.experience === "none") end(true); else { setSettings({ onboarded: true }); go({ at: "placement" }); } }}>{settings.experience === "none" ? t("Empezar", "Start") : t("Hacer la prueba de nivel", "Take the level test")}<ArrowRight size={17} /></Button>}</div>
    </div></main>
  );
}
