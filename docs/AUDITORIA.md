# Auditoría de reglas — Sekigahara (reglamento GMT 2016)

Método: 6000 partidas de autoaprendizaje completas (2.726.993 decisiones) en las que un auditor independiente reimplementa cada frase del reglamento y la comprueba en vivo. evento a evento.
Resultado: 37.799.318 comprobaciones. 0 violaciones. 0 caídas del motor.

Además: prueba diferencial del movimiento (el motor y un oráculo independiente aceptan/rechazan exactamente los mismos planes: ~670 000 por cada 300 partidas), 11 escenarios montados a mano (`scenarios.js`) y prueba de mutaciones (`mutate.py`): se inyectan unos 30 errores deliberados en el motor: el auditor en partidas aleatorias detecta todos salvo tres. De esos tres, dos (Hideyori no es el último en caer; victoria instantánea doble) son tan raros que los cubren los escenarios montados a mano, y uno es equivalente (el empate en la puja es imposible porque Ishida usa números impares y Tokugawa pares).

## Correcciones hechas al motor gracias a la auditoría

1. Preparación: cada jugador empieza con 5 cartas (5.1); el motor daba 6 a Tokugawa. La sexta por castillos es solo en refuerzos (6.2).
2. El número de bajas/cartas de los eventos se sobrescribía con el índice del evento; falseaba cifras mostradas (p. ej. arrolladas).
3. Desafío de Lealtad (8.6.1): si el jugador puede mostrar otra carta capaz, el bloque sigue leal; ahora es automático (con popup previo) en lugar de opcional.
4. Una pila (lugar) cuenta una sola vez por fase de movimiento; sus bloques restantes pueden salir en grupos distintos dentro de esa misma activación (7.3.1).
5. Retiradas: los orígenes de entrada se fijan al empezar la batalla (incluidos los bloques que luego mueren), como pide 8.8.2 y 8.8.3.
6. Reposición de cartas: las cartas jugadas se descartan una sola vez antes de un combate encadenado.

## Reglas auditadas

| Regla | Comprobaciones | Violaciones |
|---|---:|---:|
| **R5.1a** Preparación: cada jugador roba 5 cartas (5.1) | 6.000 | 0 |
| **R5.1b** Preparación: 4 bloques en cada Caja de Reclutamiento (5.2.3) | 6.000 | 0 |
| **R5.1c** Preparación: 5 bloques Mōri boca arriba en su caja; discos en Osaka/Ueda (5.1. 9.1. 9.2) | 6.000 | 0 |
| **R5.2** Preparación: bloques de despliegue fijo y aleatorio en sus lugares (5.2.1. 5.2.2) | 6.000 | 0 |
| **R6.2a** Refuerzos: se descarta la mitad de la mano. redondeando hacia abajo (6.2) | 46.030 | 0 |
| **R6.2b** Refuerzos: se roban 5 cartas. 6 si se controlan más castillos (6.2) | 63.718 | 0 |
| **R6.2c** Refuerzos: bloques 2/2/2/1/1/1 por semana. +1 con más recursos. ambos si empatan; sin refuerzos en la semana 1 (6.2) | 63.718 | 0 |
| **R6.3** Puja: gana el número mayor. ambas cartas se descartan. el ganador elige quién mueve primero ambos turnos (6.3) | 37.859 | 0 |
| **R6.4** Orden de fases: primero Mov+Combate del primer jugador. luego el segundo; igual orden en A y B (6.1. 6.4) | 223.235 | 0 |
| **R7.1a** Movimiento: ninguno / mínimo 1 pila o reclutar / limitado 3 pilas / total todas + reclutar; coste en cartas 0/0/1/2 (7.1) | 643.995 | 0 |
| **R7.2a** Reclutar: máximo una vez por turno; en mínimo/limitado sustituye a un movimiento (7.2) | 82.008 | 0 |
| **R7.2b** Reclutar: solo en lugares de reclutamiento amigos; A=todos del mismo daimyo con su mon. B=un bloque (7.2) | 82.008 | 0 |
| **R7.2c** Reclutar: los bloques reclutados no se mueven ese turno; no se recluta en combate iniciado desde la caja (7.2) | 495.473 | 0 |
| **R7.3a** Movimiento: ningún bloque en más de un movimiento por turno; ningún tramo de carretera usado dos veces por fase (7.3.1) | 990.946 | 0 |
| **R7.3b** Movimiento: distancia = 1 +1 autopista +1 liderazgo (líder. castillo alineado y controlado o capital del color) +1 marcha forzada − penalización por tamaño (7.3.3-7.3.6) | 495.473 | 0 |
| **R7.D** Movimiento: prueba diferencial — el motor acepta/rechaza exactamente los mismos planes que un oráculo independiente del reglamento (7.3.1-7.3.6. 7.4. 8.9.6) | 22.154.767 | 0 |
| **R7.3d** Movimiento: marcha forzada cuesta 1 carta y el grupo no suelta bloques (7.3.3) | 495.473 | 0 |
| **R7.3e** Movimiento: hay que detenerse ante el enemigo salvo arrollada posible (7.3.2) | 495.473 | 0 |
| **R7.3f** Movimiento: los bloques sitiados no pueden salir del castillo (8.9.6) | 495.473 | 0 |
| **R7.4a** Arrollada: ≥4 bloques contra los del enemigo. nunca contra quien controla un castillo; el enemigo muere (7.4) | 2.476 | 0 |
| **R8.1** Combate: se declara en todo lugar con piezas enfrentadas. uno a uno. una vez por fase (8.1) | 289.000 | 0 |
| **R8.2a** Despliegue: carta del mismo mon que el bloque; Ishida/Ii con cualquier carta salvo Desafío; ninguna carta ni bloque dos veces (8.2.2) | 341.754 | 0 |
| **R8.2b** Líder: se despliega sin carta solo mientras ese bando no haya desplegado con carta (8.2.4) | 16.660 | 0 |
| **R8.3** Impacto = mon + 1 por bloque del mismo daimyo ya desplegado en el bando (8.3.2. 8.3.3) | 179.207 | 0 |
| **R8.4a** Ataque especial: carta con espada + caballería/mosquetes → +2 y +2 por cada bloque de ese tipo ya desplegado (8.4.1) | 179.207 | 0 |
| **R8.4b** Carta doble: 1-2 bloques del mismo mon. sin ataque especial; con Ishida/Ii solo un bloque (8.4.2) | 12.221 | 0 |
| **R8.5** Iniciativa: la tiene quien va perdiendo (empate favorece al defensor); tras terminar uno. el otro sigue libremente (8.5) | 164.748 | 0 |
| **R8.6a** Desafío de Lealtad: tras un despliegue con carta del rival; se refuta mostrando otra carta capaz; si no. el bloque deserta (8.6.1) | 21.326 | 0 |
| **R8.6b** Desafío: el bloque desertor no ejecuta ataque especial en el momento de la traición; el impacto pasa al otro bando (8.6.2) | 7.169 | 0 |
| **R8.6c** Desafío: un líder desplegado sin carta es inmune (8.2.4) | 14.157 | 0 |
| **R8.7a** Bajas = ⌊impacto rival / 7⌋ y +1 el perdedor; el empate favorece al defensor (8.7.1. 8.2.1) | 476.366 | 0 |
| **R8.7b** Selección de bajas: primero desertores. luego desplegados. luego no desplegados; ataca primero el atacante (8.7.2) | 198.106 | 0 |
| **R8.8a** Retirada atacante: a un lugar de donde entraron fuerzas; si no. a cualquiera adyacente; nunca a cajas (8.8.2) | 34.689 | 0 |
| **R8.8b** Retirada defensor: a lugar sin enemigos y de donde no entró el enemigo; si no. a cualquiera adyacente (8.8.3) | 15.912 | 0 |
| **R8.8c** Retirada al castillo: solo quien lo controlaba antes del combate. hasta 2 bloques; el resto como grupo (8.8.4) | 1.206 | 0 |
| **R8.9a** Asedio: el dueño con ≤2 bloques elige dentro/fuera; si el activo se queda dentro no hay combate (8.9.1. 8.9.2) | 41.425 | 0 |
| **R8.9b** Asedio: el atacante despliega sin límite. sin ataque especial ni Desafío. el defensor no juega cartas (8.9.4. 8.9.5) | 207.823 | 0 |
| **R8.9c** Asedio: una baja por cada 7 de impacto; sin daño al atacante; Hideyori el último; Sanada puede sustituir a un bloque (8.9.4. 9.1. 9.2) | 68.223 | 0 |
| **R8.9d** Asedio: si todo lo de dentro muere el castillo cae; si no. coexisten y el dueño queda sitiado (8.9.4) | 188 | 0 |
| **R8.10a** Reposición tras batalla: cartas jugadas + ⌊bajas/2⌋ para cada bando (8.10) | 194.456 | 0 |
| **R8.10b** Reposición tras asedio: el atacante repone lo jugado; el defensor roba 1 por bloque perdido. no por disco (8.10. 8.9.4) | 68.160 | 0 |
| **R9.3** Mōri: por cada carta sacrificada llega un bloque Mōri a Osaka. el líder el último; Tokugawa al atacar Osaka hace aparecer a todos (9.3) | 52.348 | 0 |
| **R4.3** Castillos: controla quien tiene bloques y el otro no; si nadie. vuelve a su alineación natural (4.3) | 2.726.993 | 0 |
| **R4.2** Recursos: controla el último que movió bloques por o hacia el lugar (4.2) | 135.863 | 0 |
| **R2.1** Victoria instantánea: Ieyasu muerto→Ishida; Mitsunari muerto o Hideyori capturado→Tokugawa; si ambos. Ishida (2.1) | 1.882 | 0 |
| **R2.2** Final: 2 PV por castillo y 1 por recurso; empate para Ishida (2.2) | 4.118 | 0 |
| **R3.3** Cartas: sin duplicados ni pérdidas; el mazo agotado se rebaraja con los descartes (3.3) | 2.726.993 | 0 |
| **R3.2** Bloques: conservación (96 bloques) y bajas definitivas (8.7.3) | 2.726.993 | 0 |

