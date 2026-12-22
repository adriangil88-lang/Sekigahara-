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
echo FIN
} > regress.log 2>&1
node oracle_card.js | tail -1
