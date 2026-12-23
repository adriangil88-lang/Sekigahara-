// Oráculo de LÍMITES (v33): todo lo no verificado queda DENTRO del oráculo: o se comprueba aquí, o se declara con estado explícito.
const fs=require('fs');let ok=0,bad=0;const t=(n,c)=>{if(c)ok++;else{bad++;console.log('FALLO',n)}};
const eng=fs.readFileSync('engine.js','utf8');
// 1) El motor empaquetado en las dos apps es el motor actual (huellas de v20 + reglas clave)
const MARK=['self.blocksAt(loc, side).length > 0'];
for(const f of ['sekigahara_app.html','../out/pwa/index.html']){const h=fs.readFileSync(f,'utf8');
  for(const m of MARK)t(f+' contiene '+m,h.includes(m));
  // fragmento largo del motor completo: las primeras 3000 car. tras 'class Game'
  const i=eng.indexOf('P.musterOptions');const frag=eng.slice(i,i+1500);t(f+' contiene musterOptions idéntico',h.includes(frag));}
const sw=fs.readFileSync('../out/pwa/sw.js','utf8');t('sw.js con versión de caché',/CACHE|VERSION|version/i.test(sw));
t('manifest válido',!!JSON.parse(fs.readFileSync('../out/pwa/manifest.json','utf8')).name);
console.log('Empaquetado: '+ok+' OK, '+bad+' fallos');
// 2) Humo de interfaz en 3 pantallas (iPhone vertical, horizontal, iPad) con Chromium — se lanza aparte (python)
// 3) Registro de LÍMITES con estado (nada queda solo como nota)
const LIM=[
['IA: legalidad de jugadas','VERIFICADO','regress.sh: IA vs IA con oracle/opts/inv/exh_* (0 violaciones)'],
['IA: nivel de juego (fuerza) y autoaprendizaje','NO VERIFICABLE EN REGLAS','es calidad, no regla; medida con run_strength/levels, sin oráculo de reglas'],
['Interfaz: sin errores en 3 tamaños de pantalla','VER smoke_ui.py','Chromium headless + WebGL por software; no sustituye un dispositivo real'],
['Dispositivo real iPhone/iPad/Edge','NO VERIFICADO','sin acceso a dispositivos; el usuario debe jugar y reportar'],
['Capa online WebRTC (2 jugadores)','VERIFICADO EN LOCAL (smoke_online.py)','dos páginas Chromium con señalización real: misma semilla, bandos opuestos, ~500 pasos aleatorios y estado idéntico; NO probado con red real (NAT/STUN), móviles ni latencia'],
['Capa online: partidas asíncronas por GitHub','VERIFICADO CON API SIMULADA (smoke_async.py)','dos navegadores con tokens distintos y una API de issues/comentarios simulada: crear, listar, abrir, ~60 s de jugadas aleatorias y convergencia al mismo estado; NO probado contra la API real de GitHub (límites de tasa, notificaciones, permisos del token)'],
['Carreteras tapadas por pilas en el dibujo (4)','PARCIAL','solo existencia (oracle_book_map3.js)'],
['Identidad de cada bloque en el dibujo p.4','NO LEGIBLE','la identidad se verifica con el mod de Steam (oracle_mod.js)'],
['Diferencia 2013 vs 2016 del libro','PARCIAL','texto 2013 con columnas mezcladas; reglas clave comparadas a mano'],
['FAQ con varias lecturas (comunidad)','PARCIAL','probada solo la lectura mayoritaria; ver RULINGS.md'],
['Control de lugares de recursos (lectura comunidad vs libro 4.2)','LÍMITE DOCUMENTADO','RULINGS.md'],
['FAQ nº46 (reclutar en castillo sitiado) y R8.101','LÍMITE DOCUMENTADO','RULINGS.md'],
['GitHub: motor v20 corregido','PENDIENTE DE ORDEN DEL USUARIO','no se sube hasta que lo diga'],
];
for(const [a,b,c] of LIM)console.log('LÍMITE ['+b+'] '+a+' — '+c);
console.log('Límites registrados dentro del oráculo: '+LIM.length);
process.exit(bad?1:0);
