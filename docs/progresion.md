# Progresión del curso desde cero

Por qué el curso va en este orden y qué se comprueba. Revisado el 29 de diciembre de 2026. Falta que lo pruebe un profesor de piano con alumnos reales.

## Qué se ha consultado

Páginas públicas, reseñas y resúmenes; no se han probado los cursos de pago ni se han leído todos los estudios completos.

| Fuente | Qué describe | Qué se toma |
| --- | --- | --- |
| Simply Piano ([reseña](https://www.pianodreamers.com/simply-piano-review/), [otra](https://pianistscompass.org/reviews/apps/simply-piano/)) | Del do central a cinco notas en una posición y, al final, una canción. Después, pocas notas por mano, dos octavas, otras posiciones y la escala | Una posición cada vez; cada grupo acaba en una canción |
| Flowkey ([principiantes](https://www.flowkey.com/en/piano-lessons-for-beginners), [cursos](https://www.flowkey.com/en/online-piano-lessons)) | Grupos de negras y do central; una mano, la otra y luego las dos. La lectura se entrena aparte | Teclado antes que papel, y lectura con módulos propios |
| Piano Marvel ([reseña](https://timtopham.com/piano-marvel-the-creative-online-piano-lesson-system-product-review/), [otra](https://homeschoolpicks.com/electives/piano-marvel-review-homeschool/)) | Niveles en secciones, imitación, piezas por posición y repaso | Repasos que mezclan lo anterior |
| [Tesis de Ottawa](https://ruor.uottawa.ca/items/91b91a8b-a32c-4b1c-b5d2-6127d321ef65) | Con niños de 7 a 11 años, quienes empezaron desde el do central leyeron mejor, en la mayoría de las pruebas, que quienes empezaron por distancias | Primero, pocas notas fijas; la lectura por distancia, después |
| [Tesis de UCL](https://discovery.ucl.ac.uk/10169386/9/Chapman_10169386_Thesis_edited.pdf) | Leer y tocar a la vez es una tarea mental compleja | Reconocer la nota antes de tocarla |
| [Clarinetistas](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027/) | Alternar ejercicios puede ayudar; muestra pequeña | Alternar tarjetas, teclado y melodías |

La evidencia sobre [espaciar el estudio](https://journals.sagepub.com/doi/abs/10.1177/0022429420908312) en música no es concluyente. No se ha encontrado ningún estudio que mida cómo retirar luces y números en principiantes de piano. Eso es una decisión propia.

## Qué fallaba

- Once notas de la clave de sol en tres lecciones: «Notas en las líneas» presentaba cinco de golpe y preguntaba otras que nadie había enseñado.
- «Sin ayuda en las teclas» no era verdad: la tecla siguiente seguía iluminada, así que se aprobaba sin leer y se fallaba justo después.
- Líneas y espacios se tocaban con la mano abierta casi una novena.
- La primera melodía pedía ir a tempo antes de explicar el pulso.
- Las corcheas y los puntillos llegaban antes que la primera nota escrita.
- Las dos manos en paralelo iban antes que en espejo, que es más fácil.
- El paso del pulgar no tenía ejercicios de preparación.

## El orden

| Módulo | Lecciones | Lo nuevo |
| --- | --- | --- |
| El sonido | 7 | Sentarse, oír y una canción por imitación |
| Las siete notas | 12 | Dos o tres teclas por lección |
| Dedos que obedecen | 8 | Cada dedo, cada mano y por turnos, sin leer |
| El pulso y el ritmo | 9 | Negras, blancas, redondas y silencios |
| Leer música | 14 | Sol, do, re, mi y fa, de una en una |
| Más ritmo | 9 | Compás de tres, corcheas y puntillo, con notas ya sabidas |
| El pentagrama completo | 15 | La y si, do y re, mi y fa; después líneas y espacios |
| La clave de fa, sin prisa | 12 | Lo mismo con la izquierda |
| Las dos claves a la vez | 7 | Cambiar de clave y leer algo nuevo |
| Las dos manos | 11 | Turnos, espejo, nota larga, paralelo y ritmos distintos |
| Moverse por el teclado | 17 | Elegir dedo, preparar el pulgar, pasarlo y usarlo en una melodía |

Después, las teclas negras, escalas, intervalos, acordes y armonía tienen lecciones de refuerzo intercaladas.

## Cómo se retiran las ayudas

1. **Con luces:** se ilumina la tecla y se ve su nombre.
2. **Tarjetas:** decir el nombre de la nota y después tocarla, solo con notas ya enseñadas. La que se falla vuelve dos tarjetas más tarde.
3. **Sin luces:** solo la partitura. Si se falla dos veces la misma nota, se ilumina.
4. **Sin números:** la partitura solo dice el primer dedo.
5. **Con pulso:** sin luces y sin esperar.

Desde «Las dos manos», todo lo que no se presenta con luces se lee de la partitura, también en las etapas siguientes.

## Qué se comprueba solo

`tests/progression.test.ts` falla si, en la primera etapa:

- se pide leer una nota que ninguna lección ha presentado, o una lección presenta más de tres;
- aparece antes de su lección el tempo, las corcheas, el puntillo, el compás de tres, las teclas negras, dos teclas a la vez, la mano izquierda o las dos juntas;
- una posición pide estirar la mano o cruzar el pulgar antes de enseñarlo;
- pasan más de ocho lecciones sin repaso, o los ejercicios del día se adelantan al curso.

En el curso entero, falla si:

- después de la primera etapa se pide leer sin luces una nota que nadie ha presentado, también las de líneas suplementarias;
- se pide tocar una obra larga con algún compás que no se ha trabajado antes;
- pasan más de tres lecciones seguidas sin nada que leer, tocar o contestar sin luces, o las luces pasan del 55 % de los ejercicios tocados de una etapa;
- las dos manos hacen una escala antes que cada una por separado, o una obra grande llega antes que su escalón.

# Etapas dos a cinco

## Qué fallaba

- Casi todo se tocaba con luces: 214 ejercicios frente a 21 leídos.
- Se pedían notas fuera del pentagrama sin haberlas presentado.
- Los acordes se preguntaban desde las doce teclas a la vez.
- Cada técnica se presentaba una vez y no volvía; las obras servían para estrenarla, no para afianzarla.
- En «la obra entera» había compases que ninguna lección había trabajado: 371 en total, 351 de ellos en la quinta etapa.

## Qué se ha hecho

| Etapa | Lecciones antes | Ahora | Lo principal |
| --- | --- | --- | --- |
| 2 | 53 | 94 | Módulo de notas fuera del pentagrama, armadura, acordes de seis en seis y primeras obras enteras |
| 3 | 49 | 76 | Preparación de trinos, voces y terceras; séptimas en más tonos; piezas de Satie, Bach, Chopin, Schubert y Clementi |
| 4 | 54 | 78 | Abrir la mano, alternar antes de superponer ritmos, colores comparados y piezas antes de «Claro de luna» |
| 5 | 24 | 49 | Un escalón más fácil antes de cada obra grande y todos sus compases trabajados |

Cada técnica sigue el mismo camino: una mano, las dos, con pulso y dentro de una pieza. Las luces solo presentan: lo último que pide una lección se lee de la partitura.

Las obras de las etapas cuatro y cinco que empezaban con las dos manos a la vez pasan antes por cada una (`APART` en `src/music/course.ts`), salvo las que son una sola línea repartida entre las dos.

# Una canción al final de cada bloque

Dieciséis lecciones más, una por bloque de la primera etapa; el primero y el último ya acababan con el Himno de la alegría. Con ellas la etapa tiene 192 lecciones y el curso 489. Están en `src/music/songs.ts`.

- **Siempre los mismos pasos:** escuchar, una mano, la otra, las dos despacio y entera con pulso. Las dos primeras canciones van sin pulso, porque aún no se ha enseñado.
- **Nada nuevo:** una prueba comprueba que sus notas y sus ritmos ya se han presentado.
- **Suena a música desde el principio:** mientras solo se usa una mano, la app toca la otra.
- **Primero la derecha, después la izquierda, por turnos y al final las dos.** «Jingle Bells» vuelve con las dos manos.
- Al terminarlas quedan en «Canciones que ya sé tocar», en el curso y en el progreso.
