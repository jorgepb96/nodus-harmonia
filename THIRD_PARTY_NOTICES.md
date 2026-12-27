# Atribuciones y licencias

## Nodus Research y Nodus Imago

Nodus Harmonia adapta código de ambas, © Jorge Pérez Burgueño, AGPL-3.0-only: actualizaciones, avisos, ventana de novedades, empaquetado, publicación y comprobaciones de contribuciones. También sigue su interfaz.

## Partituras

Proceden de **PDMX**, un conjunto de partituras MusicXML de MuseScore: Phillip Long, Zachary Novack, Taylor Berg-Kirkpatrick y Julian McAuley, <https://doi.org/10.5281/zenodo.15571083>, distribuido bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cada partitura está marcada en su origen como dominio público (Public Domain Mark 1.0) o CC0 1.0.

Cambios: se han elegido 1.679 partituras, se han corregido títulos y autores en el catálogo y se han calculado nivel, técnica y duración. La música no se ha modificado. La ficha de cada obra en la aplicación cita a quien la transcribió y enlaza a la página de origen; los mismos datos están en `public/library/catalog.json`. Los criterios están en `docs/repertorio.md`.

## Imágenes

Las carátulas son reproducciones de obras en dominio público o CC0 de **Wikimedia Commons**, recortadas y comprimidas. Título, autor, licencia y página de cada una están en `public/library/art.json` y en la ficha de cada obra. Las ilustraciones de los bloques, las lecciones y los temas también son de dominio público o CC0; sus datos están en `src/plates.ts` y en la ventana de cada una.

## Sonido

**Salamander Grand Piano V3**, de Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), <https://archive.org/details/SalamanderGrandPianoV3>. Se usan tres capas de intensidad (4, 10 y 15) en formato Ogg, tomadas de los paquetes npm `@audio-samples/piano-velocity*` (MIT, Jan Forst), con los archivos renombrados.

La **voz de las lecciones** (`public/voice`) es sintética: la voz Despina de Gemini 3.8 Flash Lite TTS, de Google, leyendo los textos propios del curso. Más en `docs/voces.md`.

## Notación

**Verovio** 6.5.0, © RISM Digital Center y colaboradores, [LGPL-3.0](https://www.gnu.org/licenses/lgpl-3.0.html), sin modificar. Fuentes: <https://github.com/rism-digital/verovio>. Se incluye como módulo WebAssembly cargado por `src/engine/score.worker.ts`; para usar otra versión compatible, se cambia la dependencia y se ejecuta `npm run build`.

## Lectura de partituras impresas

El lector adapta a TypeScript las reglas de **homr**, de liebharc y colaboradores, [AGPL-3.0](https://www.gnu.org/licenses/agpl-3.0.html), <https://github.com/liebharc/homr>. Sus dos modelos no van dentro de la aplicación: se descargan de sus publicaciones cuando el usuario lo pide y se comprueban por suma SHA-256.

Los ejecuta **ONNX Runtime Web** (MIT, © Microsoft). Los PDF los abre **PDF.js** (Apache-2.0, © Mozilla y colaboradores).

## Edición para navegador

Usa **sql.js** (MIT, © los autores de sql.js), que contiene SQLite (dominio público).

## Letras

**Inter** y **Newsreader**, [SIL Open Font License 1.1](https://openfontlicense.org), en los paquetes de Fontsource.

## Bibliotecas

React y React DOM (MIT), Lucide (ISC), Zod (MIT), semver (ISC), electron-updater (MIT), Electron (MIT, con los avisos de Chromium en su distribución). El inventario completo está en `legal/dependency-inventory.json` y los textos en `legal/THIRD_PARTY_LICENSES.txt`; se generan con `npm run licenses`.