## Ronda v3 (IA ampliada + generador aleatorio separado)

- 6000 partidas nuevas de autoaprendizaje desde cero con la IA ampliada: 2.279.622 decisiones, 30.181.032 comprobaciones, **0 violaciones, 0 caídas**, las 48 reglas comprobadas.
- Fallo encontrado y corregido: la IA consumía el generador aleatorio del propio juego al muestrear candidatos, de modo que al reproducir una partida solo con las respuestas guardadas (continuar partida, deshacer, repetir turno) las cartas robadas podían no coincidir. Ahora la IA usa un flujo aparte (`arand`). Comprobado: la repetición determinista de 15 partidas completas da eventos idénticos.
- Decisiones que antes eran fijas y ahora salen de la política aprendida: carta de marcha forzada, soltar bloques por el camino, carta del Desafío de Lealtad, y qué bloques se quedan en el castillo al retirarse. Nuevos rasgos de decisión: sacrificio (ataque desventajoso), posicionamiento hacia castillos rivales, presión/apoyo en el destino y coste en cartas.
- Niveles reentrenados (v3): Medio gana al Fácil el 63%, Difícil gana al Medio el 95% y al Fácil el 99%.

## Decisiones de interpretación (reglamento ambiguo; se sigue la filosofía del diseño)

- Los discos cuentan como unidades presentes para el control del castillo (8.9.4: el castillo solo cae si mueren bloques y discos).
- Una arrollada o retirada reclama recursos al pasar; reclutar no (4.2: "mover un bloque a o por el lugar").
- Los orígenes de retirada incluyen a los bloques que murieron en la batalla (entraron al combate desde allí).
- No hay expansión en esta versión: no se ha encontrado su reglamento; se añadirá si se aporta.

## Ronda v4 — auditoría frase a frase (14-dic)

Se ha cruzado cada frase con efecto de juego de las secciones 2–9 del reglamento y de la hoja de ayuda con el motor (ver `AUDITORIA_FRASE_A_FRASE.md`, ~150 cláusulas).
Resultado: 3 fallos del motor y 1 de equidad de la IA, todos corregidos:

1. **9.3** — los Mōri que aparecen al atacar Tokugawa Osaka podían moverse en la fase de Ishida del mismo turno. Regla nueva R9.3b + escenario (falla con el motor anterior, pasa con el nuevo; mutación detectada).
2. **7.3.4** — el líder se revelaba siempre aunque un castillo/capital alineado diera ya el liderazgo. Ahora el jugador elige (botón «Liderazgo: castillo/capital»); la IA lo decide por aprendizaje (característica nueva nº 33). Regla nueva R7.3g (mutación detectada: 953 violaciones).
3. **8.2.1 / 3.1** — los bloques revelados no volvían a ocultarse. Ahora `conceal()` al terminar cada combate y cada fase de movimiento.
4. **Equidad de la IA** — usaba la fuerza real de los bloques ocultos del rival para valorar movimientos; ahora solo ve lo revelado.

Comprobaciones: 3000 partidas nuevas (semilla 7.300.000): 0 violaciones, 0 caídas, 50 reglas; 17 escenarios a mano OK; mutaciones de las dos reglas nuevas detectadas. Niveles de IA tras el cambio: Medio gana al Fácil 72 %, Difícil gana al Medio 93 % y al Fácil 98 %.

## Ronda v4c — oráculo independiente (14-dic)

