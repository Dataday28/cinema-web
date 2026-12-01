# Jellyfin Cinema — app nativa (Android móvil y Android TV)

Prueba de concepto (V12.0). Plan completo en [`docs/plan-react-native.md`](../../docs/plan-react-native.md).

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
cd C:\dev\web-mov\apps\native
npm install
npx expo prebuild --clean --platform android     # solo la primera vez o al cambiar app.json/plugins

# Compilar e instalar (x86 = emulador de TV, x86_64 = emulador de móvil; los dispositivos reales usan ARM)
cd android; .\gradlew.bat assembleDebug "-PreactNativeArchitectures=x86,x86_64"; cd ..
adb -s <emulador> install -r android\app\build\outputs\apk\debug\app-debug.apk

# Servidor de JavaScript (Metro) en el 8082: en este PC el 8081 lo reserva Windows
npx expo start --port 8082
adb -s <emulador> reverse tcp:8081 tcp:8082      # la app busca Metro en el 8081 del dispositivo
```

El emulador de **móvil** busca Metro en `10.0.2.2:8081` (el PC), donde no hay nada. Hay que cambiarlo una vez
a `localhost:8081`, que sí pasa por `adb reverse`: menú de desarrollo (Ctrl+M) → *Change bundle location*.

## Problemas ya resueltos

- **Dos copias de React Native** (`TypeError: property is not writable` al arrancar): una dependencia de
  `react-native-tvos` pide `react-native@0.88.1` y npm instalaba además el React Native normal. Lo evita el
  `overrides` de `package.json` (`"react-native": "$react-native"`). Comprobar con `npm ls react-native`.

## Comprobaciones

```powershell
npm run typecheck
```
