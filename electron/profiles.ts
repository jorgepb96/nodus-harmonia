import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { FIRST, isProfileId, MOST_PEOPLE, opened, saved, tidy, without, type Face, type People, type Person } from "../shared/profiles";

/** Where the data of each person are, and who is using the app. */
export class Profiles {
  private people: People;
  constructor(private dir: string, private now = () => Date.now()) {
    let raw: unknown;
    try { raw = JSON.parse(fs.readFileSync(this.file, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") { fs.rmSync(`${this.file}.broken`, { force: true }); fs.renameSync(this.file, `${this.file}.broken`); } }
    const has = (id: string) => fs.existsSync(this.data(id)), folders = fs.existsSync(path.join(dir, "profiles")) ? fs.readdirSync(path.join(dir, "profiles")) : [];
    this.people = tidy(raw, [FIRST, ...folders.filter(isProfileId)].filter(has));
  }
  private get file() { return path.join(this.dir, "profiles.json"); }
  private home(id: string) { if (!isProfileId(id)) throw new Error("Ese perfil no existe."); return id === FIRST ? this.dir : path.join(this.dir, "profiles", id); }
  data(id: string) { return path.join(this.home(id), "harmonia.db"); }
  secrets(id: string) { return path.join(this.home(id), "secrets"); }
  get active() { return this.people.active; }
  state(): People { return this.people; }
  person(id: string): Person { const p = this.people.list.find((x) => x.id === id); if (!p) throw new Error("Ese perfil no existe."); return p; }
  private write(next: People) {
    const tmp = `${this.file}.tmp`; fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(tmp, JSON.stringify(next, null, 1)); fs.renameSync(tmp, this.file);
    this.people = next; return next;
  }
  save(p: Pick<Person, "name" | "icon" | "colour"> & { id?: string }) { if (p.id) this.person(p.id); const id = p.id ?? `p-${randomUUID()}`; return { id, people: this.write(saved(this.people, { ...p, id })) }; }
  /** Somebody who comes from a linked device, with the same id as there. */
  welcome(p: Face) { if (!isProfileId(p.id) || this.people.list.some((x) => x.id === p.id) || this.people.list.length >= MOST_PEOPLE) return false; this.write(saved(this.people, p)); return true; }
  use(id: string) { this.person(id); return this.write(opened(this.people, id, this.now())); }
  /** The keys first, then the name, then the data: whatever fails half way, no key is left behind. */
  remove(id: string) {
    this.person(id); const left = without(this.people, id);
    fs.rmSync(this.secrets(id), { recursive: true, force: true }); const next = this.write(left);
    if (id === FIRST) for (const s of ["", "-wal", "-shm", ".before-restore"]) fs.rmSync(this.data(id) + s, { force: true });
    else fs.rmSync(this.home(id), { recursive: true, force: true });
    return next;
  }
}
