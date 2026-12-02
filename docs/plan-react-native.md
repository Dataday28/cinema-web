# Plan: app nativa con React Native (móvil y TV)

Plan de la V11.3. **Nada de esto está implementado.** Igual que en la web, se hará por versiones pequeñas, cada
una validada antes de pasar a la siguiente.

> Las versiones de librerías, nombres de paquetes y comandos se deben **verificar con la documentación oficial**
> al empezar: el ecosistema React Native/Expo cambia rápido. Lo marcado con "(verificar)" depende de eso.

---

## 1. Objetivo y alcance

- **APK para Android** en el móvil (Chrome/Brave dejan de ser necesarios) y en **Android TV**, que son los
  dispositivos de prueba del usuario.
- Misma experiencia que la web 1.2.0:
  - servidor y sesión;
  - Inicio, Películas, Series, Mi lista y búsqueda;
  - detalles;
  - reproductor con progreso, siguiente episodio, saltar intro y pistas de audio/subtítulos.
- **Fuera de alcance al principio**:
  - iOS/Apple TV (se puede añadir después con el mismo código);
  - Play Store, porque las APK se instalarán a mano;
  - tráileres de YouTube (fase opcional).
- **La web sigue existiendo**: la app nativa no la sustituye.

### Qué resuelve frente a la web

| Problema en la web | En la app nativa |
| --- | --- |
| Navegador de la TV en modo cursor: las flechas no llegan a la página | El mando llega directo a la app: foco nativo de Android TV |
| Instalar la PWA exige https | La APK se instala sin https |
| Códecs limitados a los del navegador (más conversión en el servidor) | Reproductor nativo (ExoPlayer/Media3): más formatos en reproducción directa |
| Detección de servidores imposible (UDP bloqueado en el navegador) | Posible detección por UDP en la red local (opcional) |

## 2. Tecnología propuesta

| Pieza | Propuesta | Alternativas / notas |
| --- | --- | --- |
| Base | **React Native + Expo** (con *development builds*, no Expo Go) | Expo facilita compilar APK y configurar Android sin tocar código nativo |
| Soporte TV | **`react-native-tvos`** (versión de React Native con soporte de TV, de la comunidad) + plugin de Expo **`@react-native-tvos/config-tv`** (verificar) | Un mismo proyecto compila para móvil y para TV (variable de entorno al compilar, verificar). El plugin añade lo necesario para el lanzador de Android TV (`LEANBACK_LAUNCHER`, banner) |
| Navegación | **Expo Router** o **React Navigation** | Decidir en la prueba de concepto; los dos funcionan con TV |
| Reproductor | **`react-native-video`** (v6+) o **`expo-video`** | Ambos usan ExoPlayer/Media3 en Android; comparar en la prueba: HLS, pistas de audio/subtítulos, saltar, eventos para el progreso y comportamiento con el mando |
| Jellyfin | **`@jellyfin/sdk`** (el mismo de la web) | Usa axios, que funciona en React Native; confirmarlo en la prueba (verificar) |
| Estilos | **NativeWind** (Tailwind para React Native) o `StyleSheet` | NativeWind permite reutilizar lo aprendido con Tailwind; valorar su soporte en TV (verificar) |
| Almacenamiento | **`expo-secure-store`** para tokens; **AsyncStorage** o similar para preferencias | Regla del proyecto: tokens nunca en almacenamiento sin cifrar |
| Pruebas | **Vitest** para la lógica compartida (ya existe) + **Jest**/plantilla de Expo para la app | Sin añadir librerías sin acordarlo |

### Por qué React Native y no Flutter o Kotlin

`AGENTS.md` pide evaluarlos.

| Criterio | React Native/Expo | Flutter | Kotlin (nativo) |
| --- | --- | --- | --- |
| Reutiliza el código actual (TypeScript, lógica de Jellyfin, `@jellyfin/sdk`) | ✅ Gran parte | ❌ Reescribir en Dart | ❌ Reescribir en Kotlin |
| Android TV | ✅ Con `react-native-tvos` | ⚠️ Posible, foco con más trabajo manual | ✅ El mejor soporte (Leanback/Compose for TV) |
| Reproductor | ✅ ExoPlayer vía librerías | ✅ ExoPlayer vía plugins | ✅ ExoPlayer directo |
| Curva de aprendizaje para este proyecto | Baja (React) | Media/alta | Alta |

