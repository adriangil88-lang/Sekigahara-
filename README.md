# Sekigahara digital (uso personal)

Aplicación web (PWA) para jugar a Sekigahara contra la IA o con amigos. Se abre desde GitHub Pages y se actualiza sola cada vez que se sube una versión nueva.

## Partidas asíncronas y copia en la nube (sin servidor propio)

Todo funciona con tu cuenta de GitHub:

1. Crea un token: GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic), con permisos `public_repo` y `gist` (añade `repo` si usas un repositorio privado). **No lo compartas con nadie.** Se guarda solo en tu navegador.
2. En la app: «Partidas asíncronas con un amigo» o «Ajustes → Nube». Pega el token y prueba la conexión.
3. Copia en la nube: se guarda en un gist secreto de tu cuenta (partidas, estadísticas y lo aprendido por la IA).
4. Partida asíncrona: se crea una incidencia por partida; cada tanda de jugadas es un comentario. GitHub avisa al rival con una mención (@usuario) en su móvil o correo.

Para partidas privadas usa un repositorio **privado** como «repositorio de las partidas» (en Ajustes → Nube): en uno público cualquiera puede leer las decisiones.

## Contenido
- `index.html`, `sw.js`, `manifest.json`: la aplicación.
- `fuente/`: código propio (motor, IA, interfaz, nube). Los recursos del juego no se incluyen.
- `docs/`: auditoría, mejoras, equilibrio y nota legal.
