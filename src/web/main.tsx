import { firstLanguage, say } from "../../shared/i18n";
import { openInBrowser } from "./harmonia";
const stop = (a: string, b: string) => { const p = document.createElement("p"); p.className = "web-stop"; p.textContent = say(firstLanguage(navigator.language), a, b); document.getElementById("root")!.replaceChildren(p); };
openInBrowser().then((r) => { if (r === "ready") return import("../main"); stop("Nodus Harmonia ya está abierta en otra pestaña. Ciérrala y recarga esta página.", "Nodus Harmonia is already open in another tab. Close it and reload this page."); return undefined; })
  .catch((e) => { console.error(e); stop("Este navegador no permite guardar tu progreso. Actualízalo o sal de la ventana privada.", "This browser cannot keep your progress. Update it or leave the private window."); });