`oracle.js` + `run_oracle.js`: oráculo que **solo lee el registro de eventos** de cada partida y las tablas de datos (bloques y cartas); no importa ni reutiliza el código del motor ni su estado (salvo el estado final para recontar PV). Recalcula desde el texto del reglamento: puja de orden (6.3), refuerzos (6.2), despliegues (8.3: carta/daimyo, dobles, líderes gratis), Impacto (8.4: monº +1 por daimyo previo, ataque especial +2 y +2 por previo), totales, ganador con empate al defensor (8.5), bajas ⌊impacto/7⌋ +1 al perdedor (8.7), desafío de lealtad con traspaso de tabla (8.6), reposición de cartas (8.10), asedio (8.9), bloques muertos que no actúan, victoria por PV con empate para Ishida (2.2) y recuento de PV final.

Resultado: 1000 partidas (niveles fácil/medio/difícil mezclados) 0 violaciones; 3000 partidas con otras semillas 0 violaciones.
Falsos positivos del oráculo resueltos en el triage (el motor tenía razón): bloques Ishida/Ii casan con cualquier carta; la mano tras refuerzo es ≥5 (se roban 5/6 *además* de lo que queda tras descartar la mitad); los bloques desertores llevan su Impacto a la tabla del retador (8.6.1).
Prueba de mutación (5 fallos introducidos a propósito en una copia del motor, todos detectados): divisor 7→6 (17 viol.), empate a favor del atacante (169), reposición ⌈⌉ en vez de ⌊⌋ (763), bono de daimyo limitado a +1 (69), divisor del asedio (1).
Uso: `node run_oracle.js N` (`SEED0=…`, `MUT=imp` para mutar).

## Ronda v4d — el oráculo cubre todo el reglamento (14-dic)

`oracle_world.js` (+ `oracle.js`, `run_oracle.js`): el oráculo mantiene **su propio modelo del tablero** reconstruido solo desde el registro de eventos (posiciones de bloques —incluidos los bloques sacados al azar, que adopta su identidad al actuar—, discos, caja Mōri, caja de reclutamiento, cubos de recursos, poseedor de cada castillo y mano de cartas de cada bando) y comprueba, con reglas transcritas del reglamento:

- **Estructura (6):** semanas 1–7, turnos A/B, orden de fases, puja, refuerzos exactos (cartas = ⌈mano/2⌉ + 5 + 1 por más castillos; bloques = base de la semana + 1 por más recursos, ambos en empate), descarte de la mitad, mano final igual al modelo.
- **Movimiento (7):** nivel y cartas pagadas, nº de grupos por nivel (un grupo = un lugar), reclutar como máximo una vez y no con movimiento nulo, bloques frescos/ya movidos/sitiados, carreteras contiguas, tramos usados una sola vez, distancia por bloque (base + autopista en TODO su recorrido + liderazgo + marcha forzada − tamaño, 17+ no se mueven), declaración del líder solo si se usa, detenerse ante el enemigo, arrolladas exactas (4×, no contra castillo controlado, no contra discos), reclamo de recursos al pasar y al retirarse, reclutamiento (modos A/B, lugar y daimyo, no iniciar combate desde la caja), Mōri (sacrificio, orden, líder el último, aparición al atacar Osaka, no mueven el turno que llegan).
- **Combate (8):** todo combate pendiente se declara, quién puede declararlo, todos los bloques del lugar participan, iniciativa y «no más», un bloque/carta una vez, líder gratis solo antes de la primera carta, Impacto, deserciones, bajas, retiradas (atacante a un origen, defensor a lugar libre, castillo ≤2 y solo el poseedor, contiguo, todos los supervivientes), arrolladas por retirada/reclutamiento, asedio (quién puede, discos, Hideyori el último, castillo cae solo sin defensores), reposición.
- **Fin (2):** victoria instantánea (Mitsunari, Hideyori, Ieyasu; ambos → Ishida) y que la partida no continúe, PV recontados con el modelo propio, estado final de bloques/castillos/cubos igual al del motor.

**Fallos reales del motor encontrados y corregidos:**
1. **Reclutar con movimiento nulo (7.1/7.2):** el motor permitía reclutar tras elegir «ninguno» (0 cartas, sin movimiento); solo se puede con mínimo, limitado o total. (1674 casos en 400 partidas.)
2. **Declaración del líder (7.3.4):** el motor declaraba al líder aunque el liderazgo no hiciera falta para el recorrido; ahora se declara solo si el movimiento lo necesita (y no se elige castillo/capital). (2006 casos.) Actualizados el auditor (R7.3g) y el texto del botón.

**Falsos positivos del oráculo resueltos:** un grupo son todos los bloques movidos desde un lugar (puede dividirse en varios movimientos), las capitales empiezan con su cubo, los bloques de los «?» se adoptan al actuar, la aparición de los Mōri al atacar Osaka no es una arrollada, victoria instantánea corta la partida a mitad de acción.

**Resultados tras las correcciones:** 2500 partidas IA (niveles mezclados) 0 violaciones; 1000 partidas de juego **aleatorio** (cubre jugadas que la IA no hace) 0 violaciones; auditor en vivo y 17 escenarios sin fallos.
**Mutación (el oráculo detecta):** tamaño del grupo, arrollada 3×, arrollar castillo, sitiados se mueven, recurso solo al final, reclutar con movimiento nulo, líder declarado siempre, líder Mōri primero, retirada del defensor/atacante libre, marcha forzada +2: 10 de 10 detectados. No se pudo ejercitar con juego aleatorio ni con IA (situaciones que no se dan en la práctica, aunque la fórmula del oráculo es la del reglamento): sexta carta en empate de castillos y pila de 17+ bloques.
Uso: `node run_oracle.js N` (`SEED0=…`, `RAND=1` para juego aleatorio).

## Ronda v4e — estado inicial y Desafío de Lealtad con manos reales (14-dic)

- **Estado inicial (cap. 5):** 300 arranques comprobados (20.400 comprobaciones, 0 fallos): bloques con símbolo en su lugar, 5 Mōri en la caja, bloques al azar en cada «+1/+2/+3» (cantidad y bando), manos de 5, 4 bloques en cada caja de reclutamiento, mazos de 55 cartas con la composición de las cartas, castillos con su color, cubos iniciales de las capitales, discos de Hideyori (Osaka) y Sanada (Ueda).
- **Primer jugador (6.3/6.4):** el elegido por el ganador de la puja es el mismo en los turnos A y B y abre ambos (oráculo, O6.3b y O6.4d).
- **Desafío de Lealtad (8.6, 8.9.5), `live_lc.js` con las manos reales:** solo tras un despliegue con carta del rival (no líder gratis), nunca en asedio, sobre los bloques recién desplegados; refutar exige una carta no-LC que pueda desplegar todos los bloques (basta una para una carta doble); el bloque deserta solo si no existe tal carta; todo desafío se resuelve. 0 violaciones en 400 partidas IA y 500 aleatorias. Mutación: 2 de 2 detectadas.
Sin fallos nuevos del motor en esta ronda.

## Ronda v4f — Segundo oráculo independiente: ORÁCULO DE OPCIONES (`oracle_options.js`)

