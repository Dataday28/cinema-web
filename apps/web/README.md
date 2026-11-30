# Jellyfin Cinema Web

Cliente web para explorar y reproducir una biblioteca de películas y series alojada en Jellyfin. Construido con React, TypeScript y Vite, con una interfaz en español inspirada en las plataformas de streaming y un reproductor integrado.

**Versión 1.0.0** — pensada para navegadores de escritorio. Los cambios de cada versión están en [CHANGELOG.md](./CHANGELOG.md).

<!-- ![Vista de la aplicación](./demo.png) -->

## Funcionalidades

**Servidor y sesión**
- Página de selección de servidor: servidores recientes con su estado, sugerencias automáticas y dirección manual (se prueban `http`/`https` y los puertos 8096/8920).
- El último servidor y una sesión por servidor quedan guardados: no hay que volver a escribir la dirección ni iniciar sesión.
- Sesión caducada o revocada: vuelve al login con aviso y, al entrar, a la misma página.
- Indicador de conexión con el servidor, reintento automático y recarga de las páginas al recuperarse.

**Biblioteca y descubrimiento**
- Inicio con carrusel de destacados, continuar viendo, agregados recientemente, películas, series y filas por género.
- Películas y Series en cuadrícula con carga progresiva y filtros por género, orden y estado (visto/no visto), conservados en la URL.
- Vista previa al pasar el ratón con tráiler de YouTube, preferencias de autoplay, sonido, retardo e idioma.
- Fichas de detalle con temporadas y episodios, que abren en el episodio pendiente.
- **Mi lista**, sincronizada con los favoritos de Jellyfin.
- Búsqueda de películas, series y episodios desde la barra de navegación.

**Reproducción**
- Reproducción directa o HLS, con conversión automática en el servidor si el navegador no admite el formato.
- Reanudación, reporte de progreso a Jellyfin y siguiente episodio con cuenta atrás (también entre temporadas).
- Saltar intro y resumen con los marcadores de Jellyfin (por ejemplo, del plugin Intro Skipper).
- Pistas de audio y subtítulos, con el idioma elegido recordado por serie.
- Miniaturas en la barra de progreso (Trickplay), recomendaciones al terminar una película y pantallas de error con reintento.

**Calidad**
- Navegación completa con teclado, foco visible y respeto a `prefers-reduced-motion`.
- Avisos globales, estados de carga/vacío/error y protección ante errores de interfaz.

## Tecnologías

| Tecnología | Uso |
| --- | --- |
| React 19 y TypeScript 6 | Interfaz y tipado estricto |
| Vite 8 | Desarrollo y compilación |
| Tailwind CSS 4 | Estilos |
| React Router 7 | Navegación y rutas protegidas |
| Jellyfin SDK | Autenticación, biblioteca, reproducción y descubrimiento de servidores |
| hls.js | Reproducción de streams HLS |
| Lucide React | Iconos |
| Vitest | Pruebas automáticas (solo desarrollo) |
| ESLint | Análisis estático |

## Requisitos

- Node.js **20.19 o superior dentro de la rama 20**, o **22.12 o superior**.
- npm.
- Un servidor Jellyfin accesible desde el navegador, con una cuenta con permiso de reproducción.

El proyecto contiene solo el frontend; Jellyfin se instala y administra por separado.

## Instalación

```bash
npm ci
npm run dev
```

Abre la URL que indique Vite: la primera vez aparece la página **Conectar a un servidor**. Elige tu servidor o escribe su dirección (`192.168.1.10`, `mi-servidor:8096`, `https://jellyfin.ejemplo.com`…) e inicia sesión.

### Configuración opcional

Puedes crear un `.env` (o `.env.local`) a partir de [.env.example](./.env.example):

```dotenv
VITE_JELLYFIN_URL=http://192.168.1.10:8096
```

No es obligatoria: si se define, esa dirección se ofrece como sugerencia en la página de servidores. Ambos archivos están excluidos de Git. Las variables `VITE_` forman parte del frontend compilado: no coloques contraseñas ni tokens en ellas.

> El navegador no puede detectar servidores en la red local como las apps nativas de Jellyfin (usan UDP). Las sugerencias prueban direcciones probables: la del `.env`, el mismo equipo que sirve la web y `localhost`.

## Comandos

