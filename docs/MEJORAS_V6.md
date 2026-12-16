# Sekigahara v6 — mejoras de producto (sin tocar las reglas)

Todo lo nuevo vive en `extras.js` (un módulo que solo escucha eventos del motor y peticiones de la interfaz) más cuatro ganchos mínimos en `ui.js`. Las reglas (`engine.js`) no cambian en esta versión.

## Hecho
| Punto | Qué hay |
|---|---|
| Tutorial | 6 diapositivas + partida de práctica (Tokugawa vs IA fácil, semilla fija) con recuadro 🎓 en cada decisión nueva: qué decides, regla y consejo |
| Ayuda en contexto | Botón 💡 en todos los popups y en la barra de herramientas: explica la decisión, cita la regla (6.2, 7.3, 8.5…) y da un consejo |
| Consejero | Dentro de 💡: «Pedir consejo a la IA difícil» muestra sus 3 mejores opciones con su porcentaje (política aprendida, como segunda opinión) |
| Panel de estado | 📊: calendario de las 14 jugadas, quién mueve primero, PV, castillos, recursos, mano, mazo/descarte, bloques en mapa, caja, bajas, Mōri, discos y mapa de castillos |
| Previsión del impacto | En cada despliegue: «Si terminara ahora: ganarías/perderías · bajas tuyas · bajas del rival». Medidor ⚔ con barra durante toda la batalla y «+N» flotante en cada despliegue |
| Sonido | Efectos y música generativa 100 % sintetizados (WebAudio, sin archivos): cartas, despliegue, pasos, bajas, taiko de batalla, cuerno, gong de castillo, koto; la música acelera con las semanas y en combate. Ajustes: efectos, música, volumen |
| Cámara | Acercamiento automático al lugar de cada batalla o asedio |
| Háptica | Vibración en combates y bajas donde el dispositivo lo permite (iPhone no lo permite a páginas web) |
| Estilos de IA | Equilibrado, Agresivo, Cauteloso, Economista, Astuto: sesgos sobre las decisiones que se suman a lo aprendido (el autoaprendizaje sigue activo) |
| Equilibrio | Ver `EQUILIBRIO.md` |
| Accesibilidad | Texto normal/grande/muy grande, alto contraste, marcas ▲/■ por bando para daltonismo, menos animaciones |
| Sin conexión | El HTML ya es autónomo. Carpeta `pwa/`: manifiesto, service worker con versión nueva en cada compilación, aviso «Hay una versión nueva» + «Actualizar», iconos |
| Datos | Estadísticas locales (victorias por bando y dificultad), historial de 12 partidas con «▶ Ver» (repetición), exportar/importar copia (partidas, estadísticas, lo aprendido por la IA) |

## No hecho, y por qué
- **Partidas asíncronas con notificación y guardado en la nube**: necesitan un servidor propio y cuentas. Lo que cabe sin servidor está hecho: el modo online directo (WebRTC) y exportar/importar copias entre dispositivos.
- **Telemetría**: no se envía nada a ningún sitio; las estadísticas son locales.
- **Música y efectos «de estudio»**: son síntesis; para un acabado comercial haría falta grabar o comprar sonidos.
- **Resolución dramática de la batalla con animaciones por carta**: hay acercamiento de cámara, medidor y cifras flotantes, pero no animaciones de bloque «con peso» (esto exige trabajo de arte 3D).
- **Pruebas en iPhone, iPad y Edge reales**: no tengo acceso a esos dispositivos. Se probó en Chromium (vertical, horizontal, sin conexión con el service worker).
- **Licencia**: ver `LEGAL_Y_LICENCIA.md`.

## Error propio encontrado y corregido por las pruebas
La clase CSS del recuadro de ayuda (`xcb`) coincidía con la clase del modo daltonismo del `<body>`: al activarlo la pantalla quedaba en negro. Detectado en la prueba en horizontal, corregido (`xcbody`).
