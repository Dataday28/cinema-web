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

1. **Dispositivos de prueba** (decidido por el usuario): **móvil Android con Chrome o Brave** y **TV con Android
   TV**. Tamaño de referencia 360–430 px de ancho. iPhone/Safari, webOS y Tizen quedan fuera de las pruebas: se
   evita romperlos, pero no se validan (los puntos de iOS de V9.5 pasan a "si hay dispositivo"). Brave bloquea
   rastreadores y puede afectar a los tráileres de YouTube: comprobarlo en V9.4.
2. **Acceso desde el móvil**: por la IP de la red (`npm run dev -- --host` / `npm run preview -- --host`). Por http
   no hay contexto seguro (ya contemplado: `getDeviceId` y `useId`); revisar que nada nuevo dependa de él.
3. **Detección de táctil**: por capacidad (`(hover: none)`, `(pointer: coarse)`), no por ancho de pantalla
   (una tablet con ratón o un portátil táctil deben funcionar bien con ambos).

---

## Fase 7 — Móvil (V9.x)

Objetivo: usar toda la app con una mano en un móvil en vertical (y reproducir en horizontal), sin perder nada de
escritorio.

### V9.1 — Base táctil y detección de capacidades 🟡 implementada
- Estilos por capacidad con la variante `pointer-coarse:` de Tailwind 4. El hook con `(hover: hover)` para la
  lógica (ampliando `hooks/useBrowserState.ts`) se añade en V9.3, cuando haya un consumidor.
- Revisar `index.html`: `viewport` con `viewport-fit=cover`, `theme-color`; márgenes seguros
  (`env(safe-area-inset-*)`) en Navbar, reproductor y elementos `fixed`.
- Tamaño mínimo de objetivos táctiles (~44 px) en botones de icono (Mi lista, cerrar, altavoz, controles).
- Evitar el doble toque/zoom accidental en controles (`touch-action: manipulation`).
- **Pruebas**: escritorio sin cambios; en móvil, que no haya scroll horizontal de página en ninguna ruta.

### V9.2 — Navegación y búsqueda en móvil 🟡 implementada
- Lupa en el Navbar (`< sm`) que abre un campo a todo el ancho (`NavbarSearch variant="mobile"`, texto de 16 px,
  tecla "Buscar" del teclado); visible siempre en `/buscar`. Menú y búsqueda se cierran al cambiar de página;
  el menú también con Escape o tocando fuera.
- Búsqueda accesible en móvil: botón de lupa en el Navbar que abre el campo (o entrada en el menú) reutilizando
  `NavbarSearch` y la ruta `/buscar?q=` (mismo debounce y comportamiento).
- Menú hamburguesa: cierre al navegar, foco gestionado, Escape, y opciones del menú de perfil accesibles.
- Footer y páginas de servidor/login/configuración legibles a 360 px.

### Petición del usuario (tras V9.1) y propuesta

El usuario pide **quitar las vistas previas en móvil** y que **los detalles ocupen toda la pantalla**. Propuesta
**aceptada por el usuario** (los cinco puntos): 1–2 en V9.3, 3–5 en V9.4.
1. Sin vista previa en táctil; tocar una tarjeta abre los detalles a pantalla completa, donde ya se reproduce el
   tráiler (no se pierde esa función).
2. "Continuar viendo": tocar reproduce directamente (como Enter hoy) y un botón ⓘ pequeño en la tarjeta abre
   los detalles.
3. Botón/gesto **Atrás de Android cierra los detalles** en lugar de salir de la página (entrada en el historial al
   abrir el modal).
4. Hero en móvil **sin tráiler automático** (solo imagen): ahorra datos y batería y evita sonido inesperado; el
   tráiler sigue en detalles. En detalles, sin autoplay si el navegador indica ahorro de datos.

### V9.3 — Tarjetas y vistas previas en táctil 🟡 implementada
- Hecho: `useCanHover()` (`(hover: hover)`) en `hooks/useBrowserState.ts`; en táctil `MediaCard` no abre vista
  previa (ni por el `mouseenter` emulado ni por el foco del toque) y el toque ejecuta la acción principal; botón ⓘ
  (fuera del `article`) en "Continuar viendo"; tarjetas de carrusel a `62vw`; `MediaGrid` a 2 columnas en `< sm`;
  filtros en rejilla de 2 columnas.
- Nota para TV (V10.3): Android TV probablemente informa `hover: none`, así que con esta rama el foco por mando
  no abre la vista previa; en modo TV habrá que reactivarla por foco.

Plan original:
- En dispositivos sin hover: **sin vista previa por hover**. Toque en la tarjeta = abrir detalles (o reproducir
  en "Continuar viendo", como ya hace Enter). No tocar la lógica de MediaPreview V2 en escritorio: la rama táctil
  se decide en `MediaCard` antes de programar la vista previa.
- Tamaños de tarjeta y número de tarjetas visibles por fila según ancho (`MediaCard`, `MediaGrid`).
- Cuadrícula de Películas/Series/Mi lista: 2–3 columnas en móvil; filtros (`LibraryFilters`) en una fila con
  scroll o en un panel desplegable.

### V9.4 — Hero y modal de detalles 🟡 implementada
- Hecho: detalles a pantalla completa en `< sm` (✕ `sticky` con margen seguro, `overflow-clip` en el diálogo),
  cabecera 16:9 con título/botones debajo, Reproducir a todo el ancho, filas de episodios compactas con el play
  siempre visible en táctil; Atrás de Android cierra los detalles (`utils/detailsHistory.ts` + `MediaDetails`;
  `PlaybackContext.play` reemplaza esa entrada); sin tráiler con ahorro de datos (`prefersDataSaving`); Hero sin
  tráiler en táctil, más bajo (`70svh`), logo/título menores, descripción visible (3 líneas), deslizar para cambiar
  de destacado y flechas ocultas en táctil.
- Ajustes tras validar (pedidos por el usuario): Hero en táctil solo con imagen (4:3 en `< sm`) y título; sin
  metadatos, descripción ni botones; tocarlo abre los detalles. Corregido: Reproducir desde detalles en móvil
  volvía a la página sin reproducir (al cerrar, `navigate(-1)` deshacía el `replace` a `/watch`, porque el
  router actualiza `location` en una transición); ahora solo retrocede si el navegador sigue en la URL de detalles.

Plan original:
- Hero: altura menor en móvil (p. ej. `min-h-[60vh]`), logo y tipografía más pequeños, descripción corta visible
  sin hover; flechas del carrusel ocultas y **deslizar** para cambiar de destacado (eventos `pointer`, sin
  librerías); tráiler de fondo según `(hover: none)` y ahorro de datos (`navigator.connection.saveData` si existe).
- Detalles: a pantalla completa en móvil (hoja inferior o página), cabecera 16:9, botones apilados, botón de
  cerrar alcanzable; lista de episodios y selector de temporada cómodos con el dedo.

### V9.5 — Reproductor táctil 🟡 implementada
- Hecho: toque = mostrar/ocultar controles (no pausa); doble toque en el tercio izquierdo/derecho = −10/+10 s
  (seguir tocando encadena saltos) y en el centro = pantalla completa (`utils/touchGestures.ts` con pruebas);
  controles centrales grandes en táctil (`TouchPlaybackControls`) y barra inferior sin esos botones ni el
  deslizador de volumen; eventos de puntero en vez de ratón (el `mousemove` de compatibilidad tras un toque
  reabría los controles y dejaba fija la etiqueta de tiempo de la barra); barra de progreso con pulgar visible y
  zona de toque de 28 px, salto al soltar (`pointerup`); pantalla completa con `try/catch`, giro a horizontal
  donde se permita (`screen.orientation.lock`, se libera al salir) y `webkitEnterFullscreen` como alternativa en
  iPhone; menú de audio/subtítulos a lo ancho en `< sm` con altura máxima y desplazamiento; tarjeta de siguiente
  episodio y "Saltar intro" adaptadas. Formatos: sin cambios (DirectPlay → fallback a conversión de V4.2b);
  comprobar en Android.
- Ajustes tras validar (pedidos por el usuario): en táctil, cabecera más pequeña (botón Volver 40 px, título
  `text-lg`), barra de progreso más abajo y pegada a los iconos (40 px, iconos de 28 px); un toque en cualquier
  zona libre (video o degradados) oculta controles y menú de pistas, también en pausa (`hiddenByTap` en Watch;
  botones, barra y paneles `data-player-panel` no cuentan).

Plan original:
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

### V9.6 — Cierre de la fase móvil ✅ validada
- Hecho: sección "10. Móvil" en `docs/regression-checklist.md`; imágenes de tarjeta `Thumb` a 960 px (antes
  1920 px por tarjeta); `loading="lazy"` en episodios; versión **1.1.0** (`package.json`, lockfile, `appInfo.ts`)
  y `CHANGELOG.md`. Ya cumplido antes: zoom permitido (V9.1), sin tráiler en táctil ni con `saveData` (V9.4).
  Pendiente del usuario: repasar la sección Móvil, commit y etiqueta `v1.1.0`.

Plan original:
- Ampliar `docs/regression-checklist.md` con una sección "Móvil" (vertical/horizontal, táctil, iOS/Android).
- Rendimiento en móvil de gama media: imágenes con tamaños adecuados (`getImageUrl` con anchos menores),
  `loading="lazy"`, tráileres desactivables por datos móviles.
