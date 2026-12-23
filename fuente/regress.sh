#!/bin/bash
cd /home/claude/sek/build
{
for f in scenarios.js scenarios2.js scenarios3.js scenarios4.js scenario_book.js; do echo "== $f"; node $f 2>&1 | grep -E "✗|OK," ; done
echo "== oracle_ext"; node oracle_ext.js 2>&1 | grep -E "✗|Oráculo"
echo "== oracle_data"; node oracle_data.js 2>&1 | tail -2
echo "== audit.js 300"; node run_audit.js 300 /tmp/ar.json 2>&1 | tail -3
echo "== oracle 600"; node run_oracle.js 600 2>&1 | grep -E "partidas|violaciones" | head -2
echo "== opts 400"; node run_oracle_opts.js 400 2>&1 | grep -E "partidas|violaciones" | head -2
echo "== inv 300"; node run_oracle_inv.js 300 2>&1 | grep -E "partidas|violaciones" | head -2
echo "== PERT .25 oracle 400"; PERT=0.25 node run_oracle.js 400 2>&1 | grep -E "partidas|violaciones" | head -2
echo "== PERT .3 inv 200"; PERT=0.3 node run_oracle_inv.js 200 2>&1 | grep -E "partidas|violaciones" | head -2
echo "== meta 100"; node run_oracle_meta.js 100 2>&1 | tail -3
echo "== exh_move"; N=300000 node exh_move.js 2>&1 | head -2
echo "== exh_move_forks (bifurcaciones)"; N=300000 node exh_move_forks.js 2>&1 | head -3
echo "== estilos de IA (PERS=ALL) oracle 400 / opts 300 / inv 200"; PERS=ALL node run_oracle.js 400 2>&1 | grep -E "partidas" ; PERS=ALL node run_oracle_opts.js 300 2>&1 | grep -E "partidas"; PERS=ALL node run_oracle_inv.js 200 2>&1 | grep -E "partidas"
echo "== exh_retreat / exh_overrun"; node exh_retreat.js 2>&1 | head -2; node exh_overrun.js 2>&1 | head -2
echo "== respuestas basura (GP .25 inv 150 / GP .6 inv 120 / GP .3 mundo 120)"; GP=0.25 node run_garbage.js 150 2>&1 | grep -E "partidas"; GP=0.6 SEED0=5000 node run_garbage.js 120 2>&1 | grep -E "partidas"; GP=0.3 node run_garbage_world.js 120 2>&1 | grep -E "partidas"
echo "== reclutar exhaustivo"; node exh_muster.js 2>&1 | tail -3
echo "== refuerzo exhaustivo"; node exh_reinf.js 2>&1 | tail -3
echo "== fin de partida exhaustivo"; node exh_end.js 2>&1 | tail -3
echo "== Mori exhaustivo"; node exh_mori.js 2>&1 | tail -3
echo "== mazos exhaustivo"; node exh_deck.js 2>&1 | tail -3
echo "== oraculo mod Steam"; node oracle_mod.js 2>&1 | tail -2
echo "== castillos exhaustivo"; node exh_holder.js 2>&1 | tail -3
echo "== ejemplo arrollada libro"; node scenario_book2.js 2>&1 | tail -3
echo "== ejemplo movimiento libro"; node scenario_book3.js 2>&1 | tail -3
echo "== montaje diagrama libro"; node oracle_book_setup.js 2>&1 | tail -3
echo "== mapa libro p.4"; node oracle_book_map.js 2>&1 | tail -3
echo "== mapa norte y pista libro"; node oracle_book_map2.js 2>&1 | tail -3
echo "== carreteras libro"; node oracle_book_map3.js 2>&1 | tail -3
echo "== limites"; node oracle_limits.js 2>&1 | tail -16
echo "== humo UI"; timeout 250 python3 smoke_ui.py 2>&1 | tail -4
echo "== online 2 paginas"; timeout 250 python3 smoke_online.py 2>&1 | tail -8
echo "== asincrono github simulado"; SECS=90 timeout 250 python3 smoke_async.py 2>&1 | grep -v "COMENT\|A poll\|entries" | tail -9
echo "== modelo independiente de combate (300 partidas)"; node modelo_combate.js 300 2>&1 | tail -4
echo "== pruebas por frase"; node indice/pruebas_frase.js 2>&1 | tail -3
echo "== pruebas por frase 2"; node indice/pruebas_frase2.js 2>&1 | tail -3
echo "== exh_siege"; timeout 900 node exh_siege.js 2>&1 | tail -2
echo "== indice frase a frase (oraculo)"; node audit_indice_reglas.js 2>&1 | head -9
echo "== visual 390x844"; PASOS=200 timeout 400 python3 smoke_visual.py 390x844 2>&1 | tail -3 | cut -c1-300
echo "== visual 844x390"; PASOS=200 timeout 400 python3 smoke_visual.py 844x390 2>&1 | tail -3 | cut -c1-300
echo FIN
} > regress.log 2>&1
node oracle_card.js | tail -1
