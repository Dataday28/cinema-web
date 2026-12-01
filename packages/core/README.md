# @jellyfin-cinema/core

Lógica compartida por la web (`apps/web`) y la app nativa (`apps/native`).

**Regla:** aquí solo va código sin navegador, sin React y sin React Native: tipos, clasificación de errores y
utilidades puras. El `tsconfig` no incluye `DOM` para que el compilador lo impida. Lo que depende del entorno
(cliente de Jellyfin, almacenamiento, perfil de dispositivo) se adapta en cada app.

| Módulo | Contenido |
| --- | --- |
| `types/media`, `types/playback` | Tipos de elementos (`MediaItem`) y de reproducción |
| `jellyfin/client` | Cliente configurable: `configureJellyfinClient`, `createJellyfinApi`, `getJellyfinUrl` |
| `jellyfin/errors` | `classifyJellyfinError`, `getJellyfinErrorMessage`, `isRetryableError` |
| `jellyfin/interceptors` | Interceptor de axios: sesión caducada (401) y peticiones sin respuesta |
| `jellyfin/servers`, `discovery` | Dirección y lista de servidores recientes; buscar y comprobar servidores |
| `jellyfin/auth`, `system`, `userData` | Login y sesión, información del servidor, Mi lista / visto |
| `jellyfin/library`, `details`, `search`, `series` | Biblioteca, detalles, búsqueda, temporadas y episodios |
| `jellyfin/libraryLabels` | Textos de los filtros y estados de Películas/Series |
| `jellyfin/tracks`, `trackPreferences` | Pistas de audio/subtítulos de una fuente; idioma preferido por serie |
| `jellyfin/exoPlayerProfile` | Perfil de dispositivo para ExoPlayer según sus códecs y motivos de conversión en español |
| `jellyfin/mappers`, `images` | Respuesta del SDK → `MediaItem`, URLs de imágenes |
| `jellyfin/playTarget`, `segments` | Qué reproducir (serie → episodio), saltar intro/resumen |
| `utils/time` | Ticks de Jellyfin ↔ segundos y formato de tiempo |
| `utils/seriesFavorites` | Mi lista de las series en episodios |

### Configurar el cliente (obligatorio al arrancar cada app)

Los servicios no saben qué servidor, token o dispositivo usar: cada app los registra una vez, antes de llamar a
ningún servicio.

```ts
import { configureJellyfinClient } from '@jellyfin-cinema/core/jellyfin/client';

configureJellyfinClient({
    createApi: (accessToken) => miInstanciaDelSdk.createApi(servidorActivo(), accessToken),
    getServerUrl: () => servidorActivo(),
});
```

- **Web:** `apps/web/src/services/jellyfin/client.ts` (id de dispositivo, servidor activo, timeout e
  interceptores de 401/red); `main.tsx` lo importa lo primero.
- **App nativa:** `apps/native/src/jellyfin/client.ts` (`initJellyfin` + `setActiveServer`: servidor de la sesión
  guardada o el que se prueba en el login).

Globales permitidos: solo `URLSearchParams`, `AbortSignal` y `console` (`src/env.d.ts`), que existen en el
navegador y en React Native.

```ts
import { classifyJellyfinError } from '@jellyfin-cinema/core/jellyfin/errors';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';
```

No hay paso de compilación: la web (Vite) y la app (Metro) importan el TypeScript directamente.

```bash
npm test -w packages/core        # pruebas (Vitest)
npm run typecheck -w packages/core
```
