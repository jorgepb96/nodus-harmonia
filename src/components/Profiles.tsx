import { useId, useRef, useState } from "react";
import { ArrowLeft, Bird, Cat, ChevronDown, ChevronRight, Crown, Dog, Flower2, Heart, Info, Leaf, LogIn, Music, Pencil, Piano, Plus, Rocket, Star, Trash2, UserRound, X, type LucideIcon } from "lucide-react";
import { isPortrait, PROFILE_COLOURS, PROFILE_ICONS, PROFILE_PORTRAITS, type People, type Person, type ProfileColour, type ProfileIcon, type ProfilePicture } from "../../shared/profiles";
import { composing, tutoring } from "../ai";
import { useLanguage, useT } from "../i18n";
import { portraitFile, PORTRAITS } from "../portraits";
import { useApp } from "../state";
import { AboutPanel } from "./About";
import { HarmoniaMark } from "./HarmoniaMark";
import { Button, Segmented } from "./ui";

const ICONS: Record<ProfileIcon, [LucideIcon, string, string]> = { user: [UserRound, "Persona", "Person"], piano: [Piano, "Piano", "Piano"], music: [Music, "Música", "Music"], star: [Star, "Estrella", "Star"], heart: [Heart, "Corazón", "Heart"], cat: [Cat, "Gato", "Cat"], dog: [Dog, "Perro", "Dog"], bird: [Bird, "Pájaro", "Bird"], rocket: [Rocket, "Cohete", "Rocket"], flower: [Flower2, "Flor", "Flower"], leaf: [Leaf, "Hoja", "Leaf"], crown: [Crown, "Corona", "Crown"] };
const COLOURS: Record<ProfileColour, [string, string]> = { violet: ["Violeta", "Violet"], blue: ["Azul", "Blue"], teal: ["Turquesa", "Teal"], green: ["Verde", "Green"], gold: ["Dorado", "Gold"], orange: ["Naranja", "Orange"], red: ["Rojo", "Red"], pink: ["Rosa", "Pink"] };
export function ProfileTile({ icon, colour, size = 40 }: { icon: ProfilePicture; colour: ProfileColour; size?: number }) { if (isPortrait(icon)) return <img className="tile" src={portraitFile(icon)} alt="" width={size} height={size} draggable={false} />; const I = ICONS[icon][0]; return <span className="tile" data-colour={colour} style={{ width: size, height: size }} aria-hidden="true"><I size={Math.round(size * 0.52)} /></span>; }

