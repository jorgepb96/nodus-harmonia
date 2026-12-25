# Pruebas

Qué comprueba cada una está en la [arquitectura](arquitectura.md#pruebas). Las de escritorio necesitan `npm run build` antes. Una sola: `npm run test:e2e -- "technique"`.

## Medidas aparte

No aprueban ni suspenden: miden.

| | Resultado, diciembre de 2026 |
| --- | --- |
| `check-omr.ts`, partituras grabadas limpias con cuatro tipos de letra | Altura correcta en el 96–98 % de las notas; altura y pulso, 87–95 % |
| `check-omr.ts`, fotos simuladas | Altura, 64–94 %; altura y pulso, 52–93 %. Mal en piezas densas |
| `check-fingering.ts`, frente a dedos impresos | Coincide en el 63 % de las notas; hay más de una digitación buena |
| `check-simplify.ts`, 136 piezas | Conserva el 97,5 % de las notas de la melodía |


## Lector de partituras impresas

Su prueba en la app real se omite si faltan los modelos. Descarga los dos ZIP que indica `electron/reader.ts` y guárdalos como `.cache/reader/encoder.zip` y `.cache/reader/decoder.zip`.

## Sin probar

Lo que falta con piano, micrófono y sistemas reales está en la [hoja de ruta](hoja-de-ruta.md).
