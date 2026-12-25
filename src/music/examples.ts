/** Pieces that real models wrote while the app was being tested, exactly as they came out, with everything that was asked for. */
import { stylesOf } from "../../shared/ai/music";
import type { ImportedPiece } from "../../shared/api";
import { importedWork, type Found } from "./library";

const FIRST = "ai-";
export const isExample = (id: string) => id.startsWith(FIRST);
let list: ImportedPiece[] = []; const found = new Map<string, Found>();
export const examples = () => list;
export const example = (id: string) => list.find((x) => x.id === id);
export function setExamples(all: ImportedPiece[]) {
  list = all.map((x) => ({ ...x, ai: { ...x.ai!, request: { ...x.ai!.request, styles: stylesOf(x.ai!.request) } } })); found.clear();
  for (const x of list) { const work = { ...importedWork(x), mine: false }; found.set(x.id, { work, version: work.versions[0] }); }
}
export const exampleFound = (id: string) => found.get(id) ?? null;
