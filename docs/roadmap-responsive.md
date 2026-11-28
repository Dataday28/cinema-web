# Roadmap — Fase responsive (móvil y TV)

Continuación de la 1.0 (escritorio) y de las mejoras menores V8.x. Orden acordado:
**primero móvil (Fase 7, V9.x) y después TV / mando a distancia (Fase 8, V10.x)**.

Mismas reglas que hasta ahora (`AGENTS.md`): una versión pequeña cada vez, validación del usuario antes de
avanzar, sin dependencias nuevas salvo acuerdo, sin romper escritorio ni MediaPreview V2, y la checklist de
regresión (`docs/regression-checklist.md`) al cerrar cada fase. **No mezclar** cambios de móvil y TV en la misma
versión.

## Punto de partida (revisado en el código)

Ya existe algo de base responsive, pero la app está pensada para ratón y teclado:

| Área | Estado actual | Problema en móvil / TV |
| --- | --- | --- |
| Navbar | Menú hamburguesa en `< md`; buscador `hidden sm:flex` | En móvil no hay búsqueda |
| Filas (`MediaRow`) | Scroll horizontal nativo con snap; flechas solo en `md+` | Bien en táctil; en TV hace falta foco por mando |
| Tarjetas (`MediaCard`) | Vista previa al pasar el ratón (`onMouseEnter`) y con teclado | En táctil no hay hover: el primer toque puede comportarse de forma ambigua |
| Hero | `min-h-[88vh]`, logo `max-w-150`, descripción al hacer hover | Ocupa toda la pantalla del móvil; la descripción nunca se ve sin hover |
| Detalles | Modal `max-w-5xl`, cabecera `aspect-16/7`, columnas `md:grid-cols` | En móvil la cabecera es muy baja y los botones pueden solaparse |
| Reproductor | Controles al mover el ratón, clic/doble clic en el vídeo, `requestFullscreen` | En iPhone no existe la Fullscreen API en elementos; gestos táctiles sin definir |
| Barra de progreso | Ratón + `onTouchEnd` | Arrastre táctil y miniaturas sin probar |
| Teclado | Flechas entre tarjetas y filas, atajos del reproductor | Base útil para el mando de TV, pero no es navegación espacial global |

## Decisiones antes de empezar

1. **Dispositivos de prueba** (los dirá el usuario): móvil Android (Chrome) y/o iPhone (Safari); tamaño de
   referencia 360–430 px de ancho. Para TV: qué televisor/navegador (Android TV/Google TV con Chrome, webOS de LG,
   Tizen de Samsung o un navegador en un PC conectado a la TV).
2. **Acceso desde el móvil**: por la IP de la red (`npm run dev -- --host` / `npm run preview -- --host`). Por http
   no hay contexto seguro (ya contemplado: `getDeviceId` y `useId`); revisar que nada nuevo dependa de él.
3. **Detección de táctil**: por capacidad (`(hover: none)`, `(pointer: coarse)`), no por ancho de pantalla
   (una tablet con ratón o un portátil táctil deben funcionar bien con ambos).

---

## Fase 7 — Móvil (V9.x)

Objetivo: usar toda la app con una mano en un móvil en vertical (y reproducir en horizontal), sin perder nada de
escritorio.

### V9.1 — Base táctil y detección de capacidades
- Hook `usePointerCapabilities` (o ampliar `hooks/useBrowserState.ts`) con `(hover: hover)` y `(pointer: coarse)`
  vía `useSyncExternalStore`.
- Revisar `index.html`: `viewport` con `viewport-fit=cover`, `theme-color`; márgenes seguros
  (`env(safe-area-inset-*)`) en Navbar, reproductor y elementos `fixed`.
- Tamaño mínimo de objetivos táctiles (~44 px) en botones de icono (Mi lista, cerrar, altavoz, controles).
- Evitar el doble toque/zoom accidental en controles (`touch-action: manipulation`).
- **Pruebas**: escritorio sin cambios; en móvil, que no haya scroll horizontal de página en ninguna ruta.

### V9.2 — Navegación y búsqueda en móvil
- Búsqueda accesible en móvil: botón de lupa en el Navbar que abre el campo (o entrada en el menú) reutilizando
  `NavbarSearch` y la ruta `/buscar?q=` (mismo debounce y comportamiento).
- Menú hamburguesa: cierre al navegar, foco gestionado, Escape, y opciones del menú de perfil accesibles.
- Footer y páginas de servidor/login/configuración legibles a 360 px.

### V9.3 — Tarjetas y vistas previas en táctil
- En dispositivos sin hover: **sin vista previa por hover**. Toque en la tarjeta = abrir detalles (o reproducir
  en "Continuar viendo", como ya hace Enter). No tocar la lógica de MediaPreview V2 en escritorio: la rama táctil
  se decide en `MediaCard` antes de programar la vista previa.
- Tamaños de tarjeta y número de tarjetas visibles por fila según ancho (`MediaCard`, `MediaGrid`).
- Cuadrícula de Películas/Series/Mi lista: 2–3 columnas en móvil; filtros (`LibraryFilters`) en una fila con
  scroll o en un panel desplegable.

### V9.4 — Hero y modal de detalles
- Hero: altura menor en móvil (p. ej. `min-h-[60vh]`), logo y tipografía más pequeños, descripción corta visible
  sin hover; flechas del carrusel ocultas y **deslizar** para cambiar de destacado (eventos `pointer`, sin
  librerías); tráiler de fondo según `(hover: none)` y ahorro de datos (`navigator.connection.saveData` si existe).
