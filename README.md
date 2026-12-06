# Jellyfin Cinema

Clientes propios para ver la biblioteca de películas y series de un servidor **Jellyfin** en la red de casa, con
una interfaz en español al estilo de las plataformas de streaming.

| Cliente | Para qué | Versión |
| --- | --- | --- |
| [**App nativa**](./apps/native) (`apps/native`) | **Android TV** (con el mando) y **móvil Android**: una sola APK | **1.0.0** |
| [**Web**](./apps/web) (`apps/web`) | Navegador de escritorio, móvil y TV (`?tv=1`) | **1.2.0** |

Las dos comparten la lógica de Jellyfin en [`packages/core`](./packages/core). Jellyfin se instala y administra
por separado: este proyecto solo contiene los clientes.

## Funciones principales

### En las dos

- **Servidor y sesión:** elegir servidor, iniciar sesión y recordarla; aviso de sesión caducada y de pérdida de
  conexión, con reintento.
- **Biblioteca:**
  - Inicio con destacados, "Continuar viendo", añadidas recientemente, películas, series y filas por género;
  - Películas y Series con filtros (género, orden, visto/no visto);
  - **Mi lista** (los favoritos de Jellyfin) y búsqueda.
- **Detalles** con datos y, en las series, temporadas y episodios (abren en el pendiente).
- **Reproductor:**
  - reproducción directa, o con conversión en el servidor si el aparato no admite el formato;
  - continúa donde se dejó y guarda el progreso en Jellyfin;
  - pistas de audio y subtítulos, con el idioma recordado por serie;
  - saltar intro y resumen, y siguiente episodio;
  - miniaturas al moverse por la barra (Trickplay).

### App nativa (Android TV y móvil)

- **TV con el mando**, sin modo cursor:
  - menú superior que cambia de sección al moverse por él;
  - hero a pantalla completa con tráiler y vista previa del título enfocado;
  - detalles a pantalla completa con tráiler, reparto, barra de progreso y "Desde el inicio";
  - teclado propio en la búsqueda;
  - adelantar y atrasar con miniaturas;
  - Atrás vuelve a Inicio y, desde Inicio, pide confirmación para salir;
  - salvapantallas con imágenes de la biblioteca tras 7 minutos sin usar el mando.
- **Servidores en la red local:** la app los encuentra sola, como la app oficial de Jellyfin.
- **Perfiles guardados** ("¿Quién está viendo?"): entrar sin volver a escribir la contraseña, de cualquier
  servidor.
- **Perfil de reproducción según el aparato:** se informa a Jellyfin de los códecs reales de la TV o el móvil para
  reproducir en directo todo lo posible.
- **Móvil:** pestañas inferiores, carrusel de destacados con tráiler, gestos en el reproductor (doble toque ±10 s,
  arrastrar la barra) y giro a horizontal al reproducir.

### Web

- Escritorio: vista previa con tráiler al pasar el ratón, navegación completa con teclado y atajos en el
  reproductor.
- Versión móvil táctil y modo TV con el mando (para navegadores de TV que envían las flechas a la página).

## Requisitos

- Un **servidor Jellyfin** en la red local y una cuenta con permiso de reproducción.
- **Node.js 22.12 o superior** y npm (una sola instalación para todo el repositorio).
- Solo para compilar la app (Windows):
  - **JDK 17** (`JAVA_HOME`);
  - **Android Studio** con el SDK (`ANDROID_HOME`), NDK y **CMake 3.31 o superior**;
  - el repositorio en una **ruta corta y fuera de OneDrive** (por ejemplo, `C:\dev\web-mov`): la compilación en
    C++ falla con rutas de más de 260 caracteres.
- Para instalar en los aparatos: **ADB**, con la depuración activada en el móvil (USB) o en la TV (por red).

## Puesta en marcha

Todo se instala desde la **raíz** (workspaces de npm: un solo `node_modules` y `package-lock.json`):

```bash
npm ci
```

### Web

```bash
npm run dev        # servidor de desarrollo de Vite
npm run build      # compilación en apps/web/dist
```