| Comando | Descripción |
| --- | --- |
| `npm ci` | Instala las dependencias a partir de `package-lock.json` |
| `npm run dev` | Inicia Vite en modo desarrollo |
| `npm test` | Ejecuta las pruebas automáticas (Vitest) |
| `npm run test:watch` | Pruebas en modo vigilancia |
| `npm run lint` | Ejecuta ESLint |
| `npm run build` | Comprueba TypeScript y genera la aplicación en `dist/` |
| `npm run preview` | Sirve localmente la compilación |

Antes de publicar una versión, repasa la [checklist de regresión manual](../../docs/regression-checklist.md).

## Rutas

| Ruta | Pantalla |
| --- | --- |
| `/servidor` | Selección de servidor |
| `/login` | Inicio de sesión |
| `/` | Inicio |
| `/peliculas` | Películas (`?genero=&orden=&estado=`) |
| `/series` | Series (mismos filtros) |
| `/mi-lista` | Mi lista (favoritos) |
| `/buscar?q=` | Resultados de búsqueda |
| `/settings` | Configuración de vistas previas |
| `/watch/:itemId` | Reproductor |

Sin servidor configurado todo lleva a `/servidor`; sin sesión, a `/login`. Las rutas desconocidas redirigen al inicio.

## Atajos del reproductor

| Tecla | Acción |
| --- | --- |
| Espacio | Reproducir o pausar (activa el botón enfocado si navegas con teclado) |
| ← / → | Retroceder / avanzar 10 segundos |
| `M` | Activar o desactivar el sonido |
| `F` | Pantalla completa |
| `N` | Siguiente episodio |
| `S` | Saltar intro o resumen |
| Escape | Volver |

## Estructura del proyecto

```text
public/                  Recursos estáticos
docs/                    Checklist de regresión manual y roadmap responsive
src/
  assets/                Iconos de la interfaz
  components/            Navegación, catálogo, detalles, reproductor y avisos (feedback/)
  context/               Sesión, conexión, favoritos, detalles, reproducción y preferencias
  hooks/                 Carga de datos, reproductor (hooks/player/) y utilidades de React
  pages/                 Inicio, biblioteca, búsqueda, Mi lista, servidor, login y reproductor
  routes/                Rutas y protección de acceso
  services/jellyfin/     Cliente SDK, servidores, sesión, biblioteca, búsqueda, reproducción y errores
  types/                 Tipos de contenido y reproducción
  utils/                 Lógica pura (tiempos, pistas, tráileres, navegación con teclado…)
  appInfo.ts             Nombre y versión de la aplicación
```

Las pruebas (`*.test.ts`) viven junto al código que prueban.

## Compilación y publicación

```bash
npm run build
npm run preview
```

Publica el contenido de `dist/` en un alojamiento de archivos estáticos y configúralo para devolver `index.html` en las rutas de la aplicación (se usa `BrowserRouter`).

El servidor Jellyfin debe ser accesible desde los equipos que usen la aplicación. Si la web se sirve por HTTPS, Jellyfin también debe usar HTTPS (el navegador bloquea el contenido mixto). Si los orígenes son distintos, revisa la configuración de acceso entre orígenes (CORS) del servidor o del proxy.

## Limitaciones conocidas

- Diseñada para escritorio; la adaptación a móvil y TV está planificada en [docs/roadmap-responsive.md](../../docs/roadmap-responsive.md).
- La detección automática de servidores se limita a direcciones probables (ver arriba).
- La compatibilidad de vídeo, audio y subtítulos depende del navegador, del archivo y de la configuración de transcodificación de Jellyfin; la conversión automática aumenta la carga del servidor.
- Mi lista carga hasta 500 títulos y se ordena por título (Jellyfin no guarda la fecha en que se marca un favorito).
- El guardado del progreso al cerrar la pestaña durante la reproducción es de mejor esfuerzo y puede depender del navegador.
- La sesión (incluido el token de acceso) se guarda en `localStorage`; la contraseña nunca se guarda.

## Solución de problemas

| Problema | Qué revisar |
| --- | --- |
| "No se encontró un servidor de Jellyfin en esa dirección" | La IP/dominio y el puerto, que el servidor esté encendido y, si la web usa HTTPS, que Jellyfin también |
| Barra ámbar "No hay conexión con el servidor" | Que el servidor esté encendido y accesible; usa **Cambiar servidor** si cambió de dirección |
| Vuelve al login con aviso de sesión caducada | El token se revocó en Jellyfin (por ejemplo, al borrar el dispositivo): inicia sesión de nuevo |
| No se reproduce un archivo | Códecs, permisos de transcodificación y registros de Jellyfin |
| Una ruta falla al recargar en producción | Configura el alojamiento para devolver `index.html` en las rutas del frontend |
