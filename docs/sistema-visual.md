# Sistema visual

Harmonia comparte armazón con Nodus Research, Imago y TESTify para que se reconozca como parte de la misma familia.

## Lo común

- Barra superior de 48 px: logotipo que pliega el menú, píldora central con el nombre de la app y su ficha, e iconos a la derecha.
- Menú lateral de 248 px (62 plegado): opción activa rellena, contadores grises y grupo plegable en versalitas.
- Grises neutros (`#FAFAFA` y `#0A0A0A`), bordes de 1 px, botones de radio 8, tarjetas de 13 a 16, Inter.
- Inicio con panel de presentación, «Siguiente paso», cifras y próximas acciones.

## Lo propio

- **Violeta** `#6D28D9` (en oscuro `#7C3AED`, y `#C4B5FD` para texto).
- **Logotipo Círculo:** doce teclas en círculo, como las doce notas, con la N de Nodus.
- **Newsreader** solo en las carátulas, sobre obras de Wikimedia Commons.
- **Pantalla de práctica** a ventana completa, sin menú. Se sale con la X de arriba a la derecha o con Escape.

## Ilustraciones

- Cada bloque de Curso, Teoría, Ejercicios y Técnica tiene una imagen distinta dentro de su sección, y algunas lecciones y temas llevan otra. Explican algo: mecanismos, anatomía de la mano, manuscritos, instrumentos.
- Todas son de Wikimedia Commons, en dominio público o CC0. `src/plates.ts` guarda el texto, el autor, la licencia y la página de cada una; los archivos están en `public/plates`, en WebP y con menos de 200 KB.
- En las lecciones solo van en pasos que únicamente tienen texto. Ningún paso puede necesitar desplazamiento por culpa de una imagen: se comprueba con `node scripts/fit-lessons.mjs` en móviles y tablets.

## Colores con significado

| Color | Significa |
| --- | --- |
| Violeta | Lo que toca ahora; mano derecha |
| Ámbar | Mano izquierda; a destiempo; logros |
| Verde | Bien |
| Rojo | Fallo |

El color nunca va solo: hay texto, posición o forma que dicen lo mismo.

## Accesibilidad

Todo se maneja con teclado, cada control tiene nombre, se respeta la preferencia de menos movimiento y la interfaz se adapta hasta 400 px de ancho.
