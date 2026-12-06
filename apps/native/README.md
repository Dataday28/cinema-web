# Jellyfin Cinema — app nativa (Android móvil y Android TV)

**Versión 1.0.0** (V12.8). Resumen del proyecto en el [README de la raíz](../../README.md); plan completo en [`docs/plan-react-native.md`](../../docs/plan-react-native.md).

- **Expo SDK 58** + **`react-native-tvos` 0.88** (React Native 0.88.1, React 19.3).
- **Una sola APK** para móvil y TV: el plugin `@react-native-tvos/config-tv` (`isTV: true` en `app.json`) añade
  el lanzador de Android TV sin quitar el del móvil.
- `usesCleartextTraffic: true` (en `expo-build-properties`) para poder usar Jellyfin por `http://` en la red
  local.
- La carpeta `android/` **no se versiona**: se genera desde `app.json` con `npx expo prebuild`.

## Requisitos (Windows)

- Node 22.11 o posterior, **JDK 17** (`JAVA_HOME`) y Android Studio con el SDK (`ANDROID_HOME`), NDK y CMake.
- El repositorio en una **ruta corta y fuera de OneDrive** (`C:\dev\web-mov`): la compilación en C++ falla con
  rutas de más de 260 caracteres (`ninja: manifest 'build.ninja' still dirty`).

## Arrancar en los emuladores

```powershell
cd C:\dev\web-mov
npm ci                                           # dependencias de todo el monorepo, siempre desde la raíz
cd apps\native
npx expo prebuild --clean --platform android     # la primera vez, al cambiar app.json/plugins o tras reinstalar

# Compilar e instalar (x86 = emulador de TV, x86_64 = emulador de móvil; los dispositivos reales usan ARM)
cd android; .\gradlew.bat assembleDebug "-PreactNativeArchitectures=x86,x86_64"; cd ..
adb -s <emulador> install -r android\app\build\outputs\apk\debug\app-debug.apk

# Servidor de JavaScript (Metro) en el 8082: en este PC el 8081 lo reserva Windows
npx expo start --port 8082
adb -s <emulador> reverse tcp:8081 tcp:8082      # la app busca Metro en el 8081 del dispositivo
```

El emulador de **móvil** busca Metro en `10.0.2.2:8081` (el PC), donde no hay nada. Hay que cambiarlo una vez
a `localhost:8081`, que sí pasa por `adb reverse`: menú de desarrollo (Ctrl+M) → *Change bundle location*.

## Dispositivos reales (APK autónoma, sin Metro)

```powershell
cd android; .\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a"; cd ..
adb connect <IP-de-la-TV>:5555                    # TV: depuración por red activada
adb -s <dispositivo> install -r androidppuild\outputspkeleasepp-release.apk
```

- La **TV del usuario es solo de 32 bits** (`armeabi-v7a`): incluir siempre esa arquitectura.
- Servidor desde los aparatos: la IP del PC en la red local (`http://IP:8096`), no `10.0.2.2`.
- En el móvil (OnePlus/Oppo) la primera instalación por USB puede fallar sin mensaje hasta confirmarla en
  pantalla; basta con repetir `adb install`.

## Versión y firma (V12.8)

- **Versión:** `version` (la que se ve, `1.0.0`) y `android.versionCode` (entero, `100`) de `app.json`. Para cada
  APK que se reparta: subir los dos (p. ej. `1.0.1` y `101`) y volver a hacer `npx expo prebuild --platform android`.
  Android no instala encima una APK con `versionCode` menor.
- **Firma propia:** `assembleRelease` firma con la clave de la app (`plugins/withReleaseSigning.js`); `assembleDebug`
  sigue con la de pruebas. La clave **no está en el repositorio**:
  - el almacén, en `%USERPROFILE%\.jellyfin-cinema\jellyfin-cinema-release.jks` (alias `jellyfin-cinema`);
  - sus datos, en `%USERPROFILE%\.gradle\gradle.properties`: `JELLYFIN_CINEMA_STORE_FILE`,
    `JELLYFIN_CINEMA_STORE_PASSWORD`, `JELLYFIN_CINEMA_KEY_ALIAS` y `JELLYFIN_CINEMA_KEY_PASSWORD`.
  - Sin esas propiedades, `assembleRelease` se detiene con un aviso.