- Accesibilidad: zoom del navegador permitido, lector de pantalla móvil (TalkBack/VoiceOver) en flujos básicos.
- Etiquetar como **1.1.0** tras la validación.

---

## Fase 8 — TV y mando a distancia (V10.x)

Objetivo: usar la app desde el sofá con un mando (flechas, OK, Atrás), a 3 m de distancia (interfaz "10-foot").
Empezar cuando la fase móvil esté validada.

### V10.1 — Modo TV y entrada por mando ✅ validada
- Hecho: `utils/tvRemote.ts` (detección por agente de usuario, preferencia, `?tv=`, mapa de teclas y marcas de
  historial; 12 pruebas); `TvModeProvider` + `hooks/useTvMode.ts` (preferencia en localStorage, `<html
  data-tv-mode>`); panel "Modo TV" en Configuración (Automático / Activado / Desactivado);
  `components/tv/TvRemoteHandler.tsx`: Atrás del mando (GoBack, BrowserBack, Retroceso fuera de campos, webOS 461,
  Tizen 10009) cierra lo abierto reutilizando Escape (detalles, reproductor y elementos con `data-dismissable`:
  vista previa y menús del Navbar), si no vuelve a la página anterior; entrada raíz marcada + copia encima para que
  Atrás (también el del navegador) pida confirmación antes de salir. En TV los detalles usan la entrada de historial
  de V9.4. Teclas multimedia en el reproductor (solo modo TV).
- Validado en Android TV con un navegador genérico ("NAVEGADOR"): Atrás cierra y retrocede correctamente.

Plan original:
- Objetivo de prueba: **Android TV** (navegador basado en Chromium; el mando envía flechas, Enter y Atrás como
  `Escape`/`GoBack`/`BrowserBack` según el navegador: verificar en el televisor real).
- Activación del modo TV: detección por agente de usuario conocido (webOS, Tizen, Android TV) + opción manual en
  Configuración (persistida) + `?tv=1` para pruebas en el PC.
- Mapa de teclas del mando: flechas, Enter/OK, **Atrás** (`Escape`, `Backspace`, webOS `461`, Tizen `10009`,
  `GoBack`), teclas multimedia (`MediaPlayPause`, `MediaPlay`, `MediaPause`, `MediaFastForward`,
  `MediaRewind`). Centralizar en una utilidad con pruebas Vitest.
- Atrás coherente en toda la app: cerrar overlay → volver de página → no salir de la app sin confirmar.

### V10.2 — Navegación espacial ✅ validada (en PC con `?tv=1`)
- Hecho (solo modo TV, fuera del reproductor): `utils/spatialNavigation.ts` (elección del vecino por geometría y
  qué flechas son del control enfocado; 11 pruebas) y `components/tv/TvSpatialNavigation.tsx`: flechas en toda la
  página (Navbar, Hero, filas, filtros, footer, detalles y diálogo de salida). Las tarjetas siguen moviéndose ellas
  mismas en filas/cuadrículas; lo que no resuelven pasa a la navegación espacial. Con un diálogo modal, solo dentro
  de él. Navbar como capa fija (`data-spatial-layer`): solo se elige si no hay contenido en esa dirección; subir a
  él vuelve arriba. Desplazamiento para mantener visible lo enfocado (`scroll-padding-top` en modo TV). Memoria:
  última tarjeta por fila (`utils/rowFocusMemory.ts`) y último foco por entrada de historial (la primera flecha al
  volver a una página lo recupera; sin foco previo, el primer elemento visible del contenido). Campos de texto:
  izquierda/derecha mueven el cursor y arriba/abajo salen; `select` se abre con OK; opciones (radio) con
  izquierda/derecha. Botones ‹ › de las filas sin foco en TV.
- Hallazgo en el televisor: el navegador usado ("NAVEGADOR") funciona en **modo cursor** (las flechas mueven un
  puntero), así que la página no recibe las flechas y la navegación espacial no se activa ahí. Atrás sí funciona.
  Hace falta un navegador de TV que envíe las teclas a la página (o un modo "teclado/D-pad" en el actual) para
  validar V10.2–V10.4 en el televisor real.

Plan original:
- Ampliar la navegación existente (`utils/mediaNavegation.ts`, filas y cuadrícula) a **toda la página**: Navbar,
  Hero, filas, filtros, footer y modal, con foco siempre visible y nunca perdido.
- Sin librerías nuevas en principio (decidir con el usuario si hiciera falta una).
- Desplazamiento automático para mantener el elemento enfocado visible (filas y página).
- Recordar el último foco por fila/página al volver.

### V10.3 — Interfaz 10-foot ✅ validada (PC)
- Decisión del usuario: seguir el plan aunque su televisor no permita probarlo (navegador en modo cursor y sin
  alternativa); se valida en el PC con `?tv=1`. Más adelante se harán APK con React Native para móvil y TV, así
  que esta fase sirve también de referencia de diseño.
- Hecho: `hooks/useTouchUi.ts` (táctil = sin hover **y** fuera del modo TV): en TV, Hero y tarjetas usan la
  interfaz de escritorio aunque el televisor informe `hover: none` (tráiler del Hero, vista previa por foco y por
  el cursor del navegador). Vista previa por foco con demora de 700 ms en TV (solo si el foco sigue en la tarjeta).
  CSS de modo TV en `index.css` (fuera de capas): texto/espaciado ×1,125, contorno blanco de 3 px en
  `:focus-visible`, tarjeta enfocada ×1,08, margen superior del Navbar y detalles a pantalla completa
  (`data-details-overlay`/`data-details-dialog`). El foco inicial en Reproducir ya existía (V3.3).
- Ajustes pedidos por el usuario: tamaño normal (sin el texto ×1,125 ni la tarjeta ×1,08) y **sin vistas previas
  en TV, como en móvil**: OK = acción principal (detalles, o reproducir en "Continuar viendo"); en "Continuar
  viendo" ⓘ abre los detalles (se llega con arriba desde la tarjeta y abajo vuelve). Se quitó la demora de vista
  previa por foco. El Hero de TV sigue siendo el de escritorio (botones y tráiler).

Plan original:
- Escala de tipografía y espaciado para TV, márgenes de seguridad (~5 % por overscan), foco muy visible
  (escala + borde), sin depender de hover.
- Hero y tarjetas: la vista previa/tráiler se activa por **foco** tras una demora (reutilizar la ruta de teclado de
  MediaPreview), con sonido según preferencias.
- Detalles a pantalla completa con foco inicial en Reproducir.

### V10.4 — Reproductor con mando ✅ validada (PC)
- Hecho (solo modo TV), en `Watch.tsx` (`handleTvRemoteKey`): sin foco en un control visible, OK = reproducir/
  pausa, izquierda/derecha = ±10 s y al mantener saltos que crecen hasta 60 s (`getHoldSkipSeconds`, un salto
  cada 200 ms; prueba en `tvRemote.test.ts`), arriba/abajo = mostrar controles y enfocar "Saltar intro" /
  "Siguiente episodio" si están, o reproducir/pausa. Con foco en un control visible: flechas entre controles
  (navegación espacial compartida, ahora en `utils/spatialFocus.ts`; sin pasar a controles ocultos), OK lo
  activa; en la barra de progreso izquierda/derecha saltan (antes movían 0,1 s sin aplicar). Menú de pistas:
  las flechas no salen de él (`data-spatial-scope`). Atrás: cierra el menú → oculta controles → sale.
- Pendiente: rendimiento y códecs en navegadores de TV (sin televisor que envíe teclas para probarlo).

Plan original:
- OK = play/pausa, izquierda/derecha = saltos (mantener pulsado = saltos acelerados), arriba/abajo = mostrar
  controles/menús, Atrás = ocultar controles o salir.
- Menús de audio/subtítulos, saltar intro y siguiente episodio navegables con flechas.
- Rendimiento y códecs en navegadores de TV (perfil de dispositivo, transcodificación).

### V10.5 — Cierre de la fase TV ✅ validada → 1.2.0
- Hecho: sección "11. TV y mando" en la checklist, sin desenfoque de fondo en modo TV (rendimiento), versión
  1.2.0 + CHANGELOG (con limitaciones conocidas: modo cursor y códecs sin probar en TV real).

Plan original:
- Sección "TV" en la checklist de regresión; pruebas en el televisor real elegido.
- Rendimiento: animaciones mínimas, menos elementos en pantalla, imágenes más ligeras.
- Etiquetar como **1.2.0**.

---

## Fase 9 — Después de la 1.2.0 (orden decidido por el usuario)

### V11.1 — Pósters en las tarjetas (móvil) ✅ validada
- Decisión del usuario: solo en la **versión móvil** (interfaz táctil, `useTouchUi`). Escritorio conserva la imagen
  horizontal y MediaPreview V2; TV también (sin cambios).
- Hecho: `MediaItem.poster` (`Primary` 480 px; en episodios, el de la serie) en `mappers.ts`; `MediaCard` con
  póster 2:3 (`w-[30vw] sm:w-40 md:w-44`, ~3 por fila a la vista) y vuelta a la imagen horizontal si el póster
  falla; `MediaGrid` con 3 columnas en móvil (mínimo 140 px desde `sm`). Se aplica a filas, Películas, Series,
  Mi lista y búsqueda.
