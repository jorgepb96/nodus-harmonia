# Arquitectura

Electron, React y TypeScript. Sin servidor.

```
electron/        proceso principal: ventana, SQLite, archivos, actualizaciones, avisos
shared/          tipos, reglas e idiomas comunes a los dos procesos
src/engine/      motor, sin React: modelo, juez, sesión, transporte, MIDI, sonido, grabado
src/music/       curso, ejercicios, estudios, biblioteca, importación, compositor
src/theory/      teoría musical y del piano: textos por idioma y sus figuras
src/omr/         lectura de partituras impresas
src/web/         lo que cambia en el navegador: SQLite (sql.js) guardado en IndexedDB
src/components/  piezas de interfaz        src/screens/   pantallas
scripts/library/ construcción de la biblioteca (no viaja con la app)
```

## Decisiones

| Tema | Elección | Motivo |
| --- | --- | --- |
| Notación | Verovio, no OpenSheetMusicDisplay | Da el dibujo, el mapa temporal con repeticiones y el identificador de cada nota: con eso se colorea justo la nota tocada. Trabaja en un hilo aparte |
| MIDI | Web MIDI | Chromium lo trae en macOS, Windows y Linux, con marca de tiempo por mensaje. `MidiHub` recibe el acceso desde fuera, así que se puede cambiar por uno nativo |
| Sonido | Web Audio con muestras propias | Un solo reloj para sonido, metrónomo y evaluación |
| Datos | `node:sqlite` | Va dentro de Electron: nada que compilar por plataforma |
| Perfiles | Un archivo de datos y una carpeta de claves por persona | No hay consulta que pueda mezclar a dos personas. El primero sigue en `harmonia.db` y `secrets/`; los demás, en `profiles/<id>/`. Cada ventana dice de qué perfil es y el proceso principal no atiende a la de otro |

## Una nota, de la tecla a la pantalla

1. `midi.ts` lee el mensaje con su marca de tiempo, filtra el canal y descarta el eco de lo que la app acaba de enviar.
2. `audio.ts` decide dónde suena. El piano ya suena por sí mismo: el ordenador solo se suma si se le pide.
3. `session.ts` resta la edad del mensaje y la latencia medida, y pregunta al juez.
4. `practice.ts` decide a qué nota corresponde. En modo guiado admite el acorde en cualquier orden; a tempo, busca la nota pendiente más adecuada dentro del margen.
5. `sheet.ts` colorea la nota. React no interviene en ese camino.

`coach.ts` estima las capacidades, elige la sesión del día, recupera los compases que fallaron otro día y ajusta el tempo. `shared/review.ts` decide cuándo vuelve una pieza dominada (3, 7, 16, 35, 75 y 150 días). `take.ts` guarda y reproduce lo tocado, `recap.ts` resume la semana y calcula la próxima meta, y `shared/streak.ts` cuenta la racha con sus descansos. `difficulty.ts` calcula nivel, dificultad por mano y técnicas.

## Teclados con menos teclas

`fit.ts` cambia la partitura al abrirla, en el hilo del grabador, y no guarda nada: la original es la misma. Si una mano pasa buena parte de la obra fuera, se mueve entera por octavas. Si no, sube o baja el pasaje que se sale, siempre que quepa y las manos no se crucen, y en último caso la nota suelta. En un acorde se quita la que quede repetida. Las alteraciones se vuelven a escribir en los compases tocados. `npm run test:scores` lo comprueba con todas las partituras en 49, 61, 73 y 76 teclas.

## Camino de una pieza, lectura semanal y sincronización

- **Camino** (`src/engine/path.ts`): fragmentos de 4 u 8 compases, cada mano, las dos, unión con el anterior, tres tempos y la pasada sin ayudas. No se guarda qué pasos están hechos: se deduce de los resultados, así que vale también lo tocado fuera del camino y no hay nada más que sincronizar.
- **Lectura a primera vista** (`src/engine/sight.ts`): tres fragmentos por semana ISO, de obras no tocadas. El nivel sube o baja con la media de la última semana completa.
- **Duración** (`Judge.noteOff`): se compara lo que se mantiene la tecla con lo escrito. Las ligaduras piden unir y los puntos, soltar. Con micrófono o con el pedal pisado no se mide. Pesa un 10 % de la nota.
- **Sincronización** (`electron/sync.ts`, `merge.ts`, `mdns.ts`): Bonjour para encontrarse, X25519 con un código de seis cifras para emparejarse y AES-256-GCM para lo demás. Se unen datos, no copias: gana el cambio más reciente y los minutos se suman por dispositivo. El móvil despierto se queda en la línea (`wait`): cuando algo cambia en el ordenador, o al pulsar el botón de sincronizar, este le avisa y el móvil viene. Se puede emparejar desde la bienvenida. El vínculo es entre dispositivos y cada mensaje dice de qué perfil son los datos (`to`): la lista de perfiles se crea en los dos, los datos viajan solo para el que está abierto en el móvil, y quién es quién lo guarda el móvil (`src/web/guest.ts`). Se empareja por nombre o preguntando, nunca por estar abierto; un perfil borrado en un lado no vuelve ni se borra en el otro.
- **Varios dispositivos a la vez**: el ordenador es el centro y cada iPhone o iPad se une con él. Solo avisa a los demás cuando lo recibido cambia algo; si alguno estaba ocupado, se entera en cuanto vuelve a esperar.
- **iPhone y iPad** (`ios/`): la edición web dentro de una app nativa, con el mismo almacén. WebKit no tiene Web MIDI: `Midi.swift` lleva CoreMIDI (USB y Bluetooth) a la página y `src/web/midi.ts` lo ofrece con la misma forma que el navegador, así que `MidiHub` no cambia. Los textos de la ficha y de TestFlight están en `ios/store/`. Cada subida a Apple necesita un número de compilación nuevo en `ios/project.yml`. iOS manda el sonido a un piano USB en cuanto se enchufa y ofrece además una sesión MIDI de red que no es ningún piano: `Midi.swift` descarta la segunda y, si el sonido se pide en el dispositivo, lo devuelve al altavoz. Cada cambio de salida puede parar el reloj del `AudioContext` sin decirlo; `Synth.mend` lo nota y lo reabre.