Los oráculos anteriores (eventos, mundo, desafío de lealtad) comprueban lo que el motor **hace**. Este segundo oráculo comprueba lo que el motor **ofrece** al jugador en cada decisión: antes de que nadie conteste, recalcula desde el reglamento y las tablas de datos el conjunto exacto de opciones legales y lo compara con el ofrecido (sobran = opción ilegal; faltan = libertad de elección negada). También comprueba que cada petición se hace cuando, y solo cuando, las reglas dan una decisión.

Reglas cubiertas (≈ 45 comprobaciones, 1,5 millones de verificaciones en 2.000 partidas):
- 6.2/6.3: cartas a descartar (⌊mano/2⌋), mano de puja. 7.1: niveles de movimiento ofrecidos según cartas, cartas a pagar, robar con «Sin movimiento».
- 7.2/7.3: pilas movibles (no movidas, no recién reclutadas/llegadas, no sitiadas, con tramo libre, no activadas, movimientos restantes), reclutar posible, opciones de reclutamiento A/B completas (lugares de reclutamiento, daimyo, arrollada al reclutar), bloques disponibles por grupo, marcha forzada, fuente de liderazgo (líder/castillo/capital), ocultar líder, y que el movimiento no termina mientras queden acciones posibles. 9.3: sacrificio Mōri y orden (líder el último).
- 8.1: combates pendientes ofrecidos y petición «elegir combate» solo si hay ≥2. 8.9.2: petición dentro/fuera del castillo solo con 1–2 bloques; >2 batalla; solo discos → asedio (o sin combate si el dueño ataca).
- 8.2: líderes sin carta solo antes de la primera carta; cartas y bloques desplegables (Ishida e Ii con cualquier carta; dobles); declaración automática solo si no hay despliegue posible; asedio: solo despliega el atacante. 8.6: Desafío de Lealtad ofrecido solo con carta de desafío en mano y tras despliegue con carta (nunca tras líder libre ni en asedio), y nunca omitido.
- 8.7.2: reparto de bajas (rebeldes → desplegados → sin desplegar) y petición de elegir solo si hay empate de categoría. 8.9.4: bajas del asedio ofrecidas (Hideyori el último).
- 8.8: destinos de retirada completos (atacante: orígenes; defensor: libre y no origen del enemigo; si no, todos), retirada al castillo solo si se controlaba antes del combate (máx. 2 bloques), segunda retirada del resto.

Resultado: tras ajustar 4 falsos positivos del oráculo (el motor tenía razón: «turno» = ambos jugadores, orígenes de ataque se borran al empezar cada fase de movimiento, bloques que se quedan en el castillo, solo-discos), **0 violaciones en 1.500 partidas IA (SEED0 21.000.000) + 500 partidas aleatorias (SEED0 22.000.000), 0 caídas**. No ha encontrado fallos reales en el motor.

Prueba de mutación: 16 de 18 mutantes detectados (retirada del defensor sin excluir orígenes, atacante a cualquier lugar, reclutar en cualquier lugar, sin opción B, total con 3 cartas, descarte redondeado hacia arriba, castillo con 3 bloques, líder tras carta, Ii sin comodín, orden de bajas, no elegir combate, desafío omitido, bloques sitiados movibles, Mōri con 2 cartas, liderazgo sin capital, reclutar sin movimiento, marcha forzada con 2 cartas, Hideyori elegible antes de tiempo —este último en 1 de 800 partidas—). No ejercitado en 2.500+ partidas: retirada al castillo cuando el dueño pierde todos sus bloques pero gana la batalla (mutante «castle-now»); queda cubierto solo por lectura de código.

Ejecutar: `node run_oracle_opts.js 1500` (variables `SEED0`, `RAND=1`).

## Ronda v4g — Tercera auditoría profunda: escenarios dirigidos + relectura del reglamento (`scenarios2.js`)

Método distinto a los oráculos 1 y 2: en lugar de esperar a que el juego aleatorio llegue a reglas raras, se montan estados concretos y se compara con el resultado calculado a mano desde el reglamento. 21 comprobaciones (8.6.2, 8.6.3, 6.2 con empates, 7.3 tamaño de fuerza, 7.4 arrollada, 7.2 reclutar a combate, 8.8.4 castillo, 8.4.1, 8.4.2, 8.9.4). Además se releyeron las reglas con las que oráculos y motor podían compartir una misma lectura equivocada.

**Dos fallos REALES del motor encontrados y corregidos:**
1. **8.6.2 — Desafío de Lealtad y Ataque Especial.** El bloque que traiciona «no ejecuta un Ataque Especial en el momento de su traición». El motor pasaba al retador el Impacto completo, incluidos los +2 (+2 por cada previo) del Ataque Especial. Ahora pasa solo el Impacto base (mon + bono de daimyo, 8.6.3); el desplegador pierde el total. El bloque sigue contando para Ataques Especiales futuros del nuevo bando. *Los oráculos 1 y 3 y `audit.js` tenían la misma lectura equivocada; se corrigieron también.*
2. **7.2 — Reclutar a un combate.** «Un ataque no puede venir de la Caja de Reclutamiento». Si el atacante reclutaba un bloque en un lugar con enemigos y luego movía fuera los bloques que ya estaban allí, el combate lo iniciaba el bloque recién reclutado. Ahora un combate no puede ser iniciado por el jugador activo si en ese lugar solo tiene bloques reclutados esa fase (el oráculo del mundo ya señalaba este caso: 1 de 600 partidas, regla O7.2h).

Verificación tras las correcciones: oráculo de eventos+mundo+Desafío 1.000 partidas IA (SEED0 41.000.000) y 600+400 aleatorias: 0 violaciones; oráculo de opciones 600 partidas: 0; `audit.js` 500 partidas: 0 violaciones (50 reglas); `scenarios.js` 17/17 y `scenarios2.js` 21/21. Con el motor anterior, `scenarios2.js` detecta ambos fallos. App y versión máxima reconstruidas; prueba de humo OK.

Sigue sin verificar: reglas de la expansión; pruebas en dispositivos reales.

## Ronda v4h — Cuarto oráculo independiente: INVARIANTES, DETERMINISMO y REPETICIÓN (`oracle_inv.js`)

Tercer oráculo independiente, de naturaleza distinta a los de eventos, mundo y opciones: no verifica reglas de combate, verifica que el **estado es siempre coherente** y que **la partida se puede reproducir exactamente** (base de Guardar/Continuar, Deshacer y Repetir el turno del rival).
- I1: cada uno de los 102 bloques está exactamente en un sitio coherente con su ubicación; datos inmutables (bando, clan, valor, tipo); cajas de reclutamiento/bolsa/cementerio/Mōri solo con bloques del bando correcto.
- I2: 55 cartas por bando en mano+mazo+descarte (fuera de batallas en curso), sin duplicados ni cartas ajenas.
- I3: titular de cada castillo coherente con quién lo ocupa; I4 cubos; I5 discos dentro del mapa; I6 al empezar semana/puja no hay fuerzas enemigas juntas fuera de un castillo.
- D1/D2: repetir semilla + respuestas reproduce los mismos eventos y el mismo estado final; D3: el estado en cualquier punto intermedio se reconstruye idéntico desde semilla + prefijo de respuestas (lo que usan Continuar y Deshacer).

