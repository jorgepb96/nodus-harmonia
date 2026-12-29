# Repertorio

1.154 obras en 1.757 versiones (diciembre de 2026): 839 clásicas, 121 populares, 55 de Navidad, 48 infantiles, 47 del mundo, 22 himnos, 20 espirituales y 2 de ragtime. Hay 297 obras con más de una versión y 373 con alguna de nivel 1 o 2.

Parte de lo popular es solo la melodía, para una mano: 223 obras. La app lo indica en cada versión.

## Qué entra

1. El archivo está marcado como dominio público o CC0 en su origen.
2. **Y la obra también es libre.** La marca la pone quien sube el archivo y no siempre puede darla. Por eso solo entran compositores fallecidos en 1945 o antes, o música tradicional comprobada. Quedan fuera, por ejemplo, bandas sonoras y canciones actuales que en el conjunto figuran como CC0.
3. La propia partitura no contiene un aviso de derechos que lo contradiga.
4. Es para piano, a una o dos manos, y tiene una longitud razonable.
5. Verovio la abre y un alumno simulado la toca entera.

La duración de los derechos varía según el país. En los que usan 80 años o más desde la muerte del autor puede haber obras aún protegidas.

## Sin duplicados

Se descartan las partituras con las mismas notas, aunque cambien título o formato, y las casi iguales. Las que son arreglos distintos se agrupan como versiones de una obra, con siete como máximo.

## Niveles

Del 1 al 10, calculados con notas por segundo, extensión, acordes, saltos, independencia de manos, alteraciones y longitud, y ajustados con piezas de nivel conocido. Son una orientación, no una graduación oficial.

## Versiones más fáciles y estudios

No forman parte de esta biblioteca. Las versiones fáciles las saca la app de una partitura que el usuario elige (`src/music/simplify.ts`), con su melodía y su bajo, y se indican como simplificación automática. Los estudios de Técnica los escribe la app (`src/music/studies.ts`).

## Arreglos fáciles propios

78 versiones son arreglos escritos para Nodus Harmonia: las canciones de la primera etapa y 34 clásicas en dos grados, «muy fácil» y «fácil». Llevan `own` en el catálogo y su identificador empieza por `nh-`. No son partituras de dominio público: tienen la licencia de la app. La melodía es la de la obra; la mano izquierda se escribe a partir de un acorde por compás.

Todas miden 1 o 2 en la escala de la app; la medida no baja de 2 en casi ninguna pieza a dos manos, así que los dos grados se distinguen por el nombre. El script compara cada melodía con las partituras de la misma obra. Nadie ha revisado de oído cómo suenan.

```bash
node scripts/library/easy.mjs --check   # mide y compara, sin escribir
node scripts/library/easy.mjs           # escribe las partituras y el catálogo
```

Los datos están en `src/music/songs.ts` y `scripts/library/easy.ts`.

## Ejemplos del compositor

`public/library/ai/` guarda piezas que escribieron modelos reales durante las pruebas de la app, con el encargo, el modelo y los ajustes de cada una. No se corrigen a mano y no cuentan en el catálogo: solo aparecen en el compositor, presentadas como hechas con IA. Se exportan con `node scripts/examples.mjs <base de datos>`.

## Rehacerlo

```bash
python3 -I scripts/library/select_scores.py …   # candidatas
node scripts/library/analyse.mjs …              # análisis con el motor de la app
python3 -I scripts/library/build_library.py …   # catálogo y partituras
python3 scripts/library/fetch_art.py …          # imágenes de Commons
node scripts/library/build_art.mjs …            # carátulas; siempre después del catálogo
npm run test:scores
```

`scripts/library/extend_library.py` añade melodías tradicionales y versiones fáciles a una biblioteca ya hecha, sin tocar lo que hay; al principio del archivo están sus pasos.

El conjunto original no se guarda en este repositorio.
