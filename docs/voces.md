# Voces de los cursos

Los cursos se leen en voz alta con dos voces de **Gemini 3.8 Flash Lite TTS** (`google/gemini-3.8-flash-lite-tts`, por OpenRouter). Se eligieron escuchándolas y son también las que se usarán en los cursos futuros:

| Voz | Dónde |
| --- | --- |
| **Despina** | Curso de piano, en español de España y en inglés británico |
| **Charon** | Elegida para los cursos; aún no lee ninguno |

El francés y el portugués solo tienen texto. Una voz nueva o un idioma nuevo se graba cuando se decide, no por su cuenta.

## Cómo funciona

- `src/music/spoken.ts` reúne los textos de cada lección y escribe sus símbolos como se leen: «F♯m7♭5» pasa a «fa sostenido menor siete, bemol cinco». Las tandas de preguntas escriben sus textos sobre la marcha y no llevan voz.
- `src/music/coach.ts` guarda lo que se dice al lado de la lección: ánimos, correcciones y hacia dónde está la tecla buena. Se elige una frase distinta cada vez, y cada una tiene su grabación, con un tono más espontáneo.
- `src/engine/stretch.ts` cambia la velocidad de la voz (de 0,75 a 1,50, en Ajustes) sin cambiar su tono.
- `scripts/voices.mjs` graba lo que falta en `public/voice/<idioma>/<clave>.ogg` y quita lo que sobra. La clave sale del texto: al cambiar una frase, su grabación deja de usarse y `npm test` avisa de que falta la nueva.
- `src/voice.ts` lee cada paso al aparecer y calla en cuanto la app va a tocar algo. Mientras habla, el micrófono no cuenta notas.
- La app de iPhone y iPad lleva las mismas grabaciones en AAC, que hace `npm run build:ios`.

## Grabar lo que cambia

```bash
OPENROUTER_API_KEY=… node scripts/voices.mjs
```

`--dry` dice cuánto falta sin pedir nada. `--redo clave,clave` repite grabaciones que no han quedado bien. La clave se lee del entorno y no se guarda en ningún sitio.