- Ajuste (pedido por el usuario): esqueletos de carga de Inicio con la forma real en móvil y PC
  (`skeletons/SkeletonMediaRow.tsx`: pósters en móvil, 16:9 en escritorio/TV, mismos anchos y márgenes; Hero de
  carga con las medidas del Hero y solo título en táctil). Usado por `HomeSkeleton` y `GenreRowSkeleton`.

### V11.2 — App instalable (PWA) ✅ validada (PC; en móvil falta https o localhost por USB)
- Hecho (sin dependencias nuevas): `public/manifest.webmanifest` (standalone, colores de la app), iconos propios
  en `public/icons/` (PNG 192/512 normales y "maskable", apple-touch-icon y SVG, también como favicon),
  `public/sw.js` (solo la cáscara de la app: navegación primero red con copia sin conexión, `/assets/*` primero
  caché con límite de 80, iconos/manifiesto; nunca otros orígenes, peticiones con Authorization ni no-GET),
  `src/pwa/pwa.ts` (registro solo en producción y en contexto seguro; guarda `beforeinstallprompt`) +
  `hooks/useInstallPrompt.ts` + panel "Instalar la app" en Configuración.
- Limitación: instalar requiere https o localhost; por `http://IP` en la red local la app funciona igual pero no
  se instala.

### Futuro — Servidor en la red local (pendiente, sin versión asignada)
- Pedido por el usuario: PC servidor siempre encendido con varios proyectos como servicios, nombres en lugar de
  IP y https (necesario para instalar la PWA en el móvil). Opciones y configuraciones guardadas en
  `docs/despliegue-red-local.md` (DNS local, `.home.arpa`, Caddy, certificados `tls internal` o dominio con
  DNS-01, ajustes de Jellyfin).

### V11.3 — Plan para React Native (APK móvil y TV) 🟡 plan escrito
- Plan completo en `docs/plan-react-native.md`: Expo + `react-native-tvos`, reproductor nativo (ExoPlayer),
  reutilización del código (lógica pura de `services/jellyfin` y `utils` tal cual; almacenamiento, cliente,
  reproducción y perfil de dispositivo adaptados; interfaz rehecha), monorepo con `packages/core`, puntos
  delicados (http sin cifrar en Android, CA propias, perfil de dispositivo, progreso con `AppState`, foco
  nativo) y Fase 10: V12.0 prueba de concepto (decide si se sigue) → V12.1 estructura → V12.2 sesión →
  V12.3 biblioteca → V12.4 reproductor → V12.5 TV → V12.6 diseño del móvil → V12.7 diseño de la TV (revisión
  del diseño añadida y dividida en dos a petición del usuario) → V12.8 distribución.
- ✅ Plan aprobado por el usuario (Android Studio con emuladores de móvil y TV ya instalado).

## Fase 10 — App nativa (detalle en `docs/plan-react-native.md`)

### V12.0 — Prueba de concepto ✅ validada → se sigue con React Native
- ✅ **Paso 1: monorepo.** La web se movió sin cambios de código a `apps/web`; la app
  irá en `apps/native`. Raíz con `package.json` de atajos y README general. Sin workspaces todavía: cada app
  con sus dependencias (React 19.2 en la web, React 19.3 en Expo SDK 58).
- ✅ **Paso 2 (validado):** entorno Android (JDK 17, `ANDROID_HOME`) y proyecto Expo SDK 58 +
  `react-native-tvos@0.88` en `apps/native`. Arranca en los emuladores de móvil y TV y el foco se mueve con el
  mando. Repositorio movido a `C:\dev\web-mov` (rutas largas). Instrucciones y problemas resueltos en
  `apps/native/README.md`.
- ✅ **Paso 3a (validado):** login con el token en `expo-secure-store`, Inicio con "Continuar
  viendo" y películas recientes (pósters 2:3 de 480 px, foco nativo con el mando), cerrar sesión y sesión
  caducada (401 → login). Dependencias nuevas: `@jellyfin/sdk`, `axios` (la del SDK) y `expo-secure-store`.
- ✅ **Paso 3b (validado):** reproductor con `expo-video` (ExoPlayer/Media3, controles nativos
  con menú de audio y subtítulos), perfil de dispositivo propio para ExoPlayer (MKV/HEVC/VP9 directos; AC3/DTS
  se convierten), token en cabecera, progreso a Jellyfin (inicio, cada 10 s, pausa y detención al salir/terminar)
  y Atrás. `react-native-video` solo se probará si `expo-video` falla en algún criterio (mando, pistas, HLS).
  Hallazgo: con audio convertido el menú nativo solo muestra una pista de audio ("unknown") y un subtítulo →
  menú propio de pistas en la V12.4. Pedido para la V12.4: girar a horizontal al reproducir en el móvil.
- ✅ **Paso 4 (validado):** APK autónoma para ARM instalada en el móvil (Android 16, 64 bits) y la TV (Android 14,
  **solo 32 bits**). Login por la IP del PC, filas, mando y reproducción funcionan. Hallazgos: todo se reprodujo
  con **conversión en el servidor** (perfil de dispositivo real en la V12.4) y en la TV **no se ve el foco en los
  controles nativos del reproductor** (controles propios en la V12.5). Resultado completo en
  `docs/plan-react-native.md`.

### V12.1 — Estructura y código compartido 🟡 en curso
- **Paso 1 (hecho, pendiente de validar): workspaces de npm.** Un solo `node_modules` y `package-lock.json` en la
  raíz; `overrides` de la raíz con React 19.3.0 (la web ya lo usaba) y `react-native` → `react-native-tvos`. Al
  regenerar el lockfile subieron versiones menores/parches de la web (SDK 1.0.2, Tailwind 4.3.5, hls.js 1.7.4,
  react-router 7.18.7, lucide-react 1.84). Web: tipos, 102 pruebas, lint y build en verde. App: compila y
  arranca en los emuladores con Metro desde la raíz (`npm run native:start`).
- ✅ **Paso 1 validado.**
- **Paso 2 (hecho, pendiente de validar): `packages/core`** (`@jellyfin-cinema/core`, TypeScript sin compilar, `tsconfig`
  sin `DOM`). Movidos con `git mv` y sus pruebas: `types/media`, `types/playback`, `jellyfin/errors`, `utils/time`
  y `utils/seriesFavorites`. La web importa desde el paquete (71 importaciones en 52 archivos, reescritas con un
  script que resuelve cada ruta). `errors` ya no depende de `DOMException` (reconoce `AbortError`/`TimeoutError`
  por el nombre; +1 prueba → 103). La app usa `classifyJellyfinError` y los ticks de `core`. Quedan en la web:
  `trailerSelector` (MediaPreview V2, depende de tipos de la web) y todo lo que usa el cliente o el navegador.
- ✅ **Paso 2 validado.**
- **Paso 3a (hecho, pendiente de validar): cliente configurable y servicios en `core`.** `core/jellyfin/client`
  (`configureJellyfinClient`); la web registra el suyo en `client.ts` (importado lo primero en `main.tsx`) y
  conserva su id de dispositivo, servidor activo, timeout e interceptores. Movidos con `git mv` (y sus pruebas):
  `auth`, `details`, `images`, `library`, `mappers`, `playTarget`, `search`, `segments`, `series`, `system` y
  `userData` (38 importaciones reescritas). `core/src/env.d.ts`: lista cerrada de globales (`URLSearchParams`,
  `AbortSignal`, `console`). Quedan en la web (dependen del navegador): `playback`, `preview`, `deviceProfile`,
  `discovery`, `serverStore`, `sessionStore`, `trickplay` (Blob) y `traileres` (MediaPreview V2). 103 pruebas.
- ✅ **Paso 3a validado.**
- **Paso 3b (hecho, pendiente de validar): la app usa `core`.** `initJellyfin` registra el cliente de la app
  (`configureJellyfinClient`) con un **servidor activo** (`setActiveServer`: el de la sesión guardada o el que se
  prueba en el login). `apps/native/src/jellyfin/library.ts` pasa a ser una capa fina: login y cierre de sesión
  (`core/auth`), filas de Inicio (`getContinueWatching` + `getRecentlyAdded`, que ahora incluye series) y qué
  reproducir (`resolvePlayTarget`: serie → episodio pendiente, como en la web). La tarjeta muestra un indicador
  mientras se resuelve. El reproductor sigue con su perfil propio (`playback.ts`, V12.4).
- ✅ **Paso 3b validado → V12.1 cerrada.**

### V12.2 — Servidor y sesión 🟡 en curso
- **Parte a (hecha, pendiente de validar): servidores y una sesión por servidor.**
  - `core/jellyfin/servers` (normalizar dirección y lista de recientes como funciones puras, +6 pruebas → 109) y
    `core/jellyfin/discovery` (`findServer`/`checkServers` con la instancia del SDK de cada app). La web los usa
    sin cambiar sus funciones (`serverStore`, `discovery`).
  - App: `session.ts` guarda servidores y sesiones por servidor en almacenamiento cifrado, con migración de la
    sesión única anterior. Pantallas: `ServerScreen` (recientes con estado y versión, olvidar, añadir dirección) y
    `LoginScreen` (servidor elegido + "Cambiar servidor"); Inicio con "Cambiar servidor". Componentes `Field` y
    `FocusButton` (foco visible con el mando).
  - Sin detección por UDP (necesitaría un módulo nativo): queda como opcional.
