# Jellyfin Cinema

Clientes personalizados para un servidor Jellyfin dentro de la red privada.

| Carpeta | Qué es | Estado |
| --- | --- | --- |
| [`apps/web`](./apps/web) | **Web** (React + Vite + Tailwind). Escritorio, móvil (PWA) y TV con `?tv=1` | 1.2.0, estable. Ver su [README](./apps/web/README.md) y [CHANGELOG](./apps/web/CHANGELOG.md) |
| [`apps/native`](./apps/native) | **App nativa** (React Native + Expo + `react-native-tvos`) para Android móvil y Android TV | Prueba de concepto V12.0. Ver su [README](./apps/native/README.md) |
| `packages/core` | Lógica compartida (servicios de Jellyfin, utilidades, tipos) | Previsto para la V12.1 |
| [`docs`](./docs) | Plan de la app nativa, roadmap, checklist de regresión y despliegue en red local | — |

Cada app tiene **sus propias dependencias** (`node_modules` y `package-lock.json` en su carpeta). Hasta la V12.1
no se comparten: la web usa React 19.2 y la app la versión que fije Expo, y mezclarlas en un solo
`node_modules` no está soportado.

## Web

```bash
npm run web:install   # equivale a: cd apps/web && npm ci
npm run dev           # el resto de scripts (build, preview, test, lint, typecheck) también funcionan desde la raíz
```

O desde `apps/web`, con los mismos scripts de siempre (`npm run dev`, `npm test`, `npm run build`…).

## Documentación

- [Plan de la app nativa](./docs/plan-react-native.md)
- [Roadmap responsive y app](./docs/roadmap-responsive.md)
- [Checklist de regresión de la web](./docs/regression-checklist.md)
- [Despliegue en la red local (futuro)](./docs/despliegue-red-local.md)
