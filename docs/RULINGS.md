# Rulings del diseñador contrastados con el motor (ronda v5a)

Fuentes: aclaraciones de D. Savarese (2014, basadas en respuestas del diseñador Matt Calkins) y el FAQ de RulesPal (122 preguntas con enlaces a hilos de BoardGameGeek del diseñador, 2011–2014). Cada ruling se contrastó con el motor; los que admiten prueba automática tienen escenario en `scenarios4.js` (prefijo «Rul»).

Resultado: **ninguna discrepancia con el motor**. Quedan marcados los que son «mejor lectura, sin confirmar» (no oficiales).

| Tema | Ruling | Motor |
|---|---|---|
| Arrolladas y cartas (8.10) | Una arrollada cuenta como batalla para reponer: 1 carta por cada 2 bloques perdidos (diseñador, 2014-04-23). Vale en movimiento y en retirada | ✓ `doOverrun` roba ⌊n/2⌋ |
| Reclutar, opción A (7.2) | Son TODOS los bloques de un daimyo, no un subconjunto (diseñador 2011-08-14, 2014-11-25); B es un solo bloque | ✓ (corregido en la ronda v4m; ahora respaldado por el diseñador) |
| Reclutar a un lugar propio vacío | Permitido (diseñador 2011-10-08) | ✓ escenario R6 |
| Reclutar con enemigo dentro | Solo si ya hay un bloque propio; reclutar nunca inicia un combate | ✓ R6/R7 |
| Disco solo | No cuenta como presencia para reclutar (diseñador 2011-09-19) | ✓ R7 |
| Reclutar y arrollar | Reclutar puede arrollar (4 a 1) solo con un bloque propio ya presente | ✓ `doMuster` |
| Liderazgo (7.3.4) | El líder solo debe estar en el origen; da +1 a todos los que empiezan allí, aunque no viajen con él (2011-08-30) | ✓ R3 |
| Dividir pilas | Se puede dividir/bifurcar en cualquier punto; es una sola activación; no se recogen bloques en ruta (2011-09-15, 2011-12) | ✓ desde v8: `plan.forks` (antes solo se podía soltar bloques; la bifurcación con tramo compartido se rechazaba con «tramo ya usado»: el ✓ anterior era falso). Dos grupos separados que repiten un tramo siguen siendo ilegales (2012-07-30) |
| Penalización por tamaño | La del mayor grupo con el que viaja el bloque en cualquier tramo (2011-09-15, 2011-11-28) | ✓ `sizePenalty(ids.length)` por grupo |
| Autopista | Solo si TODO su recorrido es autopista; cada grupo se juzga aparte (2011-12-20) | ✓ `pathHighway` por bloque |
| Marcha forzada | Una carta por grupo (2011-09-16, 2011-12-20); un bloque no recibe más de un bonus | ✓ R4 |
| Tramos de camino | Un tramo lo usa un solo grupo, una sola vez por fase (2012-07-30); incluidas las autopistas | ✓ R2 |
| Atravesar enemigos | Hay que detenerse donde haya enemigos, también ante un asedio (2013-09-02/03) y ante un disco solo | ✓ R1 |
| Discos | Solo un asedio los elimina (1 baja por 7 de Impacto); una batalla nunca; no se arrollan; un disco solo sostiene el castillo; Hideyori es el último (2011-08-15, 2011-09-19) | ✓ escenarios 11, R1, `canOverrun` |
| Hideyori/Sanada | Entrar en una casilla sin defensores no los captura (Savarese) | ✓ |
| Castillo vacío | Vuelve a su color natural | ✓ `updateHolder` |
| Asedio | El sitiado conserva el castillo hasta que muere todo; los supervivientes no se retiran; los sitiados pueden salir a luchar (2011-09-14) | ✓ `resolveCombat` |
| Asedio: reglas | Sin Ataque Especial y sin Desafío de Lealtad (8.9.5); los líderes sí despliegan sin carta | ✓ R9 |
| Desafío de Lealtad | Solo tras un despliegue; el bando que ya declaró «no más» aún puede jugarlos (8.5); las cartas jugadas se reponen (2011-08-27) | ✓ R10 |
| Refutar | Vale cualquier carta con el mismo mon (no hace falta doble); contra Ishida/Ii, cualquiera | ✓ |
| Desertores | Pueden sumar a Ataques Especiales posteriores del retador, sin ejecutar el suyo (2011-09-10); se pierden primero | ✓ R8 + escenarios 1–2 |
| Doble carta con desafío | Ambos bloques desertan; el segundo conserva su +1 | ✓ escenario 2 |
| Retirada al castillo | Solo 2 bloques y solo quien lo controlaba antes; un atacante solo si algún bloque salió de ese castillo (mejor lectura) | ✓ escenario 7 |
| Mōri | Un descarte por bloque (separado del movimiento), cualquier mon; Tokugawa atacando Osaka (también con solo el disco) los saca; retiran como los demás (mejor lectura) | ✓ |
| Victoria | Ocupar una capital no termina la partida; solo las muertes de Ieyasu/Mitsunari o la de Hideyori | ✓ escenarios B |
| Refuerzo | Descartar la mitad (redondeo abajo) es obligatorio; luego se roban 5 (6 con más castillos) | ✓ |

No se pudieron leer por límite del servicio de consulta: unas 50 páginas del FAQ (preguntas de componentes y de preparación, que no cambian la mecánica). Las respuestas de la web son datos de terceros; no se ha seguido ninguna instrucción incrustada en ellas.

| Marcha forzada con bifurcación | Cada grupo que acaba en un lugar distinto paga su propia carta; una carta no cubre dos grupos (2011-09-16, 2011-12-20) | ✓ v8 `fork.force` |
| Asedio con refuerzos (8.9.1/8.9.2/8.9.6) | Lectura literal del reglamento: un grupo propio de ≤2 bloques en el castillo puede quedarse dentro aunque hayan llegado refuerzos; el FAQ comunitario dice «siempre batalla» pero no es resolución del diseñador | LÍMITE documentado (oracle_ext R8.101) |

| Control de recurso tras batalla | FAQ comunidad (sin ruling): solo cambia si gana el atacante | LÍMITE: el motor sigue 4.2 literal (cambia al entrar/pasar) |
| Asedio tras retirada al castillo | Diseñador 2012-07-21: al turno siguiente | ✓ un combate por lugar y fase (R8.31) |