- **Copia de seguridad** del `.jks` y de su contraseña fuera del PC. Si se pierden, las actualizaciones no se pueden
  instalar encima: habría que desinstalar la app en cada aparato y crear una clave nueva.
- Una APK firmada con otra clave (p. ej. la de pruebas) no se instala encima de la firmada
  (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`): hay que desinstalar antes, y se pierden servidores y perfiles guardados.
- Comprobar la firma: `apksigner verify --print-certs android\app\build\outputs\apk\release\app-release.apk`
  (en `build-tools` del SDK) → `CN=Jellyfin Cinema`.
- Antes de repartir una versión: [`docs/checklist-app.md`](../../docs/checklist-app.md).

## Estructura (Expo Router, V12.3)

- `src/app/`: solo rutas. `_layout.tsx` (raíz: `Stack.Protected` servidor → login → app), `server.tsx`,
  `login.tsx`, `(tabs)/` (Inicio, Películas, Series, Mi lista, Buscar) y `watch/[id].tsx` (reproductor).
- `src/context/AppSession.tsx`: servidor activo, sesión, sesión caducada y conexión.
- `src/screens/`, `src/components/`, `src/hooks/`, `src/jellyfin/`: pantallas, componentes, hooks y la capa sobre
  `@jellyfin-cinema/core`.
- `plugins/withLongPathCmake.js` y `plugins/withReleaseSigning.js`: plugins locales de Expo (ver abajo y "Versión y
  firma").
- `modules/device-codecs/`: módulo nativo local (Kotlin) que informa de los decodificadores y del audio en
  *passthrough* del aparato; con eso `core/jellyfin/exoPlayerProfile` arma el perfil que se envía a Jellyfin.
  `npx create-expo-module --local` se quedaba colgado en Windows, así que se escribió a mano siguiendo la estructura
  de los módulos de Expo. Cambiar su código Kotlin exige recompilar la APK.

## Problemas ya resueltos

- **Rutas de más de 260 caracteres en la compilación C++** (V12.3, `react-native-safe-area-context`): el ninja de
  CMake 3.22.1 no las admite. El plugin `plugins/withLongPathCmake.js` escribe en `android/local.properties`, en cada
  `prebuild`, el CMake ≥ 3.31 más nuevo del SDK (instalarlo desde el SDK Manager → SDK Tools → CMake si no está).

- **Dos copias de React Native** (`TypeError: property is not writable` al arrancar): una dependencia de
  `react-native-tvos` pide `react-native@0.88.1` y npm instalaba además el React Native normal. Lo evita el
  `overrides` del `package.json` **de la raíz** (npm solo lo aplica allí). Comprobar con `npm ls react-native`.

- **Otra copia de React Native dentro de `apps/native/node_modules`** (V12.3, al instalar `expo-router`): sus
  dependencias opcionales `react-native-reanimated`/`worklets` exigen `react-native` "0.87 - 0.89" y npm no da por
  buena la versión de TV (`0.88.1-0`, *prerelease*), así que instalaba un React Native normal para ellas. Síntoma:
  TypeScript dice que `Pressable` no tiene `focused`, o la app falla al arrancar. Solución: `.npmrc` de la raíz con
  `legacy-peer-deps=true` (npm no instala *peers* solos; cada paquete declara lo que usa). **Tras instalar una
  librería, comprobar que no existe `apps/native/node_modules/react-native`.**
- **`git add` fallaba con "Filename too long"** en `modules/device-codecs/android/build/...`: la carpeta de
  compilación de los módulos locales no estaba ignorada. `.gitignore` de la app: `modules/*/android/build/`,
  `.cxx/` y `.gradle/`. Solo se versiona el código fuente del módulo.
- **El reproductor se cerraba solo al abrirse:** mientras se pide la sesión a Jellyfin el reproductor no tiene
  fuente y ExoPlayer da la lista vacía por terminada (`playToEnd`). Solo se cierra al terminar si ya empezó.
- **Errores `Cannot find native module 'ExpoX'`** justo después de añadir una librería nativa: Metro envía el
  código nuevo a la APK vieja. Recompilar e instalar la APK.

## Comprobaciones

```powershell
npm run typecheck
```