Si la prueba de concepto (V12.0) falla en algo crítico, como la reproducción en la TV o el foco, se
reconsidera Kotlin solo para TV. **Decisión final tras la V12.0.**

## 3. Qué se puede reutilizar de la web

Revisado en el código el 30/11/2026.

| Grupo | Archivos | Reutilización |
| --- | --- | --- |
| **Lógica pura** (sin navegador) | `services/jellyfin/`: `auth`, `details`, `errors`, `images`, `library`, `mappers`, `playTarget`, `search`, `segments`, `series`, `system`, `traileres`, `trickplay`, `userData`, `preview`; `utils/`: `genreSelection`, `seriesFavorites`, `time`, `trailerSelector`, `tvRemote` (parte); `types/` | ✅ Tal cual, con sus pruebas |
| **Depende del navegador** | `client.ts` (axios global, `deviceId`), `serverStore.ts` / `sessionStore.ts` / `trackPreferences.ts` (localStorage), `playback.ts` (`fetch` keepalive, subtítulos como blob), `discovery.ts`, `deviceProfile.ts` + `browserCapabilities.ts` (perfil del navegador) | ⚠️ Adaptar: el almacenamiento pasa a ser una interfaz con dos implementaciones (web y nativa); el perfil de dispositivo se rehace para ExoPlayer |
| **Hooks de datos** | `useHome`, `useLibraryItems`, `useSeries`, `useMediaDetailsData`, `useSearchResults`, `usePlayTarget`, `useFavorites`… | ⚠️ Probablemente reutilizables (React sin DOM); revisar uno a uno |
| **Solo web** | Todos los componentes y páginas (HTML + Tailwind), `Watch.tsx` (2.500 líneas con hls.js y DOM), `mediaNavegation`, `spatialFocus`, `detailsHistory`, `previewCoordinator`, PWA | ❌ Rehacer con componentes nativos; la navegación con mando la da el sistema de foco de Android TV |

### Cómo compartir el código

Se decide en la V12.1.

- **A) Monorepo con workspaces de npm:** `packages/core` (lógica compartida), `apps/web` (la web actual) y
  `apps/native` (la app). Un cambio en la lógica sirve para las dos. Exige mover la web de carpeta: hacerlo con
  cuidado y con la checklist de regresión.
- **B) Repositorio aparte copiando `core`:** más simple al principio, pero la lógica se duplica y se desincroniza.

**Recomendación:** A, después de que la prueba de concepto confirme que se sigue con React Native.

## 4. Puntos delicados conocidos

1. **http en la red local:**
   - Android bloquea por defecto las conexiones `http://` sin cifrar desde las apps.
   - Para usar `http://IP:8096` hay que permitirlo en la configuración de compilación (*cleartext traffic*,
     con `expo-build-properties`, verificar).
   - Es aceptable solo porque la app se usa dentro de la red privada. Lo ideal es usar https cuando exista el
     servidor de `docs/despliegue-red-local.md`.
2. **Certificados propios (`tls internal` de Caddy):**
   - Desde Android 7, las apps **no confían en las CA instaladas por el usuario** salvo que lo declaren
     (*network security config*).
   - Con la opción A del despliegue habría que añadir esa configuración. Con la opción B (dominio + Let's
     Encrypt) no hace falta nada.
3. **Perfil de dispositivo:**
   - El perfil actual describe lo que soporta el navegador.
   - Con ExoPlayer hay que declarar lo que soporta el dispositivo (contenedores, códecs de vídeo/audio, HDR,
     subtítulos) para que Jellyfin reproduzca en directo sin convertir.
   - Probarlo con los archivos reales del servidor; cada televisor soporta cosas distintas.
4. **Subtítulos:** formatos de texto (SRT/VTT) frente a imagen (PGS/VobSub). Ver qué renderiza el reproductor y
   cuándo pedir que Jellyfin los incruste.
5. **Progreso:**
   - En la web hay `pagehide` y `keepalive`; en la app, el ciclo de vida es otro (pasar a segundo plano o cerrar
     la app con `AppState`).
   - Reportar Stopped de forma fiable es crítico (regla de `AGENTS.md`).
6. **Foco en TV:**
   - Usar el foco nativo (`hasTVPreferredFocus`, `TVFocusGuideView`, `nextFocus*`, verificar API) en lugar de
     reimplementar la navegación espacial.
   - Recordar el foco por fila, como en V10.2.