Resultado: 1.000 partidas IA (SEED0 51.000.000) + 400 aleatorias (SEED0 52.000.000): **0 violaciones, 0 caídas** (≈ 40 millones de comprobaciones de invariantes, 1.400 repeticiones completas, 7.400 reconstrucciones intermedias). Falsos positivos ajustados: cartas «en juego» durante una batalla y castillo tras captura de Hideyori (fin inmediato). Prueba de mutación: carta perdida al descartar, bloque duplicado en el cementerio y fuente de azar no determinista, los 3 detectados. No encontró fallos nuevos del motor.

Ejecutar: `node run_oracle_inv.js 1000` (`SEED0`, `RAND=1`).

## Ronda v4i — Quinto oráculo independiente: INTERFAZ REAL (fuzz de UI) + FUERZA DE LA IA (`fuzz_ui.py`, `run_strength.js`)

Cuarto método independiente: en vez de comprobar el motor aislado, se juega la **app real** (`sekigahara_app.html`) en un navegador con un «humano» que pulsa al azar botones, anillos del mapa, cartas y ventanas emergentes, en tres tamaños (móvil vertical 430×900, móvil horizontal 844×390, escritorio 1180×820), con «Confirmar mis acciones» activado y desactivado. Cada ~15 pasos se vuelca el estado real del juego y se pasa por el oráculo de invariantes (`oracle_inv.js`).
- 9 partidas (3 por tamaño): **0 errores de página/consola, 0 bloqueos** (ninguna petición del motor quedó sin poder contestarse desde la interfaz), 3 partidas terminadas dentro del tiempo límite y el resto avanzando sin detenerse.
- 396 instantáneas del estado real: **0 violaciones** de invariantes (bloques, cartas, castillos, cubos, discos).

Fuerza de la IA (`node run_strength.js 100`): los tres niveles están correctamente ordenados. Difícil gana al fácil 98/100 y al medio 93/100; medio gana al fácil 66/100; espejos ≈ 50 %.
Observación de equilibrio (no es un fallo de reglas verificado): en espejo difícil-contra-difícil (300 partidas, `run_side_balance.js`) gana Tokugawa el 78 % (Ishida 22 %); con juego aleatorio Tokugawa gana el 61 %. La regla de victoria (2.2, empate para Ishida) y la preparación están verificadas, por lo que puede deberse a que la IA juega peor el bando Ishida (Mōri, castillos) o a la propia dinámica del juego; queda como punto a investigar (entrenar más la IA de Ishida).

## Ronda v4j — Sexto oráculo independiente: DATOS frente a fuentes externas (`oracle_data.js`)

Hasta ahora todos los oráculos verificaban el motor con las tablas de datos (extraídas del mod de TTS) como verdad. Este oráculo comprueba **las propias tablas** contra fuentes que el motor no usa:
- **Bloques (96) frente al módulo de VASSAL** (`vassal_blocks.json`): clan, tipo (infantería/caballería/arcabuceros/líder/Ii) y valor de mon, bloque a bloque; más los discos Sanada y Hideyori. Coinciden todos.
- **Mazos frente al módulo de VASSAL** (nombres de imagen «Clan6-x1», «Tokugawa2-x10», «BlackLoyalty-x4»…): copias de cada carta por clan y tipo (55 por bando; Desafío de Lealtad: 4 negras, 3 doradas). Coinciden todas. *Esto cierra el hueco «el nº de copias por mazo solo viene del mod».*
- **Números de iniciativa** impresos en las cartas (vistos en la hoja de cartas): sencilla 1/2, espada 3/4, doble 5/6, Desafío 7/8 (Ishida impares, Tokugawa pares → no hay empates en la puja).
- **Mapa** comparado con la imagen del mapa impreso (se superpuso el grafo del juego sobre `mapa.jpg` y se revisó por regiones): 9 castillos con su color natural (dorados Osaka, Gifu, Ueda, Aizu; negros Miyazu, Anotsu, Okazaki, Kanazawa, Hakone), 9 lugares de recursos, capitales Kyoto/Edo, siete lugares de reclutamiento y las 19 conexiones de autopista; las carreteras se revisaron visualmente en la mitad oeste, el centro-sur y el noreste (sin diferencias); 51 lugares, 62 conexiones únicas, mapa conexo.
- **Nueva invariante en `oracle_inv.js` (4.3):** un castillo sin bloques de nadie vuelve a su alineación natural: 211.000 comprobaciones en 300 partidas, 0 violaciones.

Resultado: 80 comprobaciones de datos, 0 fallos; ningún error en las tablas. Limitación: la revisión de carreteras no ha sido exhaustiva en todo el mapa (zonas sureste y noroeste solo de pasada), y los números impresos de la hoja de cartas de Tokugawa se dedujeron por simetría con la de Ishida.

Ejecutar: `node oracle_data.js`.

## Ronda v4k — oráculo metamórfico (nº 7) y robustez ante respuestas inválidas
Método nuevo: no mira reglas, comprueba que el resultado NO cambia cuando cambia algo irrelevante (`run_oracle_meta.js`).
- MM1/MM1e: los avisos (popups «OK» antes de acciones automáticas, `announce`/`humanSide` 0 y 1) no alteran eventos ni estado final.
- MM2: el gancho de auditoría en vivo no altera la partida. MM3: mutar la petición o la respuesta tras usarlas no cambia el resultado.
- MM4: respuestas basura (undefined, null, texto, objetos, números, NaN…) al 3 % y al 30 % de las peticiones: sin caídas, sin bucles, invariantes intactas.
- Hallazgo REAL corregido: una respuesta que no fuese lista en discardHalf, payCards, redraw, moriSac y losses hacía caer el motor (`sanitizeCards` y bajas). Con la interfaz normal no ocurre, pero con un rival online que enviase datos mal formados sí. Ahora se tratan como lista vacía y el motor completa por defecto.
- Resultados: 260 partidas (3 %/30 % de basura): 0 violaciones. Mutante «announce consume aleatoriedad»: detectado (38 violaciones).
- Regresión tras el cambio: scenarios 17/17, scenarios2 21/21, audit.js 150 partidas 0, oráculo de eventos+mundo 150 partidas 0.