- Detalles: a pantalla completa en móvil (hoja inferior o página), cabecera 16:9, botones apilados, botón de
  cerrar alcanzable; lista de episodios y selector de temporada cómodos con el dedo.

### V9.5 — Reproductor táctil
- Toque = mostrar/ocultar controles (no pausar); doble toque a izquierda/derecha = −10 s / +10 s; botón central
  grande de reproducir/pausar.
- Pantalla completa: Fullscreen API donde exista; en iPhone, `webkitEnterFullscreen` del `<video>` (verificar
  soporte real y que los subtítulos propios — `SubtitleOverlay` — sigan funcionando o usar pistas nativas).
- Bloqueo de orientación a horizontal al entrar en pantalla completa (`screen.orientation.lock`, solo donde se
  permita; nunca obligatorio).
- Barra de progreso con arrastre táctil (eventos `pointer`), miniaturas Trickplay durante el arrastre.
- Menús de audio/subtítulos y tarjeta de siguiente episodio adaptados a pantalla pequeña.
- Compatibilidad de formatos en móvil: revisar el perfil de dispositivo (Safari iOS: HLS nativo, sin MSE en
  iPhone antiguos → comprobar ruta de hls.js vs nativa) y que el fallback a conversión (V4.2b) actúe bien.

### V9.6 — Cierre de la fase móvil
- Ampliar `docs/regression-checklist.md` con una sección "Móvil" (vertical/horizontal, táctil, iOS/Android).
- Rendimiento en móvil de gama media: imágenes con tamaños adecuados (`getImageUrl` con anchos menores),
  `loading="lazy"`, tráileres desactivables por datos móviles.
- Accesibilidad: zoom del navegador permitido, lector de pantalla móvil (TalkBack/VoiceOver) en flujos básicos.
- Etiquetar como **1.1.0** tras la validación.

---

## Fase 8 — TV y mando a distancia (V10.x)

Objetivo: usar la app desde el sofá con un mando (flechas, OK, Atrás), a 3 m de distancia (interfaz "10-foot").
Empezar cuando la fase móvil esté validada.

### V10.1 — Modo TV y entrada por mando
- Activación del modo TV: detección por agente de usuario conocido (webOS, Tizen, Android TV) + opción manual en
  Configuración (persistida) + `?tv=1` para pruebas en el PC.
- Mapa de teclas del mando: flechas, Enter/OK, **Atrás** (`Escape`, `Backspace`, webOS `461`, Tizen `10009`,
  `GoBack`), teclas multimedia (`MediaPlayPause`, `MediaPlay`, `MediaPause`, `MediaFastForward`,
  `MediaRewind`). Centralizar en una utilidad con pruebas Vitest.
- Atrás coherente en toda la app: cerrar overlay → volver de página → no salir de la app sin confirmar.

### V10.2 — Navegación espacial
- Ampliar la navegación existente (`utils/mediaNavegation.ts`, filas y cuadrícula) a **toda la página**: Navbar,
  Hero, filas, filtros, footer y modal, con foco siempre visible y nunca perdido.
- Sin librerías nuevas en principio (decidir con el usuario si hiciera falta una).
- Desplazamiento automático para mantener el elemento enfocado visible (filas y página).
- Recordar el último foco por fila/página al volver.

### V10.3 — Interfaz 10-foot
- Escala de tipografía y espaciado para TV, márgenes de seguridad (~5 % por overscan), foco muy visible
  (escala + borde), sin depender de hover.
- Hero y tarjetas: la vista previa/tráiler se activa por **foco** tras una demora (reutilizar la ruta de teclado de
  MediaPreview), con sonido según preferencias.
- Detalles a pantalla completa con foco inicial en Reproducir.

### V10.4 — Reproductor con mando
- OK = play/pausa, izquierda/derecha = saltos (mantener pulsado = saltos acelerados), arriba/abajo = mostrar
  controles/menús, Atrás = ocultar controles o salir.
- Menús de audio/subtítulos, saltar intro y siguiente episodio navegables con flechas.
- Rendimiento y códecs en navegadores de TV (perfil de dispositivo, transcodificación).

### V10.5 — Cierre de la fase TV
- Sección "TV" en la checklist de regresión; pruebas en el televisor real elegido.
- Rendimiento: animaciones mínimas, menos elementos en pantalla, imágenes más ligeras.
- Etiquetar como **1.2.0**.

---

## Después

- Evaluar app nativa (React Native/Expo, Flutter, Kotlin) con una prueba de concepto de login, biblioteca y
  reproducción real, usando lo aprendido en estas fases (ver `AGENTS.md`).
- Empaquetado como PWA (instalable en móvil) como alternativa ligera a una app nativa: valorar al cerrar la Fase 7.

## Riesgos conocidos

- **iOS Safari**: pantalla completa, autoplay, HLS nativo vs hls.js y subtítulos propios se comportan distinto;
  necesita pruebas en un iPhone real.
- **Hover en táctil**: los navegadores móviles emulan `mouseenter` en el primer toque; si no se separa la rama
  táctil, la vista previa puede abrirse y bloquear el toque.
- **Navegadores de TV**: motores antiguos (algunas versiones de Tizen/webOS) pueden no soportar sintaxis o APIs
  modernas (`useEffectEvent` es de React, sin problema; revisar CSS `cq*`, `:focus-visible`, `aspect-ratio`).
- **Mixed content / CORS**: igual que en escritorio; en TV no hay herramientas de desarrollo cómodas.
