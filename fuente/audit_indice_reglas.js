/* ORÁCULO DEL ÍNDICE FRASE A FRASE (v36). Sin intervención humana comprueba:
 *  1. toda frase del reglamento tiene estado (cubierta | no_normativa); ningún «hueco»; las no normativas tienen motivo; las cubiertas, ancla.
 *  2. cada prueba citada existe en el registro y pasó (0 fallos); las pruebas rápidas se re-ejecutan EN VIVO y deben dar lo mismo.
 *  3. el registro no está desfasado (huellas de engine.js, data.js y de los archivos de prueba) y el índice no ha perdido ni cambiado frases (huella global).
 *  4. el reglamento no ha cambiado: re-extracción del PDF (ruta en REGLAMENTO_PDF; el PDF no está en el repositorio) y comparación por huella de cada frase.
 *  5. las dudas de interpretación (dudas.json) citan pruebas que existen y pasan; las que no tienen prueba propia se listan como límite.
 *  6. AUTOPRUEBA: se aplican 9 corrupciones al índice/registro/PDF simulado y cada una debe provocar al menos un error.
 * Uso: node audit_indice_reglas.js [--sin-vivo]    (salida ≠ 0 si hay error). */
const fs = require('fs'), cp = require('child_process'), crypto = require('crypto'), path = require('path');
process.chdir(__dirname);
const SIN_VIVO = process.argv.includes('--sin-vivo');
const sha = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const fileHash = f => fs.existsSync(f) ? sha(fs.readFileSync(f)) : null;
const IDX = JSON.parse(fs.readFileSync('indice/indice_reglas.json')), REGJ = JSON.parse(fs.readFileSync('indice/registro.json'));
const DUDAS = JSON.parse(fs.readFileSync('indice/dudas.json'));
const globalHash = fr => sha(fr.map(f => f.h + '|' + f.sec).join(','));
const GLOBAL_ESPERADA = (fs.existsSync('indice/huella_global.txt') ? fs.readFileSync('indice/huella_global.txt', 'utf8').trim() : null);
const NO_NORM_PAGS = 'páginas 13–20 (historia y notas de diseño)';
// ---------- comprobaciones (puras: reciben copias, para poder corromperlas en la autoprueba) ----------
function comprobar(idx, reg, pdfSet, dudas, vivo) {
  const E = [];
  const fr = idx.frases, labs = reg.etiquetas;
  if (idx.n !== fr.length) E.push('n ≠ nº de frases');
  if (GLOBAL_ESPERADA && globalHash(fr) !== GLOBAL_ESPERADA) E.push('huella global del índice distinta de la esperada (frases perdidas o cambiadas)');
  const ids = new Set(); fr.forEach(f => { if (ids.has(f.id)) E.push('id repetido ' + f.id); ids.add(f.id); });
  fr.forEach(f => {
    if (!['cubierta', 'no_normativa'].includes(f.estado)) E.push('frase ' + f.id + ' (' + f.sec + ') sin estado válido: ' + f.estado);
    if (f.estado === 'no_normativa' && !f.motivo) E.push('frase ' + f.id + ' no normativa sin motivo');
    if (f.estado === 'cubierta' && !(f.anclas && f.anclas.length)) E.push('frase ' + f.id + ' cubierta sin ancla');
    if (f.estado === 'cubierta' && !((f.directas && f.directas.length) || (f.manuales && f.manuales.length))) E.push('frase ' + f.id + ' (' + f.sec + ') sin comprobación PROPIA (solo pruebas amplias): ' + f.ini);
    (f.anclas || []).forEach(k => { const l = labs[k]; if (!l) E.push('ancla inexistente ' + k + ' (frase ' + f.id + ')'); else if (l.f > 0 || l.p === 0) E.push('ancla ' + k + ' no pasa (p=' + l.p + ', f=' + l.f + ')'); });
  });
  Object.entries(labs).forEach(([k, l]) => { if (l.f > 0) E.push('la prueba ' + k + ' falla (' + l.f + ')'); });
  // registro desfasado
  Object.entries(reg.hashes).forEach(([f, h]) => { if (fileHash(f) !== h) E.push('registro desfasado: ' + f + ' cambió; reejecuta indice/registrar.sh'); });
  // PDF
  if (pdfSet) {
    const mine = new Set(fr.map(f => f.h));
    [...pdfSet].forEach(h => { if (!mine.has(h)) E.push('frase nueva o distinta en el PDF (huella ' + h + ') sin clasificar'); });
    fr.filter(f => f.pag <= 12 && f.estado !== 'no_normativa_hist').forEach(f => { if (!pdfSet.has(f.h)) E.push('frase del índice (id ' + f.id + ') ya no está en el PDF'); });
  }
  // dudas
  dudas.forEach(d => { if (d.prueba) { const l = labs[d.prueba]; if (!l || l.f > 0 || l.p === 0) E.push('duda ' + d.id + ': prueba ' + d.prueba + ' no existe o no pasa'); } });
  return E;
}
// ---------- re-ejecución en vivo de las pruebas rápidas ----------
let vivoInfo = 'omitido (--sin-vivo)';
function vivo() {
  const dir = '/tmp/reg_vivo_' + process.pid; fs.rmSync(dir, { recursive: true, force: true });
  const rapidos = ['indice/pruebas_frase.js', 'scenarios.js', 'scenarios2.js', 'scenarios3.js', 'scenarios4.js', 'oracle_data.js', 'oracle_ext.js'];
  const E = []; let n = 0;
  rapidos.forEach(f => { const r = cp.spawnSync('node', [f], { env: { ...process.env, REG_DIR: dir }, encoding: 'utf8', timeout: 240000 }); if (r.status !== 0) E.push('EN VIVO: ' + f + ' terminó con código ' + r.status); });
  const r = cp.spawnSync('node', ['modelo_combate.js', '25'], { env: { ...process.env, REG_DIR: dir }, encoding: 'utf8', timeout: 240000 }); if (r.status !== 0) E.push('EN VIVO: modelo_combate terminó con código ' + r.status);
  const live = {};
  if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(f => { const j = JSON.parse(fs.readFileSync(dir + '/' + f)); Object.entries(j.labels).forEach(([k, v]) => { const l = live[k] = live[k] || { p: 0, f: 0 }; l.p += v.p; l.f += v.f; }); });
  Object.entries(live).forEach(([k, l]) => { n++; if (l.f > 0) E.push('EN VIVO: ' + k + ' falla'); });
  // toda ancla de un archivo rápido debe verse pasar en vivo
  const FILES = new Set(['pruebas_frase', 'scenarios', 'scenarios2', 'scenarios3', 'scenarios4', 'oracle_data', 'oracle_ext', 'modelo_combate']);
  let citadas = 0;
  new Set(IDX.frases.flatMap(f => f.anclas || [])).forEach(k => { if (FILES.has(k.split('#')[0])) { citadas++; if (!live[k] || live[k].p === 0) E.push('EN VIVO: la ancla ' + k + ' no se ejercitó/pasó'); } });
  vivoInfo = n + ' aserciones en vivo, ' + citadas + ' anclas rápidas comprobadas';
  fs.rmSync(dir, { recursive: true, force: true }); return E;
}
// ---------- PDF ----------
function pdfConjunto() {
  const pdf = process.env.REGLAMENTO_PDF || '/home/claude/sek/work/rules2016.pdf';
  if (!fs.existsSync(pdf)) return { set: null, info: 'NO VERIFICADO: no hay PDF en ' + pdf + ' (el PDF tiene copyright y no está en el repositorio; define REGLAMENTO_PDF)' };
  const out = '/tmp/frases_pdf_' + process.pid + '.json';
  const r = cp.spawnSync('python3', ['-I', 'indice/extraer_reglamento.py', pdf, out], { encoding: 'utf8', timeout: 120000 });
  if (r.status !== 0) return { set: null, info: 'NO VERIFICADO: no se pudo re-extraer (' + String(r.stderr).slice(-120) + ')' };
  const fr = JSON.parse(fs.readFileSync(out)); fs.unlinkSync(out);
  return { set: new Set(fr.map(f => f.h)), info: fr.length + ' frases re-extraídas del PDF y comparadas por huella' };
}
// ---------- ejecución ----------
const clon = o => JSON.parse(JSON.stringify(o));
const pdf = pdfConjunto();
// el índice cubre páginas 2–12; las páginas 13–20 se declaran no normativas y NO se extraen: el PDF re-extraído solo llega hasta CREDITS, igual que el índice
let errores = comprobar(IDX, REGJ, pdf.set, DUDAS);
if (!SIN_VIVO) errores = errores.concat(vivo());
// ---------- autoprueba: 9 corrupciones ----------
const corrup = [
  ['quitar las anclas a una frase normativa', (i, r, p, d) => { const f = i.frases.find(f => f.estado === 'cubierta'); f.anclas = []; }],
  ['marcar una frase como hueco', (i, r, p, d) => { i.frases.find(f => f.estado === 'cubierta').estado = 'hueco'; }],
  ['citar una prueba que no existe', (i, r, p, d) => { i.frases.find(f => f.estado === 'cubierta').anclas.push('inexistente#nada'); }],
  ['una prueba citada falla', (i, r, p, d) => { const k = i.frases.find(f => f.estado === 'cubierta').anclas[0]; r.etiquetas[k].f = 1; }],
  ['borrar una frase del índice', (i, r, p, d) => { i.frases.splice(5, 1); }],
  ['el PDF trae una frase nueva', (i, r, p, d) => { p.add('deadbeef0001'); }],
  ['registro desfasado (cambió el motor)', (i, r, p, d) => { r.hashes['engine.js'] = 'xxxx'; }],
  ['quitar solo las anclas propias de una frase (queda con pruebas amplias)', (i, r, p, d) => { const f = i.frases.find(f => f.estado === 'cubierta' && f.directas && f.directas.length); f.directas = []; f.manuales = []; }],
  ['una duda cita una prueba inexistente', (i, r, p, d) => { d.push({ id: 'DX', prueba: 'inexistente#nada' }); }]
];
const fallos = [];
corrup.forEach(([n, fn]) => { const i = clon(IDX), r = clon(REGJ), p = new Set(pdf.set || [...IDX.frases.map(f => f.h)]), d = clon(DUDAS); fn(i, r, p, d); const e = comprobar(i, r, p, d); if (!e.length) fallos.push(n); });
// ---------- métricas y límites ----------
const norm = IDX.frases.filter(f => f.estado === 'cubierta'), uso = {};
norm.forEach(f => (f.anclas || []).forEach(k => uso[k] = (uso[k] || 0) + 1));
const propia = f => (f.directas && f.directas.length) || (f.manuales && f.manuales.length);
const nPropia = norm.filter(propia).length, nDirecta = norm.filter(f => (f.directas && f.directas.length)).length, nManual = norm.filter(f => !(f.directas && f.directas.length) && f.manuales && f.manuales.length).length;
const nHeredada = norm.filter(f => f.tipo === 'heredada').length;
const LIMITES = [
  `De ${norm.length} frases normativas, ${nPropia} tienen una comprobación propia (${nDirecta} con aserción específica de esa frase, ${nManual} con anclaje manual a una prueba concreta, ninguna depende solo de pruebas amplias: pendientes sin comprobación propia = ${norm.length - nPropia}).`,
  `${nHeredada} frases solo se anclan por heredar la sección padre (no hay prueba de su sección exacta).`,
  'Cada frase normativa tiene una aserción propia (etiqueta «F<sección>|<inicio de la frase>» o anclaje manual a una prueba concreta), pero que la aserción exista y pase no prueba que recoja TODOS los matices de la frase: es una comprobación de su idea central, escrita por el mismo autor.',
  'Frases cuya comprobación propia es solo un INDICIO (la regla es de mesa o física y el motor no puede observarla del todo): 3.1 «Blocks on the board should be aligned» (solo se mide que la identidad quede oculta), 3.2 «nobori» (se mide que cada daimyo tiene líder y que los líderes protagonistas deciden la partida; el dibujo del estandarte no se mide), 3.3 «Discard piles cannot be examined» (se mide que la interfaz no ofrece vista de descartes, no que ningún jugador pueda recordarlos), 4.1 «circle» (se mide que todo lugar admite bloques), 5.2.2 «Before drawing these blocks… specify the location» (se mide que el robo recibe el lugar de destino; el orden físico de decirlo antes no es observable), 8.8.5 «stacking limit of the castle» y 9.3 «Mōri» (se miden los casos construidos, no todos los reglamentos de retirada posibles).',
  'La clasificación «no normativa» (ejemplos, componentes, títulos, historia y notas de diseño, páginas 13–20 sin extraer) la hizo una persona-modelo (yo) con reglas y una lista manual: puede haber una frase normativa mal clasificada.',
  'El índice, las pruebas y los modelos los escribió el mismo autor que el motor: el riesgo de error común (misma lectura equivocada) sigue existiendo; solo lo reduce el modelo independiente de combate y las fuentes distintas (PDF, FAQ).',
  'El PDF del reglamento no está en el repositorio (copyright): la comprobación de cambios del reglamento solo corre donde se aporte (REGLAMENTO_PDF).',
  'exh_siege.js (exhaustivo de asedio, ~minutos) no se re-ejecuta en cada comprobación: se corre en la regresión completa.',
  'No se han suministrado registros de partidas reales (mesa o Tabletop Simulator): no se ha reproducido ninguna partida real y no se inventa ninguna.',
  'El modelo independiente de combate no modela retiradas, bajas por arrollada, elección de castillo (8.9.2) ni decisiones inválidas del jugador (las cubren exh_retreat, exh_overrun y las pruebas de opciones).'
];
DUDAS.filter(d => !d.prueba).forEach(d => LIMITES.push('Duda ' + d.id + ' (' + d.regla + ') sin prueba propia: ' + d.pregunta));
DUDAS.filter(d => d.nota && d.prueba).forEach(d => LIMITES.push('Duda ' + d.id + ': ' + d.nota));
// ---------- informe ----------
const c = {}; IDX.frases.forEach(f => c[f.estado] = (c[f.estado] || 0) + 1);
console.log('ÍNDICE FRASE A FRASE: ' + IDX.n + ' frases · ' + JSON.stringify(c));
console.log('PDF: ' + pdf.info); console.log('EN VIVO: ' + vivoInfo);
console.log('Dudas de interpretación: ' + DUDAS.length + ' (' + DUDAS.filter(d => d.prueba).length + ' con prueba)');
console.log('Autoprueba: ' + (corrup.length - fallos.length) + '/' + corrup.length + ' corrupciones detectadas' + (fallos.length ? ' — NO detectadas: ' + fallos.join('; ') : ''));
console.log('Errores: ' + errores.length); errores.slice(0, 25).forEach(e => console.log('  ✗', e));
console.log('LÍMITES (' + LIMITES.length + '):'); LIMITES.forEach(l => console.log('  · ' + l));
fs.writeFileSync('indice/informe_indice.json', JSON.stringify({ n: IDX.n, estados: c, propia: nPropia, normativas: norm.length, errores, limites: LIMITES, dudas: DUDAS }, null, 1));
process.exit(errores.length || fallos.length ? 1 : 0);