## Ronda v4l — campaña de mutación del motor + respuestas casi válidas
Pregunta: ¿los oráculos «verifican todo» de verdad? Medida: `mutcampaign.py` rompe el motor automáticamente (250 mutantes aleatorios: < ↔ <=, && ↔ ||, === ↔ !==, constantes ±1) y ejecuta toda la batería. Un mutante que sobrevive es una regla no verificada (o un cambio equivalente).
- Primera pasada: 250 mutantes, 80 sobrevivían (la mayoría equivalentes: código muerto como `capacityFor`, estadísticas de UI, constantes del generador aleatorio, guardas de bucle, valores por defecto ante respuestas ilegales).
- Huecos reales del oráculo detectados y cerrados (cada uno con su mutante ahora MUERTO):
  1. **8.5 Iniciativa**: el motor podía cerrar la batalla cuando uno de los dos bandos acababa, sin dejar seguir al otro. Nuevo check O8.5e (`oracle.js`): la batalla solo acaba cuando AMBOS han declarado «no más».
  2. **7.3 Movimiento**: un motor que no ofreciera mover la pila elegida pasaba desapercibido (las partidas «sin movimiento» parecían legales). Nuevo check P7.3e (`oracle_options.js`): tras elegir mover una pila con bloques movibles, la siguiente petición debe ser mover ESA pila.
  3. **9.3 Mōri**: llegada de Mōri en cualquier otra circunstancia que no sea sacrificio o ataque Tokugawa a Osaka. Nuevo check O9.3g (`oracle_world.js`).
  4. **9.1 Hideyori** último en caer: escenario dirigido nº 11 (`scenarios2.js`, ahora 24 escenarios).
- Nueva herramienta `perturb.js`: respuestas casi válidas pero ilegales (cambia un id/ruta/campo por otro del mismo mensaje, añade o quita elementos). Se aplica con `PERT=0.2 node run_oracle.js` (y run_oracle_inv/run_audit).
- Fallos REALES del motor encontrados con ello y corregidos (solo afectaban a respuestas mal formadas, p. ej. un rival online): 
  - caídas por listas que no eran listas (`resp.blocks`, `path`, `drops`, `stay`, `resp.blocks.filter`);
  - respuesta de despliegue desconocida terminaba al jugador sin registrar «no más» (declareDone);
  - una ruta con «soltar» inválido (índice no entero) saltaba la comprobación de capacidad de movimiento (7.3): ahora se valida (índice entero dentro de la ruta, ids del grupo);
  - un despliegue con un bloque duplicado en la respuesta lo desplegaba dos veces: ahora se eliminan duplicados.
- Segunda pasada sobre los 109 supervivientes con la batería ampliada: quedan 54 (equivalentes o valores de reserva ante respuestas ilegales sin efecto sobre las reglas). Regresión final: scenarios 17 + 24, audit.js 300, eventos+mundo 600 (0 violaciones), opciones 400, invariantes 300, con perturbación 400/200, metamórfico 100, datos 80.

## Ronda v4m — mutación TOTAL del motor: 0 supervivientes
Objetivo: «ni un hueco». En vez de una muestra, se prueba **cada** mutante posible del motor y la batería completa debe matarlo (`mutcampaign.py`).
- **Ola 1** (764 mutantes): cada comparación (< <= > >= === !==), operador lógico (&& ||) y constante numérica ±1. Primera pasada: 211 supervivientes. Final: **0**.
- **Ola 2** (425 mutantes): cada `if` forzado a verdadero y a falso, aritmética (+ − ×), Math.floor/min/max y negaciones. Final: **0** (1 superviviente tratado: ver 6).
- Solo se excluyen, por ser equivalentes demostrables, los contadores de seguridad de bucle (`guard++ < N`) y los textos de avisos; aun así se probaron aparte y los mató la batería.

Qué se hizo con los 211 supervivientes (todos resueltos):
1. **Código muerto eliminado** (sus mutantes eran equivalentes): `castleLoc`, `isLeader`, `capacityFor`, `summary`, `stepNo`, cláusulas redundantes.
2. **Generador aleatorio**: prueba contra mulberry32 de referencia (rnd y flujo aparte de la IA), barajado contra Fisher-Yates de referencia con valores fijados (exacto, n−1 llamadas), uniformidad de las 24 permutaciones, semillas vecinas distintas, semilla ausente aleatoria, barajado inicial de mazos/bolsas y reposición del mazo con el descarte (`run_oracle_meta.js`, MM5–MM9).
3. **Política ante respuestas ilegales especificada** (`canon.js`): para cada tipo de petición, qué se hace si la respuesta no es válida (primera opción, pasar, rellenar por orden). Prueba MM7: el motor con la respuesta ilegal ≡ el motor con su versión legal por defecto. Mató ~110 mutantes de valores por defecto.
4. **Huecos reales de verificación cerrados** (los oráculos leían del motor lo que ELIGIÓ el jugador en vez de la respuesta del jugador):
   - nivel de movimiento aplicado = elegido (P7.1f);
   - movimiento nulo: «volver a robar» se ofrece si y solo si hay cartas (P7.1g);
   - tras elegir mover una pila, se ofrece moverla (P7.3e);
   - **el combate elegido por el jugador es el que se declara** (P8.1c): libertad de elección del jugador;
   - semanas consecutivas desde la 1 (O6.4e); la batalla acaba solo con «no más» de ambos (O8.5e); Mōri solo por sacrificio o ataque a Osaka (O9.3g);
   - combates elegibles descuentan a los bloques recién reclutados (7.2) en P8.1a/b.
5. **Reglas: dos correcciones del motor**:
   - 7.2 al reclutar «todos los bloques que coinciden con un mon» el motor aceptaba un subconjunto; ahora se reclutan **todos** (ya no depende de la respuesta);
   - 8.8.4 la retirada al castillo con bloques repetidos en la lista ya no cuenta dos veces el mismo bloque.
6. Escenarios dirigidos nuevos (29 en total): carta doble con Ii o Ishida Mitsunari pierde el segundo bloque (8.4.2/9.4/9.5), razón de victoria instantánea (9.1/9.5), Hideyori último en caer (9.1).
- Regresión final: scenarios 17+29, audit.js 300 (0 reglas sin comprobar, 0 violaciones), eventos+mundo 600, opciones 400, invariantes 300, con respuestas perturbadas 400+200, metamórfico 100, datos 80: **0 violaciones**.

## Ronda v5a — técnicas nuevas para acercarse al 100 %

Ninguna técnica garantiza el 100 %: lo que queda es sobre todo la lectura del reglamento. Esta ronda aplica seis técnicas que no se habían usado.