7. **Botón Atrás:** `BackHandler` de React Native: cerrar lo abierto, volver y confirmar salida, igual que V10.1.
8. **Rendimiento en TV:** listas largas con `FlatList` (virtualizadas), imágenes de tamaño ajustado (ya hecho en
   la web: 960 px y pósters de 480 px) y pocas animaciones.
9. **Seguridad:**
   - Tokens en almacenamiento seguro.
   - Nunca registrar tokens ni cabeceras.
   - El `.env` y las claves de firma de la APK (*keystore*) **fuera del repositorio**.

## 5. Entorno de desarrollo (Windows)

- Node (el de la web), **JDK 17** (verificar versión exigida), **Android Studio** con SDK y emuladores: un móvil
  y un **Android TV**.
- Móvil y TV reales por **ADB**:
  - móvil por USB o wifi;
  - TV: Opciones de desarrollador → Depuración por red, y `adb connect IP-de-la-TV`.
- Instalar APK en la TV: `adb install`, o copiarla con una app de archivos o de envío a la TV.

## 6. Versiones propuestas (Fase 10)

### V12.0 — Prueba de concepto (decide si se sigue)

Proyecto Expo nuevo en `apps/native` (la web ya está en `apps/web`, sin compartir dependencias todavía), con
**Expo SDK 58** (React Native 0.88.1, React 19.3) y `"react-native": "npm:react-native-tvos@0.88-stable"`
(versiones comprobadas en npm el 30/11/2026; la guía de TV de Expo exige que coincida con el SDK), que en
**móvil y TV**:
1. conecte a un servidor por dirección e inicie sesión (token en almacenamiento seguro);
2. muestre una fila de "Continuar viendo" y una de películas con imágenes;
3. con el mando en la TV, mueva el foco entre tarjetas y abra una;
4. reproduzca una película y un episodio (directo y con conversión), cambie audio/subtítulos y reporte
   inicio/progreso/fin a Jellyfin;
5. maneje Atrás.

**Criterios para seguir:**
- la reproducción es fluida en la TV real;
- el foco con el mando es fiable;
- `@jellyfin/sdk` funciona;
- la APK se compila e instala.

Comparar aquí `react-native-video` y `expo-video`, y Expo Router y React Navigation.

#### Resultado de la V12.0 (validada por el usuario)

Probada en emuladores (móvil y Android TV) y en los aparatos reales: móvil Android 16 (ARM 64 bits) y TV 4K
Android 14 (**solo ARM 32 bits**).

| Criterio | Resultado |
| --- | --- |
| Reproducción en la TV real | ✅ Funciona (con conversión en el servidor) |
| Foco con el mando | ✅ Fiable en pantallas propias; ⚠️ no se ve en los controles nativos del reproductor |
| `@jellyfin/sdk` en React Native | ✅ Login, biblioteca, PlaybackInfo e informes de progreso sin cambios |
| APK compilada e instalada | ✅ Una sola APK para móvil y TV (`isTV: true`) |

**Decisión: seguir con React Native.** Elegidos `expo-video` (no hizo falta probar `react-native-video`) y,
de momento, navegación con estado propio; Expo Router o React Navigation se decide en la V12.3.

Hallazgos para las siguientes versiones:
- **V12.4:** todo se reprodujo como "Conversión en el servidor". Hace falta un perfil de dispositivo según lo
  que el aparato declara que decodifica (códecs, HDR, audio por passthrough) y mostrar el motivo de cada
  conversión (`TranscodeReasons`). También el menú propio de pistas y el giro a horizontal en el móvil (abajo).
- **V12.5:** controles propios del reproductor en la TV con el foco bien visible; los de Media3 no lo marcan.
- **Entorno:** repo en `C:\dev\web-mov` (rutas largas), `overrides` de `react-native`, Metro en el 8082. Detalle
  en `apps/native/README.md`.

### V12.1 — Estructura y código compartido

- Monorepo (opción A) con `packages/core`.
- Interfaz de almacenamiento: web con localStorage, nativa con secure store/AsyncStorage.
- Cliente de Jellyfin configurable.
- La web sigue igual: tipos, pruebas, build y checklist en verde.

### V12.2 — Servidor y sesión

- Pantalla de servidor (recientes, añadir dirección; detección por UDP opcional) y login.
- Sesión caducada (401) e indicador de conexión, con la misma lógica que en la web.

### V12.3 — Biblioteca (móvil)

- Inicio (Hero simple, filas con pósters), Películas/Series con filtros y carga infinita, Mi lista, búsqueda y
  detalles con temporadas y episodios.