- ✅ **Parte a validada.**
- **Parte b (hecha, pendiente de validar): sesión caducada e indicador de conexión.**
  - `core/jellyfin/interceptors` (`installJellyfinErrorInterceptor`, +5 pruebas → 114): el interceptor de 401 y
    errores de red de la web pasa al núcleo; la web lo usa sin cambiar `setUnauthorizedHandler` ni
    `setNetworkErrorHandler`.
  - App: 401 del token actual → login del mismo servidor con "Tu sesión ha caducado" (se ignoran 401 tardíos de
    tokens anteriores); el token guardado se valida en segundo plano al arrancar (`validateSession`).
  - `useConnection` + `ConnectionBanner`: ping (`pingServer`) cada 60 s con conexión y 10 s sin ella, al volver a
    primer plano y tras un error de red; aviso con "Reintentar ahora" y "Cambiar servidor" (en login e Inicio, no
    en el reproductor). Inicio recarga solo al recuperar la conexión si había quedado en error.
- ✅ **Parte b validada → V12.2 cerrada.**

### V12.3 — Biblioteca (móvil) 🟡 en curso
Decisiones del usuario: **Expo Router** y **pestañas abajo** en el móvil (en la TV se adaptará en la V12.5).
- **Parte a (hecha, pendiente de validar): Expo Router.** Rutas en `apps/native/src/app/`: layout raíz con
  `Stack.Protected` (servidor → login → `(tabs)` + `watch/[id]`), pestañas Inicio, Películas, Series, Mi lista y
  Buscar (iconos Ionicons de `@expo/vector-icons`; las cuatro nuevas son provisionales). El estado de `App.tsx` pasa
  a `src/context/AppSession.tsx`. Inicio recarga al volver del reproductor (`useFocusEffect`).
  - Problema 1: los *peers* opcionales de expo-router (reanimated/worklets) metían un React Native normal en
    `apps/native/node_modules` → `.npmrc` con `legacy-peer-deps=true` (y `axios` declarado en `core`).
  - Problema 2: `react-native-safe-area-context` supera los 260 caracteres al compilar en C++ → plugin local
    `plugins/withLongPathCmake.js` que fija en `local.properties` el CMake ≥ 3.31 del SDK (su ninja admite rutas
    largas).
- ✅ **Parte a validada.**
- **Parte b (hecha, pendiente de validar): Películas, Series, Mi lista y búsqueda.**
  - Servicios de `core` sin cambios: `getLibraryPage`, `getGenres`, `getFavorites` y `searchLibrary`. Los textos de los
    filtros (`libraryLabels`) pasan de la web a `core` (mismos textos en las dos).
  - App: `LibraryScreen` (Películas/Series: orden, visto, género, contador y carga infinita de 48 en 48),
    `MyListScreen` (recarga al volver a la pestaña) y `SearchScreen` (300 ms de espera, mínimo 2 letras, cancela la
    búsqueda anterior; filas de películas, series y episodios).
  - Piezas comunes: `usePlayItem` (pulsar tarjeta → resolver y reproducir), `PosterRow`, `PosterGrid` (FlatList
    virtualizada: 3 columnas en el móvil, 6 en la TV), `ScreenStatus`, `Chip`, `useLibraryPages`,
    `useRefreshOnFocus`. Pulsar una tarjeta reproduce; en la parte c abrirá los detalles.
- ✅ **Parte b validada.**
- **Parte c (hecha, pendiente de validar): detalles y Hero.**
  - Ruta `details/[id]` (`DetailsScreen`): fondo, año · duración · clasificación · valoración, géneros, sinopsis,
    dirección y reparto; botón con `getPlayLabel` ("Reproducir", "Continuar", "Reproducir T1:E5") y "Mi lista"
    optimista (`setFavorite`); en series, temporadas (empieza en la del episodio pendiente) y episodios
    (`EpisodeRow`: miniatura, progreso, visto, el pendiente resaltado). Recarga al volver del reproductor.
  - Como en la web: "Continuar viendo" y los episodios de la búsqueda reproducen; el resto de tarjetas abre los
    detalles (`navigation.ts`: `openDetails`, `openPlayer`).
  - `HeroBanner` en Inicio: una película al azar con fondo (`getFeaturedLibraryItems`), Reproducir y Más
    información; se conserva al volver del reproductor. Sin carrusel ni tráiler (opcionales).
- ✅ **Parte c validada → V12.3 cerrada.**

### V12.4 — Reproductor 🟡 en curso
- **Parte a (hecha, pendiente de validar): perfil según el aparato.**
  - Módulo nativo local `apps/native/modules/device-codecs` (Kotlin, Expo Modules API): decodificadores del
    dispositivo (`MediaCodecList`), resolución máxima por códec, HEVC Main 10 y audio en *passthrough*
    (`AudioTrack.isDirectPlaybackSupported`). El generador `create-expo-module --local` se quedaba colgado en
    Windows: el módulo se completó a mano (solo generó `build.gradle`).
  - `core/jellyfin/exoPlayerProfile` (+11 pruebas → 123): capacidades → `DeviceProfile` (directo con los códecs
    del aparato; HEVC solo Main sin 10 bits; resolución máxima; conversión H.264 + AAC/AC3) y motivos de conversión
    (`TranscodeReasons`) en español.
  - Reproductor: si falla la reproducción directa, reintenta una vez con conversión total desde la misma posición
    (como la web V4.2b); "Reintentar" sigue desde donde iba; la etiqueta muestra el modo y el motivo.
- ✅ **Parte a validada** en aparatos reales: TV en reproducción directa; móvil con conversión solo por el audio.
- **Parte b (hecha, pendiente de validar): menú propio de pistas y preferencias por serie.**
  - `core/jellyfin/tracks` (`mapAudioTracks`, `mapSubtitleTracks`) y `core/jellyfin/trackPreferences` (idioma por
    serie: `pickAudioTrack`, `pickSubtitleTrack`, `rememberSeriesTrackPreference`, máx. 50 series), +6 pruebas → 129.
    La web los usa (su `utils/trackPreferences.ts` solo guarda en localStorage).
  - App: `TrackMenu` (todas las pistas del archivo, también con conversión). En reproducción directa se cambia en el
    reproductor sin recargar (pistas por posición en el archivo); con conversión o subtítulo externo se pide de nuevo
    la sesión con `AudioStreamIndex`/`SubtitleStreamIndex` y se sigue en la misma posición. Idioma recordado por serie
    (SecureStore) y aplicado al empezar cada episodio. Botones nativos de pistas desactivados (un solo menú).
- ✅ **Parte b validada** en aparatos reales (con dos correcciones: `EnableSubtitlesInManifest` en el perfil de
  conversión y búsqueda del subtítulo elegido entre los que llegan por HLS con `findPlayerTrackPosition`, +3 pruebas).
- **Parte c (hecha, pendiente de validar): giro, saltar intro y siguiente episodio.**
  - `core/utils/playbackTimeline` (`getActiveSkipSegment`, `getSkipTarget`, `getNextEpisodeTiming`, +6 pruebas →
    139 en total): la lógica de la web, ahora compartida (`Watch.tsx` la usa).
  - Móvil: horizontal al reproducir (`expo-screen-orientation`, hook `useLandscapeLock` con contador para el paso
    entre episodios) y orientación libre al salir. TV sin cambios.
  - "Saltar intro"/"Saltar resumen" con los segmentos de Jellyfin; tarjeta "Siguiente episodio" (últimos 20 s o
    al empezar los créditos, paso automático a los 30 s de créditos o al terminar), "Reproducir ahora" y
    "Ocultar". En la TV ambos reciben el foco al aparecer.
  - Posición leída cada segundo; el progreso se sigue informando cada 10 s.
  - Gestos táctiles → V12.5, con los controles propios (encima de los nativos taparían sus toques).
- ✅ **Parte c validada** (giro, saltar intro y siguiente episodio en aparatos reales). Ajustes pedidos por el usuario
  (hechos, pendientes de validar):
  - Móvil: toda la app en vertical (`usePortraitApp` en el layout raíz) y el reproductor siempre en horizontal; sin
    botón de pantalla completa (`fullscreenOptions.enable: false`, giraba a vertical). La TV no se toca (app.json
    sigue en "default": declarar vertical en el manifiesto afectaría a la TV).
  - `PlayerHeader` en móvil y TV, como la web: flecha + nombre para salir, modo de reproducción y botón de pistas.
    Aparece con cualquier toque o tecla del mando (`useTVEventHandler`) y se oculta a los 5 s (`VideoView` no avisa
    de cuándo muestra sus controles).
  - TV: al elegir una pista se oculta la cabecera y el foco vuelve al vídeo (se quedaba en el botón de pistas). El
    foco invisible en los controles de Media3 se resuelve con los controles propios de la V12.5.