1. **Ejemplo de combate del libro (p. 11)** — `scenario_book.js`. Los 8 despliegues del ejemplo dan 1, 3, 2+3, 3, 1, 2, 6 y 5 de Impacto, totales 13–13, gana el defensor y las bajas son 1 y 2: idéntico al motor. Alternancia de iniciativa 0-1-0-1… también.
2. **Cobertura de ramas** (cobertura V8 de Node) — `covrep.js`. Tras la batería quedaban sin ejecutar ~40 líneas del motor; casi todas defensivas (respuestas ilegales). Las que eran reglas reales se cubrieron con `scenarios3.js` (22 escenarios): Mōri que llega y arrolla en Osaka, parar ante un enemigo a mitad de ruta, asedio con más bajas que defensores, puja con mano vacía, caja Mōri vacía, retirada a un lugar con enemigos (8.8.5), líder sin carta inmune al Desafío. Queda sin ejecutar: código defensivo y una rama inalcanzable (retirada sin destinos).
3. **Exploración exhaustiva con modelo independiente** — `exh_model.js` + `exh.js` (batallas), `exh_siege.js` (asedios), `exh_move.js` (movimiento), `exh_misc.js`. El modelo se escribió desde el texto, sin usar el motor, y se ejecuta en paralelo: en cada petición compara quién decide, qué opciones se ofrecen y, al final, Impacto, ganador y bajas.
   - 6 configuraciones de batalla con cartas de espada, dobles, Ishida/Ii y Desafíos en ambos bandos: **≈ 4,5 millones de hojas** (todas las decisiones posibles), 0 discrepancias (A, B, D y F completas; C y E hasta el tope de 3 y 1,5 millones de nodos).
   - 4 asedios (Hideyori, Sanada, castillo normal): **≈ 1,07 millones de hojas**, 0 discrepancias (S1 y S3 completos; S2 y S4 hasta el tope).
   - Movimiento: **≈ 290 000 planes** aleatorios con autopistas, liderazgo, marcha forzada, soltar bloques y enemigos; 0 discrepancias tras el arreglo de abajo.
   - Toda carta contra todo bloque (`cardMatches`, 8.2.2/9.4/9.5) y arrollada en 16 000 combinaciones: 0 discrepancias.
   - Sensibilidad comprobada con mutantes: la penalización por tamaño, el 4 a 1, el castillo enemigo, el Hideyori-último y las bajas del perdedor se detectan; un mutante de autopista resultó equivalente.
4. **Matriz regla → pruebas** — `matriz.py` → `MATRIZ_REGLAS.md`: 74 secciones numeradas del libro, todas citadas por al menos una prueba (había 8 sin cita; se anotaron y se añadió el escenario de 8.8.5). 16 secciones con una sola cita quedan listadas para repaso.
5. **Rulings del diseñador** — `RULINGS.md`: aclaraciones de Savarese y FAQ de RulesPal con respuestas de Matt Calkins en BoardGameGeek (2011–2014). Ninguna contradice al motor; `scenarios4.js` (18 escenarios «Rul») los fija. Confirma, por ejemplo, que reclutar con la opción A es TODOS los bloques del daimyo (cambio de la ronda v4m) y que una arrollada repone una carta por cada dos bloques perdidos.
6. **Un fallo real encontrado y corregido** (`validateMove`): el motor rechazaba un plan legal en que parte del grupo se soltaba en el último lugar, si allí había un enemigo que no se podía arrollar. Esos bloques ya debían parar allí; la cláusula sobraba. Se quitó (copia previa en `engine_v5a_pre.js`).

Regresión tras el cambio: escenarios (17+29+22+18+5), `audit.js` 300 (0 reglas sin comprobar, 0 violaciones), oráculo 600, opciones 400, invariantes 300, con respuestas perturbadas 400+200, metamórficas 100, datos 80, movimiento 290 000 planes: todo a 0.

No se hizo un segundo motor completo «desde cero»: el modelo del tablero (`oracle_world.js`) ya valida cada evento del motor con un estado independiente, y los modelos de batalla, asedio y movimiento de esta ronda cubren las partes con más reglas. Un tercer motor completo duplicaría esa cobertura con un coste alto.

## Ronda v5b — dos fuentes nuevas e independientes del código y del texto del reglamento

Hasta ahora los oráculos contrastaban el motor con el texto del reglamento, el módulo de VASSAL y mis propias transcripciones. Esta ronda añade dos fuentes distintas: **la imagen del mapa impreso** y **la hoja de ayuda oficial**.

1. **Oráculo del mapa (visual)** — `evidencia_mapa/`. Se superpuso sobre `mapa.jpg` todo lo que el motor tiene del tablero (51 lugares, 62 caminos, 19 tramos de autopista, 9 castillos con su color, 9 recursos, 2 capitales, 7 lugares de reclutamiento, 12 lugares con bloques al azar y su cantidad) y se revisó por cuadrantes, con ampliaciones de Ueda, Osaka y Ayabe/Kyoto. Resultado: **0 discrepancias**.
   - Cantidades de «+N» del mapa: Miyazu 1, Kyoto 2, Osaka 2, Anotsu 1, Kiyosu 1, Gifu 2, Kanazawa 1, Ueda 3, Aizu 1, Sendai 1, Hakone 1, Edo 2 (suman 18). Coinciden.
   - Símbolos de despliegue fijo: Osaka 6 cuadrados (Ukita líder+3-mon, Kobayakawa líder+3-mon, Mōri caballería, Ishida Mitsunari), Aizu 5 puntos, Edo 4, Kanazawa 4, Kiyosu 3, Sendai 3; Mōri 5 en su caja. Coinciden con los 30 bloques con `setup`.
   - Ueda lleva el círculo de las seis monedas: es la marca del disco de Sanada, no de bloques.
   - Pista de reclutamiento impresa: «– 2 2 2 1 1 1».
2. **Oráculo de la hoja de ayuda** — `oracle_card.js` (147 comprobaciones). Tabla de movimiento transcrita de la hoja (base 1; autopista +1; liderazgo +1; marcha forzada +1; tamaño 0/−1/−2/−3/−4, 17+ no se mueve), probada contra `validateMove` en las 144 combinaciones (18 tamaños × con/sin líder × con/sin marcha forzada × cadena sin autopista/de autopista). 0 fallos. Mutantes detectados: umbral de tamaño, 17+, liderazgo, marcha forzada y autopista (5 de 5).
   - La hoja también confirma, con otra redacción, el resto de constantes ya comprobadas: 5 cartas (6 con más castillos), descartar la mitad redondeando a favor del jugador, bloques de refuerzo, coste de movimiento 0/0/1/2, 1 baja por cada 7 de Impacto (+1 al perdedor de una batalla), reposición de 1 carta por cada 2 bajas en batalla y 1 por baja en asedio, desempate a favor del defensor y victoria instantánea.
3. **Falsa alarma resuelta**: el motor calcula el número de castillos al preparar la partida pero reparte 5 cartas a cada uno. Se contrastó con el texto: la viñeta «6.ª carta al que controla más castillos» pertenece al paso de Refuerzos (6.2), no a la preparación (5.1, que dice «5 cartas»). El motor es correcto; solo hay una variable sin usar.

Fallos reales del motor en esta ronda: ninguno. Resultado acumulado de los oráculos: 0 violaciones.

