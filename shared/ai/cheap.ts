/** Which models to show first to somebody who only wants one that works and costs little. The names say it: providers publish no common price list. */
import type { ProviderModel } from "./config";
/** Families with which the app has written real pieces. */
export const TRIED = /(^|\/)(muse-ember|deepseek-v[\d.]+-flash)/i;
export const cheap = (id: string) => TRIED.test(id) || /(^|[-_./:])(flash|mini|nano|haiku|lite|small|ember)([-_./:]|$)/i.test(id);
const rank = (id: string) => (TRIED.test(id) ? 0 : cheap(id) ? 1 : 2);
export const sortedForStart = (models: ProviderModel[], text = "") => { const q = text.trim().toLowerCase(); return models.filter((m) => !q || m.id.toLowerCase().includes(q) || (m.name ?? "").toLowerCase().includes(q)).map((m, i) => ({ m, i })).sort((a, b) => rank(a.m.id) - rank(b.m.id) || a.i - b.i).map((x) => x.m); };
