# Jellyfin Cinema

Clientes personalizados para un servidor Jellyfin dentro de la red privada.

| Carpeta | Qué es | Estado |
| --- | --- | --- |
| [`apps/web`](./apps/web) | **Web** (React + Vite + Tailwind). Escritorio, móvil (PWA) y TV con `?tv=1` | 1.2.0, estable. Ver su [README](./apps/web/README.md) y [CHANGELOG](./apps/web/CHANGELOG.md) |
| [`apps/native`](./apps/native) | **App nativa** (React Native + Expo + `react-native-tvos`) para Android móvil y Android TV | Prueba de concepto V12.0. Ver su [README](./apps/native/README.md) |
| [`packages/core`](./packages/core) | Lógica compartida sin navegador ni React (tipos, errores, utilidades) | V12.1. Ver su [README](./packages/core/README.md) |
| [`docs`](./docs) | Plan de la app nativa, roadmap, checklist de regresión y despliegue en red local | — |

**Workspaces de npm:** un solo `node_modules` y `package-lock.json` en la raíz para todas las apps. React está
fijado en la versión de Expo (`overrides` de la raíz), porque Expo no admite dos versiones de React ni de
React Native en el mismo `node_modules`.

```bash
npm ci                                   # instala todo, siempre desde la raíz
npm install <paquete> -w apps/web        # añadir una dependencia a la web
cd apps/native && npx expo install <paquete>   # añadir una dependencia a la app (versión compatible con Expo)
```

## Web

```bash
npm run dev           # también: build, preview, test, lint y typecheck (de la web y la app)
```

Los scripts de siempre (`npm run dev`, `npm test`, `npm run build`…) también funcionan dentro de `apps/web`.

## App nativa

```bash
npm run native:start  # Metro en el puerto 8082; compilar e instalar: ver apps/native/README.md
```

## Documentación

- [Plan de la app nativa](./docs/plan-react-native.md)
- [Roadmap responsive y app](./docs/roadmap-responsive.md)
- [Checklist de regresión de la web](./docs/regression-checklist.md)
- [Despliegue en la red local (futuro)](./docs/despliegue-red-local.md)