Abrir la dirección que indique Vite, elegir el servidor (por ejemplo, `192.168.1.10:8096`) e iniciar sesión.
Opcional: `apps/web/.env` con `VITE_JELLYFIN_URL`, que solo se ofrece como sugerencia (ver
[`.env.example`](./apps/web/.env.example)).

### App nativa: APK para la TV y el móvil

```powershell
cd apps\native
npx expo prebuild --platform android   # genera android/ desde app.json (la primera vez y al cambiar app.json o plugins)
cd android
.\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a"
adb connect <IP-de-la-TV>:5555         # TV: depuración por red activada
adb -s <aparato> install -r app\build\outputs\apk\release\app-release.apk
```

- Incluir siempre `armeabi-v7a`: hay televisores de solo 32 bits. Para el emulador de TV, añadir `x86`.
- La APK de distribución se firma con la **clave propia de la app**, que no está en el repositorio. Sin ella,
  `assembleRelease` se detiene con un aviso. Para probar sin la clave, usar `assembleDebug`.
- En los aparatos, el servidor es la IP del equipo con Jellyfin (`http://IP:8096`); en el emulador,
  `http://10.0.2.2:8096`.
- Versión, firma, desarrollo con Metro y problemas ya resueltos: [`apps/native/README.md`](./apps/native/README.md).

## Comandos de la raíz

| Comando | Qué hace |
| --- | --- |
| `npm ci` | Instala las dependencias de todo el repositorio |
| `npm run dev` / `build` / `preview` | Web: desarrollo, compilación y vista de la compilación |
| `npm test` | Pruebas automáticas (Vitest) de `core` y la web |
| `npm run lint` | ESLint de la web |
| `npm run typecheck` | TypeScript de `core`, la web y la app |
| `npm run native:start` | Metro (puerto 8082) para desarrollar la app con una APK de depuración |

Para añadir dependencias, en la web: `npm install <paquete> -w apps/web`. En la app:
`cd apps/native && npx expo install <paquete>`, que elige la versión compatible con Expo.

## Estructura

```text
apps/
  web/        Web: React 19, Vite, Tailwind CSS, React Router, hls.js
  native/     App: Expo SDK 58, react-native-tvos 0.88 (React Native para TV), Expo Router, expo-video (ExoPlayer)
    modules/  Módulos nativos propios (Kotlin): códecs del aparato y búsqueda de servidores en la red
    plugins/  Plugins de Expo: CMake con rutas largas y firma de la APK
packages/
  core/       Lógica compartida sin interfaz: cliente y servicios de Jellyfin, tipos y utilidades (con pruebas)
docs/         Plan de la app, hoja de ruta y listas de comprobación
```

**React y React Native:** el `overrides` del `package.json` de la raíz fija React en la versión de Expo y sustituye
`react-native` por `react-native-tvos`. Expo no admite dos versiones de ninguno de los dos en el mismo
`node_modules`.

## Seguridad y privacidad

- Todo funciona dentro de la red local; no se expone nada a Internet. La app admite `http://` para hablar con
  Jellyfin en casa.
- El token de Jellyfin se guarda en el almacenamiento seguro del aparato (app) o en el navegador (web). En la app,
  el vídeo lo recibe en una cabecera, nunca en la URL.
- No se versionan los `.env`, la carpeta `android/` generada ni la clave de firma. Guardar una copia de seguridad de
  la clave y de su contraseña fuera del equipo: sin ellas no se pueden instalar actualizaciones encima.

## Documentación

- [App nativa: compilación, firma y problemas resueltos](./apps/native/README.md)
- [Web: funciones, rutas, atajos y estructura](./apps/web/README.md) y su [CHANGELOG](./apps/web/CHANGELOG.md)
- [`packages/core`: módulos compartidos y cómo configurar el cliente](./packages/core/README.md)
- [Hoja de ruta (web responsive y app)](./docs/roadmap-responsive.md) y [plan de la app nativa](./docs/plan-react-native.md)
- Listas de comprobación antes de publicar: [app](./docs/checklist-app.md) y [web](./docs/regression-checklist.md)
- [Despliegue en la red local con https](./docs/despliegue-red-local.md) (ideas para una versión futura, sin
  implementar)
