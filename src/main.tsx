import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/inter";
import "./device";
import "./device";
import "./app.css";
import "./ported.css";
import { App } from "./App";
import { HarmoniaMark } from "./components/HarmoniaMark";
import { AppProvider } from "./state";
// A file dropped anywhere is imported; it must never replace the window.
window.addEventListener("dragover", (e) => e.preventDefault()); window.addEventListener("drop", (e) => e.preventDefault());
createRoot(document.getElementById("root")!).render(<StrictMode><AppProvider loading={<div className="splash"><HarmoniaMark size={92} /></div>}><App /></AppProvider></StrictMode>);