type View = "list" | "about" | { edit: Person | null } | { remove: Person };
/** The pill in the middle of the bar, as in the other Nodus apps: who is playing, the other profiles, and what this app is. */
export function Profiles({ welcome = false }: { welcome?: boolean }) {
  const t = useT(), lang = useLanguage(), id = useId(), { people, setPeople, notify, info } = useApp(), panel = useRef<HTMLElement>(null), [view, setView] = useState<View>("list"), [busy, setBusy] = useState(false);
  const me = people.list.find((p) => p.id === people.active)!, nameOf = (p: Person) => p.name || t("Mi perfil", "My profile"), alone = people.list.length === 1 && !me.name;
  const trigger = { popovertarget: id }, pop = { popover: "auto" }, label = `${t("Perfiles", "Profiles")}: ${nameOf(me)}`; // React 18 passes these native attributes through in lowercase.
  const run = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); } catch (e) { notify(e instanceof Error ? e.message : String(e), true); setBusy(false); return; } setBusy(false); };
  const enter = async (who: string) => {
    if (composing.state.busy || tutoring.state.busy) throw new Error(t("La IA está preparando algo en este perfil. Espera a que termine o cancélalo.", "AI is preparing something in this profile. Wait for it to finish or cancel it."));
    // The last seconds played belong to whoever is leaving.
    window.dispatchEvent(new Event("harmonia:leave")); await window.harmonia.call("profileUse", { id: who });
  };
  const save = (p: Person | null, x: Pick<Person, "name" | "icon" | "colour">) => run(async () => { const r = await window.harmonia.call("profileSave", { ...x, ...(p ? { id: p.id } : {}) }); setPeople(r.people); setView("list"); if (!p) await enter(r.id); });
  const remove = (p: Person) => run(async () => { setPeople(await window.harmonia.call("profileRemove", { id: p.id })); setView("list"); notify(t("Perfil borrado", "Profile deleted")); });
  const when = (p: Person) => (p.at ? `${t("Último uso", "Last used")}: ${new Date(p.at).toLocaleDateString(lang, { day: "numeric", month: "long" })}` : t("Sin estrenar", "Not used yet"));
  const close = () => (panel.current as unknown as { hidePopover?: () => void } | null)?.hidePopover?.();
  return <><button {...trigger} type="button" className={`nodus-badge ${alone ? "" : "named"} ${welcome ? "inline" : ""}`} aria-haspopup="dialog" aria-label={label} title={label} onClick={() => setView("list")}>{alone ? <HarmoniaMark size={20} /> : <ProfileTile icon={me.icon} colour={me.colour} size={20} />}<span>{alone ? "HARMONIA" : nameOf(me)}</span><ChevronDown size={13} aria-hidden="true" /></button>
    <aside {...pop} ref={panel} id={id} className="about-pop" role="dialog" aria-label={t("Perfiles", "Profiles")}><div>
      {view === "about" ? <><Button className="pop-back" onClick={() => setView("list")}><ArrowLeft size={16} />{t("Perfiles", "Profiles")}</Button><AboutPanel /></>
        : view === "list" ? <>
          <header className="people-head"><h2>{t("Perfiles", "Profiles")} ({people.list.length})</h2><Button primary data-testid="profile-new" onClick={() => setView({ edit: null })}><Plus size={16} />{t("Añadir", "Add")}</Button><Button icon aria-label={t("Cerrar", "Close")} onClick={close}><X size={17} /></Button></header>
          <p className="muted">{t("Cada persona tiene su propio avance, sus partituras, sus ajustes y sus claves de IA. Nada se comparte.", "Each person has their own progress, scores, settings and AI keys. Nothing is shared.")}</p>
          <ul className="people">{people.list.map((p) => { const on = p.id === people.active; return <li key={p.id} data-profile={p.id}>
            <button type="button" className="person" disabled={busy || on} aria-current={on || undefined} aria-label={on ? nameOf(p) : `${t("Entrar como", "Switch to")} ${nameOf(p)}`} onClick={() => void run(() => enter(p.id))}><ProfileTile icon={p.icon} colour={p.colour} /><span><b>{nameOf(p)}{on && <em>{t("Activo", "Active")}</em>}</b><small>{on ? t("En uso ahora", "In use now") : when(p)}</small></span>{!on && <LogIn size={17} aria-hidden="true" />}</button>
            <Button icon title={t("Editar", "Edit")} aria-label={`${t("Editar", "Edit")} ${nameOf(p)}`} onClick={() => setView({ edit: p })}><Pencil size={16} /></Button>
            <Button icon disabled={on} title={on ? t("Cambia a otro perfil para borrar este", "Switch to another profile to delete this one") : t("Borrar", "Delete")} aria-label={`${t("Borrar", "Delete")} ${nameOf(p)}`} onClick={() => setView({ remove: p })}><Trash2 size={16} /></Button></li>; })}</ul>
          {!welcome && <button type="button" className="about-row" onClick={() => setView("about")}><Info size={16} /><span>{t("Acerca de Nodus Harmonia", "About Nodus Harmonia")}</span><ChevronRight size={15} /></button>}
        </> : "remove" in view ? <><h2>{t("Borrar el perfil", "Delete the profile")} «{nameOf(view.remove)}»</h2>
          <p>{t("Se borrarán su avance, sus partituras importadas, sus ajustes y sus claves de IA. Los demás perfiles no cambian, y en los dispositivos vinculados este se conserva.", "Their progress, imported scores, settings and AI keys will be deleted. The other profiles do not change, and this one is kept on linked devices.")}</p>{info.platform !== "web" ? <p className="muted">{t("Una copia de seguridad de sus datos irá a la papelera, sin las claves.", "A backup of their data will go to the bin, without the keys.")}</p> : <p className="muted">{t("No se puede deshacer.", "This cannot be undone.")}</p>}
          <div className="row end"><Button onClick={() => setView("list")}>{t("Cancelar", "Cancel")}</Button><Button className="danger" disabled={busy} data-testid="profile-remove" onClick={() => void remove(view.remove)}><Trash2 size={16} />{t("Borrar perfil", "Delete profile")}</Button></div></>
          : <Edit key={view.edit?.id ?? "new"} person={view.edit} count={people.list.length} busy={busy} onCancel={() => setView("list")} onSave={(x) => void save(view.edit, x)} />}
    </div></aside></>;
}
function Edit({ person, count, busy, onCancel, onSave }: { person: Person | null; count: number; busy: boolean; onCancel: () => void; onSave: (x: Pick<Person, "name" | "icon" | "colour">) => void }) {
  const t = useT(), [name, setName] = useState(person?.name ?? ""), [icon, setIcon] = useState<ProfilePicture>(person?.icon ?? PROFILE_ICONS[count % PROFILE_ICONS.length]), [colour, setColour] = useState<ProfileColour>(person?.colour ?? PROFILE_COLOURS[count % PROFILE_COLOURS.length]);
  // Going from one kind to the other and back finds what was chosen.
  const { notify } = useApp(), [last, setLast] = useState<ProfileIcon>(isPortrait(icon) ? "user" : icon), [face, setFace] = useState(isPortrait(icon) ? icon : PROFILE_PORTRAITS[count % PROFILE_PORTRAITS.length]), portrait = isPortrait(icon) ? PORTRAITS[icon] : null;
  return <form className="person-edit" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave({ name: name.trim(), icon, colour }); }}>
    <h2>{person ? t("Editar perfil", "Edit profile") : t("Perfil nuevo", "New profile")}</h2>
    <div className="person-name"><ProfileTile icon={icon} colour={colour} size={48} /><label><span>{t("Nombre", "Name")}</span><input autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label></div>
    <Segmented label={t("Imagen del perfil", "Profile picture")} value={portrait ? "portrait" : "icon"} onChange={(v) => setIcon(v === "icon" ? last : face)} options={[{ value: "icon", label: t("Icono", "Icon") }, { value: "portrait", label: t("Compositores", "Composers") }]} />
    {portrait ? <fieldset><legend>{t("Compositoras y compositores", "Composers")}</legend><div className="pick faces">{PROFILE_PORTRAITS.map((k) => <button type="button" key={k} data-icon={k} aria-label={PORTRAITS[k].name} title={PORTRAITS[k].name} aria-pressed={k === icon} onClick={() => { setIcon(k); setFace(k); }}><img src={portraitFile(k)} alt="" width={64} height={64} draggable={false} /><span>{PORTRAITS[k].short}</span></button>)}</div>
      <p className="muted face-credit">{portrait.name}. {t("Imagen", "Picture")}: {portrait.artist}. <button type="button" className="link" onClick={() => void window.harmonia.call("openExternalLink", { url: portrait.page }).catch((e: Error) => notify(e.message, true))}>Wikimedia Commons</button></p></fieldset> : <>
    <fieldset><legend>{t("Icono", "Icon")}</legend><div className="pick">{PROFILE_ICONS.map((k) => { const [I, es, en] = ICONS[k]; return <button type="button" key={k} data-icon={k} aria-label={t(es, en)} title={t(es, en)} aria-pressed={k === icon} onClick={() => { setIcon(k); setLast(k); }}><I size={19} /></button>; })}</div></fieldset>
    <fieldset><legend>{t("Color", "Colour")}</legend><div className="pick colours">{PROFILE_COLOURS.map((k) => <button type="button" key={k} className="tile" data-colour={k} aria-label={t(...COLOURS[k])} title={t(...COLOURS[k])} aria-pressed={k === colour} onClick={() => setColour(k)} />)}</div></fieldset></>}
    <div className="row end"><Button onClick={onCancel}>{t("Cancelar", "Cancel")}</Button><Button primary type="submit" data-testid="profile-save" disabled={busy || !name.trim()}>{person ? t("Guardar", "Save") : t("Crear y entrar", "Create and open")}</Button></div>
  </form>;
}