### V12.5 — TV ✅
- ✅ **Parte a validada: controles propios del reproductor** (móvil y TV), en lugar de los de
  Media3 (`nativeControls={false}`).
  - `PlayerControls` (cabecera con salir y pistas; -10 s, reproducir/pausa, +10 s) y `SeekBar` (móvil: tocar o
    arrastrar; TV: enfocable, izquierda/derecha saltan). Foco siempre visible (borde azul/blanco). Se ocultan a
    los 5 s reproduciendo; en pausa se quedan.
  - Mando (`useTVEventHandler`): react-native-tvos solo avisa al **soltar** la tecla (`eventKeyAction` 1) y, al
    mantener, una vez `longLeft`/`longRight` al empezar y otra al soltar. Ocultos: Aceptar = pausa, izquierda/
    derecha = ±10 s, arriba/abajo = mostrar. Mantener = saltos acelerados (10→60 s, `core/utils/holdSkip`, antes
    en la web). Teclas multimedia siempre. Atrás oculta los controles antes de salir.
  - Con los controles ocultos, una capa invisible enfocable conserva el foco: sin nada enfocado Android no entrega
    las teclas a la app. En la barra, `nextFocusLeft/Right` apuntan a ella misma (Android mueve el foco al pulsar
    y el salto se hace al soltar).
  - Móvil: un toque muestra/oculta; doble toque a un lado salta ±10 s (con indicador). Gestos táctiles movidos
    desde la V12.4.
- ✅ **Parte b validada: navegación en la TV.**
  - Menú lateral (`TvSideMenu`, `tabBar` + `tabBarPosition: 'left'` de las pestañas de Expo Router) en lugar de
    las pestañas inferiores; se entra con izquierda y Aceptar cambia de sección. El móvil no cambia.
  - Memoria del foco por fila (`FocusRow` = `TVFocusGuideView autoFocus`, que en Android guarda el último hijo
    enfocado): filas de Inicio/búsqueda, chips de las bibliotecas y temporadas.
  - Atrás en Inicio: "¿Salir de la app?" (`ExitDialog`, como la web V10.1); Atrás otra vez o "Salir" cierra.
    Desde otra sección, Atrás vuelve a Inicio.
- ✅ **Parte c validada: banner e interfaz 10-foot.**
  - Banner del lanzador de Android TV (`assets/tv-banner.png`, 320×180, estilo del icono de la web: fondo
    oscuro y triángulo rojo) con la opción `androidTVBanner` de `@react-native-tvos/config-tv` (necesita prebuild).
  - `theme/tv.ts`: textos de 14 o menos +2 en la TV (`tvFont`) y margen derecho de seguridad por overscan
    (`TV_SAFE_RIGHT`, pestañas y detalles); el menú lateral tiene más margen a la izquierda.
  - El resto del diseño (tamaños de tarjetas, jerarquía, icono propio de la app) se revisa en la V12.6/V12.7.

### V12.6 — Diseño del móvil ✅ validada
- Revisión del diseño añadida a petición del usuario y dividida en dos fases (móvil y TV) para centrarse en cada
  aparato. Detalle en `docs/plan-react-native.md`.
- El usuario aceptó todas las propuestas y añadió: hero en Películas y Series; tráiler en los hero (también en
  detalles) como la web; hero solo con logo/título, sin botones ni sinopsis, y tocarlo abre los detalles; logo del
  título en lugar del texto, como la web. Dependencias nuevas: `expo-linear-gradient` (degradados) y
  `react-native-webview` (tráileres de YouTube, como el iframe de la web).
- Partes:
  - ✅ **a validada.** Correcciones e icono:
    - Bordes de foco solo en la TV (`SHOW_FOCUS`): en el móvil salían al abrir la pantalla por el foco inicial
      del mando. Al pulsar sigue habiendo respuesta visual.
    - Detalles: franja negra bajo la barra de estado que aparece al desplazarse (el texto pasaba por debajo).
    - Chips de filtros y temporadas hasta el borde de la pantalla (se cortaban en el margen).
    - Títulos de los pósters en 2 líneas con altura fija.
    - Icono propio (estilo del `icon.svg` de la web: fondo `#111318` y triángulo rojo), también adaptativo y
      monocromo. Se instaló `expo-linear-gradient` (~58.0.4) para las partes siguientes.
  - ✅ **b validada.** Hero nuevo en el móvil (`HeroCarousel`), como la web en táctil:
    - Logo del título (o su nombre si no tiene) sobre el fondo, sin botones ni sinopsis; tocar abre los detalles.
    - Carrusel de hasta 8 destacados que pasa solo cada 8 s y se desliza con el dedo, con puntos de posición.
    - La imagen sube por detrás de la barra de estado, con degradados arriba (barra de estado) y abajo (fundido
      con el negro).
    - Inicio: 4 películas + 4 series al azar mezcladas (como `useFeaturedItems` de la web); cabecera encima del
      hero con el nombre de la app y botón de perfil (`ProfileMenu`, panel inferior con "Cambiar servidor" y
      "Cerrar sesión").
    - Películas y Series: hero con destacados de la biblioteca (`getFeaturedLibraryItems`), independientes de los
      filtros. Tras validar, a petición del usuario: sin el título "Películas"/"Series" arriba.
    - `hasTVPreferredFocus` solo en la TV en `FocusButton`/`PosterCard`: en el móvil enfocar el primer póster
      desplazaba la lista.
    - TV sin cambios de diseño (su hero se revisa en la V12.7); su destacado ahora también puede ser una serie.
  - ✅ Ajustes pedidos al validar la b (validados):
    - Sin el título de la sección en Películas y Series (en el móvil).
    - El carrusel vuelve al primero tras el último sin retroceder: copia del primero al final y salto sin
      animación al llegar a ella (también deslizando con el dedo).
    - Detalles (móvil): cabecera más alta con el logo del título (o su nombre) y degradados, como el hero; el
      título de texto de debajo se quita.
  - ✅ **c validada.** Tráileres de YouTube en los hero y en detalles (móvil), como la web:
    - `getMediaTrailers` y `sortTrailers` pasan de la web a `core` (`jellyfin/trailers.ts`,
      `utils/trailerSelector.ts`); la web los reexporta sin cambios de comportamiento. El análisis de la URL de
      YouTube ya no usa `URL` (funciona igual en React Native) y tiene pruebas.
    - `YouTubeTrailer`: `react-native-webview` (14.0.1) con la IFrame API de YouTube, sin controles; avisa de
      reproduciendo/terminado/error/cargando. Origen `https://com.jellyfincinema.app` (YouTube exige que el
      reproductor se identifique) y sin navegar fuera de su página.
    - `TrailerBackdrop`: mismas fases que la web (espera 1,5 s, busca, elige el mejor en español, fundido de
      entrada y salida, si falla prueba el siguiente). El vídeo cubre el hero recortando 60 dp arriba y abajo,
      donde YouTube pinta el título y "Más vídeos"; mientras carga se ve la imagen en vez de su rueda.
    - Carrusel: solo el destacado visible; silenciado al empezar con botón de sonido (la elección se conserva);
      no avanza mientras se prepara o se ve el tráiler y al terminar pasa al siguiente.
    - Detalles: con sonido (se abrió con un toque, como la web) y botón para silenciar.
    - Se detiene al deslizar, al bajar más de un tercio de pantalla (`useHeroVisibility`), al cambiar de pantalla
      (`useIsFocused`) o al salir de la app (`useAppActive`).
    - La TV no lo tiene aún (V12.7).
  - **d ✅ validada.** Inicio con más contenido y esqueletos (móvil):
    - "Continuar viendo" en tarjetas horizontales 16:9 (`LandscapeCard`): escena del episodio o miniatura de la
      película (si falta, el fondo), icono de reproducir, barra de progreso y "Quedan X min". Sigue reproduciendo
      directamente.
    - Filas nuevas como Inicio de la web: Películas y Series (`getMovies`/`getSeries` de `core`) y hasta 8 por
      género (`getGenreRows`: `selectGenres`, 20 títulos, mínimo 4). Los géneros llegan después sin bloquear
      Inicio; si fallan, no aparecen.
    - `selectGenres` pasa de la web a `core` (`utils/genreSelection.ts`, con sus pruebas); la web lo reexporta.
    - Esqueletos (`Skeleton.tsx`) que laten con la forma del contenido: Inicio (hero y filas), filas de géneros
      pendientes y cuadrícula de Películas, Series y Mi lista.
    - Orden: Continuar viendo, Añadidas recientemente, Películas, Series, géneros (la web pone "Agregadas" antes
      que "Continuar"; en la app se mantiene "Continuar" primero).
    - La TV no cambia (V12.7).
  - **e ✅ validada.** Películas/Series: filtros compactos en un panel inferior.
    - Móvil: una fila con tres botones (orden con icono, "Estado", "Género") que abren un panel inferior con las
      opciones y una marca en la elegida. El botón se resalta en blanco si el filtro no es el de por defecto;
      aparece "Limpiar" para quitar estado y género. Textos cortos en el botón ("Recientes", "A-Z"…).
    - `BottomSheet.tsx` (panel inferior reutilizable, sube desde abajo, 75 % de alto como máximo) y
      `FilterSelect.tsx`. El menú de perfil (V12.6b) pasa a usar el mismo panel.
    - La TV mantiene las filas de chips (V12.7).
  - **f ✅ validada.** Detalles (móvil; la TV no cambia):
    - Sinopsis plegada a 3 líneas con "Más"/"Menos" (`ExpandableText.tsx`); el botón solo aparece si no cabe.
    - Episodio que toca ver con etiqueta "Continuar" (empezado) o "Siguiente" e icono de reproducir en la
      miniatura; los empezados muestran "Quedan X min" en rojo. Sinopsis del episodio a 2 líneas.
    - Miniaturas de episodios alineadas con el margen del texto; "Reproducir" ocupa el ancho junto a "Mi lista".
    - (La cabecera con degradado y logo ya se hizo en los ajustes de la b.)
  - **Pantalla de arranque negra** ✅ validada: `expo-splash-screen`
    (dependencia nueva aprobada) con fondo `#000000` y el triángulo del icono (`android-icon-foreground.png`).
  - **g ✅ validada.** Buscar y Mi lista (móvil; la TV no cambia):
    - Buscar: caja redondeada con lupa y "x" para borrar (`SearchBar.tsx`), sin título. Sin escribir, fichas de
      colores "Explorar por género" (`getGenres`); al tocar una, sus títulos en cuadrícula (`getMediaByGenre`,
      60) con "<" o "Atrás" para volver. Esqueletos mientras busca y estado "Sin resultados" con icono.
    - Mi lista: contador de títulos y estado vacío con icono, texto y botón "Explorar películas".
  - **h ✅ validada.** Trickplay en el reproductor del móvil:
    - Lógica en `core/jellyfin/trickplay.ts` (con pruebas): `getTrickplayPosition` (antes en la web, que ahora lo
      reexporta), `pickTrickplayInfo` (fuente y 320 px, como la web) y `getTrickplayTileUrl` (sin token).
    - `getPlayback` añade `trickplay` (de `item.Trickplay`). Al arrastrar la barra, `TrickplayPreview` muestra la
      casilla del tile sobre el dedo con el tiempo; la imagen se pide con el token en la cabecera.
    - Sin miniaturas en el servidor, la barra funciona como antes. La TV, en la V12.7.
  - **Ajustes del reproductor** (a petición del usuario) ✅ validados: la flecha de salir es solo
    el icono (antes el título y la información también salían); nuevo botón "i" que abre/cierra un panel con el
    modo de reproducción y el motivo de la conversión (antes una línea bajo el título). Móvil y TV.
  - **Pósters sin título** (a petición del usuario) ✅ validado: en Inicio, Películas, Series y
    Mi lista ya no se muestra el título y el año bajo cada póster (solo el póster); en Inicio se mantienen en
    "Continuar viendo". Búsqueda los conserva. Los esqueletos de carga siguen la misma forma.
  - **i ✅ validada — Servidor e Inicio de sesión.** `BrandHeader` (logo: triángulo rojo del icono).
    - Servidor: "Volver" (y botón atrás) si ya había un servidor abierto (`cancelChangeServer`); tarjeta con icono,
      dirección, punto de estado y versión en su línea; "Olvidar" es una papelera con confirmación
      (`forgetServer`: si es el servidor abierto, se sale de él); encabezados como la web.
    - Login: "Iniciar sesión / Accede a tu biblioteca"; tarjeta "Servidor · Cambiar"; aviso de sesión caducada en
      caja ámbar; ojo para ver la contraseña; "Siguiente" pasa a la contraseña e "Ir" envía (`Field` acepta `ref`).
    - Las dos con `KeyboardAvoidingView` (con edge-to-edge Android no encoge la ventana y el teclado tapaba el botón).

