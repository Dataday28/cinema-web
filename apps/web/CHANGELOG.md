# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones según [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

## [1.2.0] — Modo TV

### TV y mando a distancia
- Modo TV en Configuración (Automático / Activado / Desactivado) o con `?tv=1` en la dirección; se activa solo si el navegador se identifica como televisor.
- Botón Atrás del mando: cierra lo abierto, vuelve a la página anterior y pide confirmación antes de salir de la app.
- Navegación con las flechas por toda la página (menú, destacados, filas, filtros, detalles), recordando la última tarjeta de cada fila y el último foco de cada página.
- Foco muy visible, detalles a pantalla completa y tarjetas sin vista previa (OK abre los detalles; en "Continuar viendo" reproduce y ⓘ abre los detalles).
- Reproductor con mando: OK reproduce/pausa, izquierda/derecha saltan (más rápido al mantener), arriba/abajo muestran los controles y Atrás los oculta antes de salir; teclas multimedia del mando.
- Menos efectos de desenfoque en modo TV para ir más fluido.

### Limitaciones conocidas
- Los navegadores de TV en "modo cursor" no envían las flechas a la página: ahí solo funcionan el cursor y el botón Atrás.
- Rendimiento y códecs en navegadores de TV no probados en un televisor real.

## [1.1.0] — Versión móvil

### Móvil (Android con Chrome o Brave)
- Interfaz adaptada a pantallas táctiles: sin desbordes, márgenes seguros (muesca y barra de gestos) y botones cómodos de pulsar.
- Buscador y menú en móvil.
- Tarjetas sin vista previa: tocar abre los detalles; en "Continuar viendo" tocar reproduce y ⓘ abre los detalles. Cuadrículas a 2 columnas.
- Destacados con solo imagen y título: tocar abre los detalles y deslizar cambia de destacado.
- Detalles a pantalla completa; el botón Atrás de Android los cierra.
- Reproductor táctil: toque para mostrar/ocultar controles, doble toque para saltar 10 s o pantalla completa, controles centrales, barra de progreso arrastrable, giro a horizontal y menús adaptados.
- Sin tráiler automático en móvil ni con el ahorro de datos activado.

### Añadido
- Tráiler de fondo en el carrusel de destacados (Inicio, Películas, Series) y en el modal de detalles cuando el título lo tiene; si no, se mantiene la imagen.
- "Continuar viendo" indica si la serie de un episodio ya está en Mi lista.

### Corregido
- Las vistas previas fallaban al abrir la web por `http://` desde otro equipo de la red.
- Las vistas previas respetan "Iniciar sin sonido" y el tráiler alternativo conserva el estado del sonido.

### Corregido
- Reproducir desde los detalles en móvil volvía a la página sin reproducir.

### Rendimiento
- Las páginas se descargan al visitarlas y las librerías van en archivos propios que el navegador conserva entre versiones.
- Las tarjetas descargan imágenes de 960 px en lugar de 1920 px; los episodios se cargan al acercarse.

## [1.0.0] — Primera versión estable para escritorio

### Reproducción
- Play unificado desde Hero, vista previa, detalles, episodios, "Continuar viendo", búsqueda y recomendaciones; las series reproducen el episodio pendiente (NextUp) o el siguiente correcto.
- El modal de detalles ya no queda encima del reproductor; el reproductor tiene ruta propia sin barra de navegación.
- Progreso fiable: inicio, progreso y fin se reportan al volver, con Escape, al cambiar de pista, al pasar de episodio y al cerrar la pestaña (mejor esfuerzo).
- Siguiente episodio con tarjeta y cuenta atrás (en los créditos si hay marcadores), botón y tecla `N`; cruza temporadas y omite especiales; mantiene la pantalla completa.
- Saltar intro y resumen con MediaSegments (tecla `S`).
- Conversión automática en el servidor si el navegador no admite el formato.
- Idioma de audio y subtítulos recordado por serie.
- Recomendaciones al terminar una película.
- Pantallas de carga y error con reintento; reintentos limitados de hls.js.

### Biblioteca y descubrimiento
- Fichas de detalle rediseñadas: abren en la temporada del episodio pendiente y lo resaltan; diálogo accesible con foco gestionado.
- Películas y Series en cuadrícula con carga progresiva, filtros en la URL y carrusel de destacados.
- Mi lista sincronizada con los favoritos de Jellyfin.
- Búsqueda de películas, series y episodios.
- Barra de navegación con rutas reales, sección activa, usuario y cierre de sesión.

### Conexión y experiencia general
- Selección de servidor con servidores recientes, sugerencias y dirección manual; sesión guardada por servidor.
- Mensajes de error según la causa (sin conexión, tiempo de espera, sesión caducada…) y tiempo máximo de espera de 20 s.
- Sesión caducada o revocada: vuelta al login con aviso y regreso a la página anterior.
- Indicador de conexión con reintento automático y recarga de las páginas al recuperarse.
- Footer, avisos globales, estados de carga/vacío/error y protección ante errores de interfaz.

### Calidad
- TypeScript estricto con comprobación de accesos a listas.
- 63 pruebas automáticas (Vitest) de la lógica de reproducción, errores, servidores y pistas.
- Checklist de regresión manual en `docs/regression-checklist.md`.
- Lint sin problemas; dependencias sin vulnerabilidades conocidas.
- Carga inicial reducida a menos de la mitad (el reproductor se descarga al usarlo).
- Mejoras de accesibilidad con teclado en el reproductor.

### Eliminado
- Registros de depuración que mostraban datos de las peticiones en la consola.
- Controles sin función (notificaciones, "Mi perfil", "Me gusta").
- `.env` y volcados de datos fuera del repositorio (`.env.example` como plantilla).