### V12.4 — Reproductor

- Reproducción directa/conversión con perfil de dispositivo para ExoPlayer.
- **Menú propio de audio y subtítulos** (hallazgo de la V12.0): el menú nativo de ExoPlayer solo ve las pistas
  del flujo que recibe. Con audio convertido o conversión completa, Jellyfin envía una sola pista de audio sin
  nombre ("unknown") y un solo subtítulo. Como en la web: listar las pistas desde los `MediaStreams` de
  PlaybackInfo y, al cambiar, pedir de nuevo la sesión con `AudioStreamIndex`/`SubtitleStreamIndex` y seguir en
  la misma posición. En reproducción directa se puede cambiar en el propio reproductor.
- Preferencias de pistas por serie (como `trackPreferences` de la web).
- Progreso fiable (`AppState`), siguiente episodio, saltar intro/resumen y errores con reintento.
- ~~Gestos táctiles en el móvil~~ → pasan a la V12.5: con los controles nativos de Media3, una capa encima para
  detectar el doble toque taparía esos controles. Se hacen junto con los controles propios.
- **Giro automático en el móvil** (pedido por el usuario): al empezar a reproducir, pantalla en horizontal; al
  salir, volver a la orientación libre (con `expo-screen-orientation`, verificar API). En la TV no aplica.

### V12.5 — TV

- Foco nativo en toda la app con memoria por fila (`TVFocusGuideView autoFocus`) y menú lateral en lugar de las
  pestañas inferiores.
- Interfaz 10-foot: tamaños, márgenes de seguridad y foco muy visible.
- Atrás con confirmación de salida.
- Reproductor con mando: OK, saltos acelerados, controles con arriba/abajo y teclas multimedia. **Controles
  propios con foco visible** (hallazgo de la V12.0: en los controles nativos de Media3 no se ve qué está
  seleccionado). Los mismos controles propios en el móvil, con **gestos táctiles** (doble toque para saltar
  ±10 s; movido desde la V12.4).
- Banner del lanzador de Android TV.

### V12.6 y V12.7 — Revisión del diseño: móvil (V12.6) y TV (V12.7)

Pedida por el usuario: con la app ya completa, revisar el diseño antes de distribuirla. Dividida en dos fases,
primero el móvil y después la TV, para centrarse en cada aparato. En cada una:
- Analizar cada pantalla (Inicio, bibliotecas, Mi lista, búsqueda, detalles, reproductor, servidor y login):
  jerarquía, tamaños, espaciado, colores, estados vacíos y de carga, coherencia con la web y, en la TV, el foco.
- Proponer mejoras concretas, con capturas, para que el usuario **elija** cuáles hacer.
- Implementar solo las elegidas, por partes y con validación del usuario en cada una.
- **Trickplay** (pedido por el usuario): miniaturas al mover la barra de progreso, como la web
  (`TrickplayPreview`, imágenes de trickplay de Jellyfin), en los controles propios de la V12.5. En el móvil al
  arrastrar (V12.6) y en la TV al saltar con el mando (V12.7).
- V12.6 incluye además el **icono propio de la app** (ahora el genérico de Expo; sirve también para la TV).
- V12.7 (TV), elegido por el usuario: menú superior transparente que cambia de pantalla al enfocarlo, vista
  previa superior (imagen o tráiler del título enfocado) en Inicio/Películas/Series, detalles a pantalla
  completa, teclado propio en la búsqueda y trickplay con el mando. Partes en `docs/roadmap-responsive.md`.

### V12.8 — Distribución y cierre (1.0 de la app)

- Firma de la APK con *keystore* propio, guardado fuera del repositorio con copia de seguridad.
- Compilación local, o con EAS Build si se decide (verificar coste/límites).
- Número de versión e instalación en móvil y TV.
- Checklist de regresión de la app.
- Opcional, para más adelante: tráileres (WebView), PWA y app enlazadas, iOS.

## 7. Riesgos

- **`react-native-tvos` depende de la comunidad:** suele ir algo por detrás de React Native. Fijar versiones
  compatibles entre Expo, React Native para TV y el reproductor.
- **Códecs y HDR del televisor concreto:** solo se sabe probando en el aparato real.
- **Mantener dos interfaces** (web y nativa) duplica el trabajo de UI. Por eso la lógica va en `core`.
- **Tiempo de compilación y entorno Android en Windows:** la primera instalación lleva su tiempo.