## Interpretar, anotar e improvisar

- **Modo partitura** (`src/screens/Stage.tsx`): páginas grabadas una vez y fijas. Los fallos se guardan mientras se toca y se dibujan al final.
- **Interpretación libre** (`src/engine/follow.ts`): `Follower` sigue por dónde va quien toca para pasar la página, sin juzgar. Al acabar, `readPerformance` compara las notas y calcula el tempo de cada compás. No hay margen de tiempo: el rubato no cuenta como fallo.
- **Margen de ritmo**: depende del tempo y de la figura. El ritmo es un requisito para dominar una pieza. El pedal tiene tres estados: usado, no usado y sin poder evaluarse, este último cuando nunca ha llegado una señal de pedal de ese piano.
- **Anotaciones** (`shared/annotations.ts`, `src/engine/pencil.ts`): se atan a compases y notas de la obra, no a su posición en pantalla, y se sincronizan como el resto. Los compases difíciles vuelven con intervalos crecientes.
- **PDF** (`src/paper.ts`, `src/engine/pdf.ts`): se genera en el dispositivo. `src/music/rights.ts` decide según la licencia de la edición: permitido, preguntar o no. La procedencia y la licencia van al pie.
- **Grabaciones** (`shared/performances.ts`): notas y pedal, no sonido. Se conservan las 20 últimas de cada pieza y salen como archivo MIDI.
- **Improvisar** (`src/music/jams.ts`, `src/engine/jam.ts`): los acompañamientos son recetas propias (acordes, ritmo y escala) que se transportan a cualquier tono. El reproductor programa tiempo a tiempo para cambiar de tono o de tempo sin perder el pulso.

## MIDI

Un teclado dividido, con la octava cambiada o transpuesto manda otro número que el de la tecla. «Comprobar las teclas» (Ajustes > Piano) pide todas las blancas de izquierda a derecha y `keymap.ts` deduce qué tecla corresponde a cada canal y número. La corrección se guarda en `midi.fix`, con el nombre del piano, y `MidiHub.receive` la aplica después de descartar el eco. Una segunda voz de la misma tecla (otro canal, misma fuerza, hasta 2 ms, a octavas exactas) no cuenta como otra nota. Tres notas correctas seguidas en otra octava avisan al usuario (`src/octaves.ts`). Con un piano por cable que ya ha sonado, el micrófono no cuenta.

Con el sonido solo en el dispositivo, `MidiHub.local(false)` manda Local Control (CC 122) a 0 para que el piano no suene por su cuenta, y a 127 al cambiar de salida, soltar el puerto o cerrar la app.

- Note On con velocidad 0 cuenta como Note Off.
- Al desconectar se sueltan las teclas pisadas y el pedal; al volver, el piano se reconoce por identificador o por nombre.
- Lo que se envía al piano sale en su momento, no antes: así una pausa no deja notas en el cable. Al parar se apaga cada nota, el pedal y se envía CC 123.

## Seguridad

Ventana sin Node, con aislamiento, sandbox y política de contenido. Los canales tienen una lista cerrada y validan sus datos. Solo se abren enlaces HTTPS, en el navegador. Los archivos importados se tratan como datos ajenos: tamaño limitado, suma de comprobación en los ZIP y nada se ejecuta.

## Pruebas

| | Qué comprueba |
| --- | --- |
| `npm test` | Motor, curso, ejercicios, biblioteca, importación, datos, actualizaciones e idiomas |
| `npm run test:scores` | Cada partitura, tocada entera por alumnos simulados: guiado, a tempo y con fallos |
| `npm run test:e2e` | La app real: bienvenida, las 489 lecciones, la teoría, la prueba de nivel, los 12 ejercicios, práctica, MIDI, importación, copias, novedades, y todas las pantallas en español e inglés, dos temas y cuatro anchos |
| `npm run test:scores:e2e` | Cada partitura, abierta y empezada en la app real |
| `npm run test:web:e2e` | La edición para navegador en Chrome: uso, copias, sin conexión y todas las pantallas en francés y portugués |
| `npm run test:updates:e2e` | El protocolo de actualización contra un servidor local |

Más detalle en [pruebas](pruebas.md).

**El piano de todas estas pruebas es simulado.** No dicen nada de un cable, un controlador o un teclado reales; eso se anota aparte en la [hoja de ruta](hoja-de-ruta.md).

En cada PR, siete máquinas de Linux se reparten todos los recorridos (`SHARD=k/n`) y cada sistema ejecuta, con la app instalada, los que dependen de él: ventanas, archivos, MIDI, micrófono y sonido. Al publicar solo se comprueba que cada paquete firmado se instala, arranca, deja practicar y suena, porque el código ya ha pasado. Una vez por semana todos los recorridos se ejecutan en todos los sistemas.