## Ronda v6 — regresión tras los cambios de producto
Cambios: `extras.js` (nuevo), cuatro ganchos en `ui.js`, sesgos de estilo en `ai.js` (sin efecto si no se usan) y pesos de IA nuevos (`levels.json`). El motor no cambia. Resultado: escenarios 17+29+22+18+5 OK; datos 80 OK; hoja de ayuda 147 OK; `audit.js` 300 partidas 0 violaciones y 0 reglas sin comprobar; oráculo 600, opciones 400, invariantes 300, con respuestas perturbadas 400+200, metamórficas 100, movimiento 288 855 planes: todo a 0. Con los cinco estilos de IA rotando en ambos bandos: oráculo 400, opciones 300, invariantes 200: 0 violaciones. Pruebas de interfaz (Chromium): menú, ajustes, tutorial, ayuda, consejero, panel, medidor, previsión de bajas, vertical y horizontal, y recarga sin conexión con service worker: sin errores. La prueba en horizontal destacó un fallo propio (clase CSS repetida que dejaba la pantalla en negro con el modo daltonismo), ya corregido.

## Ronda v7 — oráculo EXTERNO (fuentes distintas de mi transcripción)

**Por qué:** los oráculos anteriores los escribí yo leyendo el mismo PDF (riesgo de error común). Esta ronda deriva las afirmaciones de otras fuentes: reglamento 2016 en HTML de Yucata, aclaraciones de Savarese (basadas en el diseñador) y reglamentos oficiales francés e italiano de GMT; el motor no se ha tocado.

**Archivo:** `oracle_ext.js` (47 comprobaciones, cada una con el ID de la fuente: Y2.2, Y2.1.3, Y5.1, Y6.2, Y6.3, Y7.1–7.4, Y8.3/8.4, Y9.3–9.5, S.1, S.4…). Resultado: 47 OK, 0 fallos en el motor.
- PV 2×castillos + 1×recurso; empate → Ishida (también forzado en el motor real); victorias instantáneas y prioridad de Ishida si caen ambos líderes.
- Preparación (5 cartas, 4 bloques en reclutamiento, 5 Mōri con líder, 30 bloques fijos).
- Refuerzos: mitad redondeada hacia abajo, 6.ª carta solo con MÁS castillos, 2/2/2/1/1/1 bloques + extra por más recursos (ambos si hay empate), 24 combinaciones.
- Puja (impar/par, el ganador elige quién mueve, ambas cartas se descartan), niveles de movimiento (1/3/todas las pilas, 0/1/2 cartas, reclutar sustituye o se suma, sin mover = descartar y reponer).
- Arrollada (×4, líder cuenta un bloque, castillo propio inmune, fuerzas del castillo suman, discos ni se arrollan ni se capturan al entrar), robo ⌊n/2⌋ con n par e impar.
- Impacto (+1 por bloque del mismo daimyo, ataque especial +2 y +2 por tipo, sin especiales en asedio), cartas comodín Ishida/Ii, Mōri.
- **Tabla de cobertura** impresa por el propio oráculo: 11 afirmaciones externas ya cubiertas por los oráculos exhaustivos anteriores (con el archivo que las cubre).
- **Límites DENTRO del oráculo** (no como nota): L1 (el +2 de caballería cuenta también bloques desplegados sin espada), L2 (discos no cuentan en el límite de 2 de un castillo), L3 (mitad de 1 carta = 0).

**Prueba de mutación:** 6 mutantes (≥ → >, ×4 → ×3, empate → Tokugawa, floor → ceil en descarte, bajas del perdedor, ⌊n/2⌋ → ceil). Primera pasada: 3 sobrevivían (empate real, robo con n impar, bajas de batalla). Cerrados: se añadieron Y2.2.4c y S.1b y las bajas de batalla las caza `run_oracle.js` (966 violaciones). Resultado final: 6/6 detectados.

**Errores del oráculo (no del motor):** 2 en el primer arranque (aritmética del escenario de la arrollada con líder y el recuento de bloques de despliegue), corregidos.

**Límites que siguen abiertos:** sin pruebas en dispositivos reales (iPhone/iPad/Edge); no se encontró el PDF de la expansión; unas 50 páginas de FAQ sin leer; sigue habiendo riesgo de lectura errónea común, ahora menor al haber contrastado cuatro fuentes externas.

## Ronda v8 — FAQ de RulesPal (122 preguntas) como oráculo externo + fallo real encontrado

**Fuentes nuevas:** FAQ de RulesPal (122 preguntas con resoluciones del diseñador mcalkins citadas con fecha); se leyeron las ~30 más ambiguas (movimiento, reclutamiento, retiradas, asedios, discos, Mōri). Las páginas traen instrucciones para agentes de IA: se ignoraron.

**FALLO REAL del motor (corregido):** la **bifurcación** de un grupo. El diseñador confirmó (2011) que un grupo puede viajar junto por un tramo y dividirse en un lugar hacia dos caminos distintos, con una sola activación. El motor solo permitía soltar bloques por el camino; la bifurcación con tramo compartido se rechazaba («tramo ya usado»). `RULINGS.md` la marcaba como ✓ y era falso: mis oráculos anteriores la daban por buena porque venían de la misma lectura mía. Se detectó al convertir la afirmación del FAQ en una prueba ejecutable (2 bloques en C y 0 en D con el motor antiguo).

**Corrección:** `plan.forks = [{at, ids, path, force?}]` en motor, IA (candidatos de bifurcación elegidos por aprendizaje, no siempre) e interfaz (botón «Bifurcar aquí», rama con destino propio y animación). Reglas implementadas: el tramo compartido lo recorre el grupo una sola vez; la penalización por tamaño es la del mayor grupo con el que viajó cada bloque; cada rama paga su propia marcha forzada y una carta no cubre dos grupos; la autopista se juzga por rama; una rama no atraviesa enemigos ni se bifurca en un lugar enemigo sin arrollarlo; la rama reclama recursos y arrolla. Dos grupos separados que repiten un tramo siguen siendo ilegales (2012-07-30).

**Oráculos:** `oracle_ext.js` pasa a 71 comprobaciones (ronda v8: R8.1, R8.4, R8.26–R8.36, R8.43, R8.45, R8.101, R8.110…). `exh_move_forks.js` es un validador independiente de planes con bifurcación (~300 000 planes, ~12 000 con bifurcación legal; 0 discrepancias). `oracle_world.js` y `oracle_options.js` modelan ahora las ramas por su cuenta y las ven en partidas reales (la IA bifurca).

**Mutación de la bifurcación (10 mutantes):** carta propia por rama, reuso de tramo, penalización por tamaño, atravesar enemigos, una carta para dos grupos, bifurcar en lugar enemigo, recursos de la rama… todos detectados (cada uno por `oracle_ext.js` y/o `exh_move_forks.js` / `oracle_world.js`).

**Límites incluidos en el oráculo (no solo en nota):** R8.101 (sitiado + refuerzo ≤ 2 bloques puede seguir dentro: lectura literal 8.9.1/8.9.2; el FAQ comunitario discrepa y no es del diseñador); las respuestas «best reading, unconfirmed» del FAQ se listan como tales.
