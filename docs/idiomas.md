# Idiomas

El código lleva cada texto en español y en inglés: `t("Hola", "Hello")`. Los demás idiomas salen del inglés, con un diccionario en `shared/locales/<idioma>.json`. Los valores se escriben `{0}`, `{1}`.

## Corregir una traducción

Cambia el texto en su diccionario y ejecuta `npm test -- i18n`.

## Añadir un idioma

1. Crea `shared/locales/<idioma>.json`.
2. Añádelo a `Language` en `shared/api.ts` y a las tablas de `shared/i18n.ts`: nombre, diccionario y, si no usa letras, nombres de las notas.
3. Añade su nombre en inglés en `shared/ai/music.ts`.
4. Traduce la teoría: `src/theory/<idioma>/01.md` a `13.md`, con los mismos temas, figuras y preguntas. `npm test -- theory` comprueba que coinciden.
5. `node scripts/texts.mjs` dice qué falta; `node scripts/texts.mjs dump textos.tsv` los escribe todos.

El francés y el portugués de Brasil no han sido revisados todavía por hablantes nativos.
