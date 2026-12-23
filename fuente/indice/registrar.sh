#!/bin/bash
# Ejecuta las pruebas en modo registro y construye indice/registro.json (aserciones superadas). Uso: bash indice/registrar.sh
cd "$(dirname "$0")/.."; export REG_DIR=/tmp/reg_$$; rm -rf $REG_DIR
for f in oracle_ext scenarios scenarios2 scenarios3 scenarios4 scenario_book scenario_book2 scenario_book3 oracle_data oracle_card oracle_mod oracle_book_setup oracle_book_map3 exh_reinf exh_muster exh_end exh_deck exh_mori exh_holder exh_retreat exh_overrun exh_move indice/pruebas_frase indice/pruebas_frase2; do [ -f $f.js ] && timeout 300 node $f.js >/dev/null 2>&1; done
node modelo_combate.js 100 >/dev/null 2>&1
node run_oracle.js 60 >/dev/null 2>&1; node run_oracle_opts.js 40 >/dev/null 2>&1; node run_oracle_inv.js 40 >/dev/null 2>&1; node run_audit.js 60 /tmp/ar_reg.json >/dev/null 2>&1
node indice/construir_registro.js $REG_DIR
