# Equilibrio entre bandos (IA contra IA)

**Síntoma (v5):** con la IA difícil en ambos bandos ganaba Tokugawa el 78 % de las partidas (en el espejo medio, el 83 %).

**Diagnóstico**
1. Partidas con decisiones al azar (sin IA): Tokugawa gana el 61 %. Hay una ventaja estructural pequeña y propia del reglamento: empieza con 5 castillos frente a 4 (+2 PV), roba una carta extra en el primer refuerzo y sus números de puja son siempre mayores. La compensación para Ishida es el desempate a su favor, la victoria inmediata por Mitsunari/Hideyori y los Mōri. Con decisiones al azar el 72 % de las partidas se decide por puntos, así que gana quien parte por delante.
2. Entrenando solo a Ishida contra el Tokugawa que ya había (1 500 partidas, 90 s), Ishida pasó del 22 % al 72 %. Es decir, **no era un defecto de las reglas ni del motor**: la política de Ishida estaba peor entrenada (el autoaprendizaje por turnos alternos con pesos compartidos había colapsado a un equilibrio pasivo que favorece al que va ganando por puntos).

**Arreglo:** entrenamiento alterno (cada bando aprende contra el otro congelado, 3 rondas de 1 200 partidas por bando). Espejo Ishida–Tokugawa tras la ronda 3: 51 %–49 %. Los tres niveles comparten esos pesos y se diferencian por la temperatura del muestreo (cuanto más alta, más errática): Fácil 3,0 · Medio 1,5 · Difícil 0,8.

| Medida (100–150 partidas, bandos alternados) | v5 | v6 |
|---|---|---|
| Ishida gana en espejo, Fácil / Medio / Difícil | 39 / 17 / 29 % | 51 / 63 / 57 % (N=150) · 47 / 52 / 49 % (N=100, T=3 / 1,5 / 0,8) |
| Medio vence a Fácil | 66 % | 87 % |
| Difícil vence a Medio | 93 % | 81 % |
| Difícil nuevo vence al Difícil antiguo | — | 80 % |

Los márgenes de error son de ±8 puntos. Es equilibrio **entre IAs**: entre humanos puede ser distinto.

**Estilos de la IA** (40 partidas por estilo, Difícil; el estilo inclina las decisiones, no sustituye lo aprendido): el Agresivo da más batallas (18,4 por partida frente a 17,0) y más victorias inmediatas (23 % frente a 18 %); el Cauteloso da menos batallas (15,4) y menos victorias inmediatas (15 %). Las diferencias son reales pero moderadas.

**Aviso:** la IA guarda en tu navegador lo que aprende de tus partidas. La clave de ese guardado cambió en v6 (`seki_W6_`), así que lo aprendido en versiones anteriores no se mezcla con los pesos nuevos.