### V12.7 — Diseño de la TV 🟡 en curso
- Revisión en el emulador de TV (Inicio, Películas, Series, detalles). Problemas: detalles sin contenido visible
  (el fondo ocupa la primera pantalla); sexta columna de la cuadrícula cortada (el ancho no resta el menú lateral);
  pósters muy grandes (unos 5 por fila); cabecera de Inicio con "Cambiar servidor"/"Cerrar sesión"; hero fijo
  sin logo ni tráiler; tres filas de filtros en Películas/Series; sin miniaturas al saltar con el mando.
- El usuario aceptó todas las propuestas y añadió: menú superior transparente como la web (solo texto; Buscar solo
  con icono) que cambia de pantalla al moverse por él; zona superior reservada en Inicio/Películas/Series con el
  tráiler o la imagen del título enfocado; detalles a pantalla completa (tráiler o imagen) con la información a la
  izquierda; teclado propio en la pantalla de búsqueda.
- Partes (cada una con pruebas y validación del usuario; el móvil no cambia):
  - **a — Tamaños y tarjetas** ✅ validada.
    - `useContentWidth` (`theme/tv.ts`): ancho de la pantalla menos el menú lateral y el margen derecho; filas y
      cuadrícula lo usan (antes la sexta columna salía cortada).
    - Filas: 7 pósters y medio por pantalla; cuadrícula de 7 columnas completas.
    - "Continuar viendo" en tarjetas horizontales 16:9 también en la TV (3 y media por pantalla); `LandscapeCard`
      con foco (borde blanco y escala, como los pósters) y foco inicial.
  - **b — Menú superior** ✅ validada. Sustituye al menú lateral: transparente, sin bordes ni iconos (solo "Inicio",
    "Películas", "Series", "Mi lista"), Buscar solo con la lupa y Perfil a la derecha (nombre, "Cambiar
    servidor", "Cerrar sesión"; la cabecera de Inicio pierde sus dos botones). Al mover el foco por el menú se
    cambia de pantalla sin pulsar Aceptar (como Netflix o Prime Video); el menú se oculta al bajar al contenido y
    vuelve al subir. Atrás sigue igual ("¿Salir de la app?" en Inicio).
    - `components/TvTopMenu.tsx` (barra de pestañas de la TV, arriba y encima del
      contenido, con degradado) y `context/TvMenu.tsx` (si el foco está en el menú y si la pantalla está arriba).
      Se borra `TvSideMenu.tsx`; el perfil usa `ProfileSheet` (compartido con el móvil, en `ProfileMenu.tsx`).
    - Las pantallas dejan arriba el alto del menú (`TV_TOP_MENU_HEIGHT`) y márgenes de seguridad a los dos lados
      (`TV_SAFE_X`); Inicio pierde su cabecera en la TV.
    - El foco inicial de una pantalla (`hasTVPreferredFocus`) no se aplica si se monta mientras se recorre el
      menú (`useAllowPreferredFocus`), para no quitarle el foco.
    - Fallo corregido: los botones del menú usan `route.name` como clave; `route.key` cambia la primera vez que
      se abre una sección, el botón se volvía a crear y Android mandaba el foco a "Inicio".
  - **b2 — Ajustes del menú y esqueletos** ✅ validada (pedidos al validar la b; se hicieron antes de la c, porque
    tocaban lo recién hecho).
    - Menú centrado; sin línea bajo el foco: fondo gris oscuro redondeado en el elemento enfocado.
    - Perfil: solo la inicial. Al pulsarla aparece un menú pequeño bajo ella, como el de Netflix
      (`ProfilePopover` en `ProfileMenu.tsx`): nombre, "Cambiar servidor" y "Cerrar sesión"; Atrás lo cierra.
    - Efecto al cambiar de sección: fundido entre pantallas (`animation: 'fade'` de las pestañas, solo en la TV).
    - Esqueletos de carga en la TV como en el móvil: Inicio (hero y filas), Películas/Series/Mi lista
      (cuadrícula) y resultados de Buscar.
  - **c — Vista previa superior** (Inicio, Películas, Series). El contenido no llega arriba: la mitad superior
    muestra la imagen de fondo del título enfocado con su logo (o título), datos y sinopsis corta, con
    degradados; las filas/cuadrícula se desplazan debajo. Sustituye al hero de la TV. Películas/Series: filtros
    en tres botones compactos ("Recientes ▾", "Estado ▾", "Género ▾") con una lista lateral para elegir.
    - ✅ Validada. `components/TvPreview.tsx`: mitad superior con el fondo del título enfocado
      a la derecha (fundido a negro por la izquierda y por abajo, sin corte), logo (o título; en episodios, la
      serie y el nombre del episodio), datos (año, duración, valoración, géneros) y sinopsis de 3 líneas. Cambia
      250 ms después de mover el foco (al pasar rápido no parpadea) y con un fundido corto; si un fondo falla se
      prueba el siguiente (los episodios a veces no tienen fondo propio).
    - Inicio: vista previa y filas debajo; sin hero en la TV (se borra `HeroBanner.tsx`). Se añaden las filas de
      Películas, Series y géneros, como en el móvil. La fila enfocada sube arriba del área de filas.
    - Películas/Series: vista previa, filtros compactos (los del móvil, `FilterSelect`) con lista lateral a la
      derecha en la TV, número de títulos en la misma fila y cuadrícula; la fila enfocada sube arriba. Las filas
      de la cuadrícula ya no se despegan fuera de pantalla en la TV (`removeClippedSubviews`): el primer "arriba"
      solo desplazaba.
    - `formatRuntime` pasa a `theme/format.ts` (detalles y vista previa).
    - **c2 — Ajustes al validar la c** ✅ validada:
      - Vuelve el hero en la TV (Inicio, Películas y Series), como carrusel de destacados casi a pantalla
        completa (deja ver el principio de las tarjetas o los filtros), parecido a HBO Max: Reproducir y Más
        información; izquierda/derecha en los botones cambian de destacado (destinos invisibles a los lados);
        pasa solo cada 8 s; puntos de posición. Al bajar a las tarjetas o a los filtros se encoge (animado)
        hasta la vista previa del título enfocado; al subir desde la primera fila vuelve el hero, con el foco
        en Reproducir (también al entrar desde el menú). `TvHero` en `components/TvPreview.tsx`.
      - Los botones del hero siguen montados e invisibles en la vista previa, para que "arriba" vuelva al
        hero. Lección: con opacidad 0 Fabric aplana su contenedor al volver a 1 y el botón enfocado se
        recreaba, perdiendo el foco (lo recogía una tarjeta): `collapsable={false}`.
      - Filtros en la TV: el foco rellena el botón de blanco con texto negro (antes, un borde que la fila
        recortaba arriba y abajo al agrandarlo); un filtro activo, solo borde blanco.
    - **c3 — Ajustes al validar la c2** ✅ validada:
      - Hero más alto (deja ver menos de las tarjetas): `TV_HERO_PEEK` 80 en Inicio y 110 en Películas/Series.
      - Botones del hero uno encima del otro y del mismo ancho (Reproducir arriba, Más información abajo). Los
        lados invisibles van del centro de un botón al del otro: así izquierda/derecha llegan desde los dos,
        pero "arriba" desde Reproducir sigue yendo al menú.
      - Bajar del menú al hero ya no cambia de destacado: el foco caía en un lado invisible. Ahora los lados
        solo son enfocables con el foco en un botón del hero.
      - Fondo de la vista previa con su proporción y anclado arriba: se tapa la parte de abajo en lugar de
        cortarse la de arriba.
      - Películas/Series: no se veía la última fila. La cuadrícula medía toda la pantalla bajo la vista previa
        y la parte de abajo quedaba fuera; ahora va en un contenedor con el alto que queda (`height: '100%'`;
        con `flex: 1` en la FlatList medía 1 dp).
      - Rendimiento de la cuadrícula: celdas memorizadas (`GridCell`) con callbacks estables, para no volver a
        dibujar todas las tarjetas cada vez que cambia la vista previa; `windowSize` 7 en la TV.
    - **c4 — Ajustes al validar la c3** ✅ validada:
      - Botones del hero más estrechos (170) y menos redondos (radio 8); "Más información" → "Más detalles".
      - Hero: la imagen ocupa todo el ancho y el degradado es más suave (izquierda y abajo), como si la
        imagen abarcara toda la pantalla. La vista previa al bajar sigue igual.
      - Filas (Inicio, Buscar): como en las plataformas, la tarjeta enfocada se queda a la izquierda y se
        desplaza la fila (hasta su final). `PosterRow`.
      - Películas lenta al bajar: el título de la vista previa sale del estado de la pantalla (`TvPreviewStore`
        con `useSyncExternalStore`): al mover el foco solo se vuelve a dibujar la vista previa, no la pantalla
        con su cabecera y cuadrícula. Además, en la TV los pósters se decodifican al tamaño de la tarjeta
        (`resizeMethod="resize"`), la cuadrícula monta menos filas fuera de la vista (`windowSize` 5, de dos
        en dos filas) y el hero no avanza solo en las secciones que no se ven.
      - Si en la TV sigue lenta: `getItemLayout` en la cuadrícula (filas de alto fijo) o pósters más
        pequeños en la TV.
  - **d — Tráiler en la vista previa.** Tras unos segundos con el foco quieto en un título, su tráiler de YouTube
    (silenciado) sustituye a la imagen; se detiene al mover el foco, al cambiar de pantalla o al salir de la app.
    - ✅ Validada (con d2 y d3). `TvPreview` monta `TrailerBackdrop` (el del móvil) sobre el fondo, con
      `key` del título: unos 2 s después de dejar el foco quieto busca el tráiler y lo muestra con un fundido,
      siempre silenciado; al mover el foco se desmonta. Se detiene al cambiar de sección o de pantalla
      (`useIsFocused`) o al salir de la app (`useAppActive`); no se reanuda hasta cambiar de título.
    - También en el hero: el destacado reproduce su tráiler; mientras se prepara o se ve no pasa al siguiente,
      y al terminar avanza (como el hero del móvil).
    - En la TV el WebView de YouTube es enfocable y le quitaría el foco al mando: va dentro de un
      `TVFocusGuideView focusable={false}` (bloquea el foco de lo que contiene).
    - Con el tráiler en marcha, un degradado oscuro arriba: el menú se lee sobre vídeos claros y tapa las
      bandas negras de los vídeos más panorámicos.
    - **d2 — Rendimiento (al validar la d: vídeo lento, app lenta y un cierre en la TV).** La TV tiene 1,9 GB
      de RAM; el registro mostró un fallo nativo del hilo de dibujo y un cierre por falta de memoria. YouTube
      elige la calidad por el tamaño del reproductor en píxeles, y a pantalla completa pedía 1080p.
      - En la TV el reproductor se dibuja con 720 px de alto (720p; mínimo 210 dp, YouTube no reproduce por
        debajo de 200) y se amplía hasta cubrir la caja, recortando un 18 % arriba y abajo.
      - Al ampliarse también crecen el nombre del canal y el icono de reproducir que YouTube pinta al
        empezar: el vídeo se muestra 2,5 s después de arrancar, cuando ya no están.
      - Vista previa: espera de 3 s más antes de buscar el tráiler (no se crea un reproductor por cada tarjeta
        al recorrer las filas). El hero mantiene la espera corta.
      - Si el proceso del WebView muere (`onRenderProcessGone`), se quita el tráiler y queda la imagen.
      - Si sigue pesando: bajar a 480p (`TV_PLAYER_PX`) o dejar el tráiler solo en el hero.
    - **d3 — Tráileres locales de Jellyfin (web, móvil y TV)** ✅ validada (mucho más fluido). Ya no se cierra, pero el tráiler de YouTube sigue
      lento en la TV; el usuario descarga los tráileres en las carpetas de los títulos (Jellyfin los reconoce).
      Ahora se prueban primero los locales y, si no hay o fallan, los de YouTube.
      - `core`: `TrailerInfo` distingue `local` (id del elemento de Jellyfin del tráiler) y `youtube`;
        `getMediaTrailers` pide a la vez el elemento (tráileres remotos) y `getLocalTrailers` (si esta falla,
        quedan los remotos); `sortTrailers` pone los locales delante y dentro de cada grupo ordena por idioma.
      - App (móvil y TV): `LocalTrailer` con `expo-video` (reproductor nativo, sin WebView): la fuente sale de
        `getPlayback` (directa si el aparato puede, si no convertida), con el token en la cabecera; `TextureView`
        para que funcione el fundido. Sin el truco de tamaño ni la espera de YouTube. En la TV, dentro del mismo
        contenedor no enfocable.
      - Web: `TrailerPlayer` elige entre `LocalTrailerPreview` (`<video>`, solo reproducción directa con la
        fuente de las vistas previas, `getPreviewSource`) y `YouTubePreview`; lo usan `TrailerBackdrop` (hero y
        detalles) y `MediaPreview`. Si el navegador no deja empezar con sonido, empieza silenciado.
      - No se informa de la reproducción al servidor: el tráiler no cambia progreso ni queda como visto. Si el
        servidor convierte el tráiler (emulador), la conversión la cierra Jellyfin al dejar de pedirse (la SDK
        no tiene la llamada para detenerla).
    - **d4 — Ajuste final de tráileres** ✅ validada.
      - Web: el perfil del navegador acepta audio Opus dentro de MP4 si el navegador puede (yt-dlp baja así los
        tráileres AV1); antes esos tráileres locales no se reproducían en la web.
      - TV: solo tráileres locales; sin tráiler local queda la imagen (YouTube ya no se usa en la TV). Se quitó
        el código del reproductor pequeño ampliado y la espera de YouTube. Móvil y web sin cambios.
  - **e — Detalles a pantalla completa.** Tráiler (si lo hay; sigue reproduciéndose, con botón de silencio) o
    imagen a toda la pantalla; a la izquierda logo/título, datos, géneros, botones y sinopsis, visibles sin
    bajar. Foco inicial en "Reproducir"; al bajar, temporadas y episodios, y después el reparto.
    - ⏳ Pendiente de validar. `components/TvDetails.tsx` (la TV; el móvil sigue con su pantalla): imagen o
      tráiler local a toda la pantalla (fijo detrás), con sonido y botón redondo para silenciarlo (solo mientras
      se ve; si tenía el foco al terminar, vuelve a Reproducir). A la izquierda logo (o título), datos, géneros,
      Reproducir/Continuar y Mi lista (estilo de los botones del hero), sinopsis de 4 líneas y dirección.
    - Al bajar: "Episodios" (series) con temporadas como pestañas (OK elige; foco blanco, elegida con borde) y
      episodios en tarjetas 16:9 (la fila empieza en el que toca ver, con "Siguiente"/"Continuar"); después
      "Reparto" (foto redonda o inicial, nombre y personaje; solo informativo). La sección enfocada sube arriba
      y el fondo se oscurece; asoma el título de la sección siguiente.
    - ✅ Validada.
  - e2. ✅ Validada. Transiciones: los detalles se abren y cierran con fundido; mientras cargan, negro
    sin flecha (el círculo, solo si tardan más de 1,5 s) y aparecen en fundido con el fondo y el logo listos.
    Al volver a Inicio no se ve el desplazamiento: con otra pantalla encima, Inicio ignora los cambios de foco
    (Android lo pasaba al hero, que subía la lista) y al volver recupera la fila sin animación.
  - **f — Búsqueda con teclado propio.** Teclado en la pantalla (letras, ñ, números, espacio, borrar) que se
    maneja con el mando sin abrir el del sistema; los resultados aparecen igual que ahora. Géneros para explorar
    como en el móvil. Revisión ligera de Mi lista (estado vacío), Servidor e Inicio de sesión (foco y tamaños).
    - Búsqueda y géneros (la revisión de Mi lista, Servidor e Inicio de sesión va después).
      `components/TvKeyboard.tsx`: teclado a la izquierda (elegido por el usuario, como Netflix) con lo escrito
      arriba, letras con ñ y números en filas de seis, Espacio, Borrar y Borrar todo; foco blanco y recuerda la
      última tecla. A la derecha, los resultados en filas (Películas, Series, Episodios) o, sin escribir nada,
      fichas de género de color (elegidas por el usuario); OK abre el género en una cuadrícula de pósters y
      Atrás vuelve a las fichas, con el foco en la que se abrió.
    - ✅ Validada la primera versión; ajustes pedidos (f2):
  - f2. ✅ Validada (con f3). Solo películas y series (sin episodios), juntas en una cuadrícula de 4 columnas
    de pósters grandes y juntos (separación 8), sin título ni año. Lo escrito va arriba de los resultados, sin
    caja ni fondo (solo el texto o "Busca películas o series"). Teclado más pequeño (teclas de 30) en cuadrícula exacta de 6 columnas (sin ñ; f3)
    con Espacio, Borrar y Borrar todo (iconos, dos teclas cada uno) en la fila de arriba. Cada género se abre en la misma cuadrícula.
  - f4. ✅ Validada. Revisión de Mi lista, Servidor e Inicio de sesión en la TV:
    - Mi lista vacía: en la TV no había nada enfocable (el mando no respondía). Ahora, como en el móvil, icono,
      texto y botón "Explorar películas".
    - Inicio de sesión: abría sin foco (`hasTVPreferredFocus` no funciona en los campos de texto) y el primer
      "abajo" iba a "Cambiar". Usuario va dentro de un `TVFocusGuideView autoFocus` y se le pide el foco al
      abrir (`requestTVFocus`): el guía se lo pasa al campo con el foco nativo, sin abrir el teclado.
    - Servidor e Inicio de sesión: cabecera más compacta en la TV (logo 44, título 24) y menos separación en
      Servidor, para que con un servidor quepa todo (también "Volver"); con más, se desplaza con el foco.
  - f5. ✅ Validada. Servidores en la red y perfiles guardados (como la app de Jellyfin para TV):
    - Módulo nativo local `modules/server-discovery`: "Who is JellyfinServer?" por difusión UDP al puerto 7359;
      si el servidor anuncia una dirección local (127.0.0.1, p. ej. desde el emulador) se usa la IP que respondió.
      Servidor muestra "En tu red" (buscando…, "Buscar de nuevo"); no repite los que ya están en "Tus servidores"
      (misma dirección o nombre). Al pulsar uno se comprueba con el SDK y se entra.
    - Perfiles (`jellyfin-profiles`, cifrado como las sesiones): cada inicio de sesión guarda servidor, usuario y
      token. Inicio de sesión muestra "¿Quién está viendo?" con los perfiles del servidor (foto de Jellyfin o
      inicial) y "Otro usuario"; al pulsar uno se valida su token y se entra. Si caducó, se pide solo la
      contraseña. Mantener pulsado quita el perfil (e invalida su token). Atrás en el formulario vuelve a los
      perfiles. Las sesiones guardadas de antes pasan a perfiles al arrancar.
    - Cerrar sesión ya no invalida el token: vuelve a los perfiles para entrar sin contraseña.
  - f6. ✅ Validada. Menú de perfil de la TV: era un `Modal` (otra ventana que tarda en recibir el
    foco) y una flecha pulsada justo al abrirlo movía el foco por la pantalla de detrás, que se quedaba
    iluminada (p. ej. la tecla Espacio de Buscar). Ahora se dibuja en la misma ventana con el foco atrapado
    (`TVFocusGuideView trapFocus*`), Atrás lo cierra y el foco vuelve al avatar.
  - g. ✅ Validada. Miniaturas al saltar con el mando (trickplay): izquierda/derecha (y mantener,
    retroceder/avanzar) ya no saltan en cada pulsación: mueven un destino que la barra muestra con la miniatura
    y el tiempo encima (240 de ancho, mismas imágenes que el móvil, V12.6h). El salto se hace 0,7 s después de
    la última pulsación (`SCRUB_COMMIT_MS`): menos cargas del vídeo al saltar varias veces.
  - h. ✅ Validada. Rediseño de los controles del reproductor en la TV: sin -10/+10 s;
    abajo, en una fila, reproducir/pausa (solo el icono, más pequeño; con el foco, círculo blanco), tiempo, barra
    (64 de margen a los lados) y tiempo restante; sin borde azul en el foco; arriba, "Volver a empezar" y sin la
    franja oscura. h2: la barra de la TV ya no tiene punto (ni al adelantar o atrasar).
    h3: Atrás en otra sección vuelve a Inicio y el foco pasa a "Inicio" en el menú superior (antes quedaba
    marcada la sección anterior); tras volver del reproductor o de los detalles, Atrás se ignora 0,6 s (una
    pulsación de más sacaba a Inicio). El hero ya no cambia de destacado al abrir "Más detalles" o
    Reproducir (Android pasaba el foco un momento a un lado invisible) y al volver el foco regresa al botón
    pulsado. Atrás del reproductor vuelve a la sección de origen (comprobado desde Películas y Series).
  - i. ✅ Validada. Diseño en la TV:
    - Pósters y tarjetas de "Continuar viendo" sin borde ni redondeo; resaltan por elevación (sombra en reposo; con
      el foco, se agrandan, suben 4 y llevan sombra y halo claro, `TV_CARD_SHADOW*`). La celda enfocada se dibuja por
      encima de las vecinas con `elevation` (`RaisedCell`): `zIndex` hacía que Android reordenara las vistas y la
      tarjeta perdiera el foco. Separación entre tarjetas 10 (antes 14; búsqueda, 6).
    - Detalles: si lo que toca ver tiene avance, barra de progreso con "Quedan …" y botón "Desde el inicio"
      (`openPlayer(id, { fromStart: true })` → `/watch/[id]?start=0`).
    - Esqueleto al entrar: el hero con su forma (logo, datos, sinopsis, botones, puntos) y brillo que recorre los
      bloques (TV); tarjetas sin redondeo y tantas como caben.
    - Menú superior: letra 15 (antes 17); con el foco, fondo blanco y texto negro.
  - j. ✅ Validada. Hero: la imagen o el tráiler ocupan toda la pantalla, como en detalles (también
    detrás de las tarjetas que asoman), con degradados de gris más claro (`HERO_SHADE`). Vista previa: el fondo baja
    por detrás de la primera fila (sin recortar la vista previa) y se funde con el negro al final de la imagen, en
    lugar del degradado en el borde de la vista previa.
  - k. ✅ Validada. Salvapantallas (TV): tras 7 min (antes 3) sin pulsar el mando (`IDLE_MS`, `ScreensaverProvider`
    en el layout raíz) aparece a pantalla completa con fondos de películas y series al azar (`getScreensaverItems`,
    20 + 20), acercamiento lento y fundido cada 12 s, logo o título con tipo, año y duración, y la hora. Es un `Modal`:
    cualquier tecla lo cierra al soltarla sin actuar sobre la pantalla de debajo, que conserva el foco. Nunca en el
    reproductor ni sin sesión. Mientras se ve, `useAppActive` es `false`: se detienen los tráileres y el hero no
    cambia de destacado.

### V12.8 — Distribución ✅ validada (app 1.0.0)
- **a. Firma y versión (validada).** App **1.0.0** (`version` y `android.versionCode` 100 en
  `app.json`). `assembleRelease` se firma con la clave propia (`plugins/withReleaseSigning.js`, `CN=Jellyfin
  Cinema`); la clave y sus contraseñas, fuera del repositorio (`%USERPROFILE%\.jellyfin-cinema` y
  `%USERPROFILE%\.gradle\gradle.properties`); sin ellas la compilación se detiene. Por el cambio de firma se
  desinstaló una vez la app (con permiso del usuario) en el emulador, el móvil y las dos TV (192.168.100.11 y
  la nueva 192.168.100.18) y se instaló la 1.0.0: hay que volver a iniciar sesión. Instrucciones en
  `apps/native/README.md` ("Versión y firma").
- **b. Checklist de regresión:** `docs/checklist-app.md`. 1.0.0 probada por el usuario en sus aparatos reales
  (TV y móvil) tras volver a iniciar sesión: todo funciona.

## Riesgos conocidos

- **iOS Safari**: pantalla completa, autoplay, HLS nativo vs hls.js y subtítulos propios se comportan distinto;
  necesita pruebas en un iPhone real.
- **Hover en táctil**: los navegadores móviles emulan `mouseenter` en el primer toque; si no se separa la rama
  táctil, la vista previa puede abrirse y bloquear el toque.
- **Navegadores de TV**: motores antiguos (algunas versiones de Tizen/webOS) pueden no soportar sintaxis o APIs
  modernas (`useEffectEvent` es de React, sin problema; revisar CSS `cq*`, `:focus-visible`, `aspect-ratio`).
- **Mixed content / CORS**: igual que en escritorio; en TV no hay herramientas de desarrollo cómodas.
