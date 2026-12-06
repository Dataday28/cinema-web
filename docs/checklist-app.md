# Checklist de regresión de la app (V12.8)

Repasar antes de repartir una versión nueva de la APK (móvil y TV). Marcar cada punto en el aparato real; el
emulador sirve para una primera pasada, pero no para códecs, rendimiento ni el mando de verdad.

## 0. Compilación e instalación

- [ ] `version` y `android.versionCode` subidos en `app.json` y `npx expo prebuild --platform android` hecho.
- [ ] `npm run typecheck` sin errores.
- [ ] `assembleRelease` con `arm64-v8a,armeabi-v7a` (la TV es de 32 bits) y `x86` si se usa el emulador de TV.
- [ ] `apksigner verify --print-certs` → `CN=Jellyfin Cinema` (firma propia, no la de pruebas).
- [ ] `adb install -r` instala **encima** en las TV y el móvil sin desinstalar (se conservan servidores y perfiles).
- [ ] Ajustes de Android → Apps → Jellyfin Cinema muestra la versión nueva.

## 1. Servidor e inicio de sesión

- [ ] Primera vez: "En tu red" encuentra el servidor (TV y móvil en la misma red) y "Buscar de nuevo" funciona.
- [ ] Añadir servidor a mano por `http://IP:8096`; un error de dirección se explica.
- [ ] Iniciar sesión; el perfil aparece después en "¿Quién está viendo?" y entra sin contraseña.
- [ ] "Otro usuario" y "Volver a los perfiles"; mantener pulsado un perfil lo quita.
- [ ] Menú de perfil (avatar): cambiar de servidor y cerrar sesión (el perfil sigue guardado).
- [ ] Sesión caducada (token revocado en Jellyfin): vuelve al login con el aviso.

## 2. TV: navegación con el mando

- [ ] Menú superior: el foco cambia de sección sin Aceptar; foco blanco con texto negro; se oculta al bajar.
- [ ] Atrás en Películas/Series/Mi lista/Buscar → Inicio, con "Inicio" marcado en el menú.
- [ ] Atrás en Inicio → "¿Salir de la app?" (Atrás otra vez o "Salir" cierra).
- [ ] Hero: izquierda/derecha cambian de destacado; pasa solo cada 8 s; el tráiler suena silenciado y al
      terminar pasa al siguiente.
- [ ] "Más detalles" y Reproducir desde el hero: al volver sigue el mismo título y el foco en el mismo botón.
- [ ] Filas y cuadrícula: la tarjeta enfocada se agranda y queda por encima de las vecinas; la vista previa
      superior cambia con el título enfocado y su imagen baja por detrás de la primera fila.
- [ ] Películas y Series: filtros (orden, estado, género) y carga de más páginas al bajar.
- [ ] Buscar: teclado propio, resultados y géneros; Atrás en un género vuelve a los géneros.
- [ ] Salvapantallas: aparece a los 7 min sin tocar el mando; cualquier botón lo cierra sin abrir nada debajo;
      no aparece durante la reproducción.

## 3. Detalles

- [ ] Fondo a pantalla completa con tráiler (con sonido y botón para silenciar).
- [ ] Con avance: barra roja con "Quedan …" y botón "Desde el inicio" (empieza en 0:00).
- [ ] Sin avance: ni barra ni "Desde el inicio".
- [ ] Mi lista: añadir y quitar (se refleja en la pestaña Mi lista).
- [ ] Series: temporadas, episodios (el que toca, a la izquierda) y reparto.

## 4. Reproductor

- [ ] Película con reproducción directa y otra que necesite conversión (audio AC3/DTS).
- [ ] Continúa donde se dejó; el progreso se guarda en Jellyfin (aparece en "Continuar viendo").
- [ ] TV: izquierda/derecha adelantan/atrasan con miniaturas, y el salto se hace al dejar de pulsar.
- [ ] Reproducir/pausa (OK con los controles ocultos); los controles se ocultan solos.
- [ ] "Volver a empezar" (arriba) y menú de audio y subtítulos.
- [ ] Saltar intro/resumen y tarjeta del siguiente episodio.
- [ ] Atrás: primero oculta los controles y después sale a la pantalla de origen (no a Inicio).
- [ ] Ir a la pantalla de inicio de Android durante la reproducción → se pausa; al volver sigue.

## 5. Móvil

- [ ] Pestañas inferiores, hero en carrusel con tráiler y botón de sonido.
- [ ] Detalles y reproductor (gira a horizontal; doble toque ±10 s; deslizar en la barra con miniaturas).
- [ ] Sin conexión: aviso de conexión y reintento.

## 6. Resultado

Anotar en `docs/roadmap-responsive.md`, en la versión que se reparte, qué aparatos se probaron y cualquier fallo
encontrado.
