# Checklist de regresión manual — Jellyfin Web

Repasar antes de cada versión importante (y antes de etiquetar la 1.0).
Las pruebas automáticas (`npm test`) cubren la lógica pura; esta lista
cubre lo que solo se puede comprobar usando la app.

**Cómo usarla:** copiar la plantilla de "Registro" al final, marcar cada
punto (✅ ok / ❌ falla / ➖ no aplica) y anotar navegador y servidor.
Un ❌ en una sección marcada como **crítica** bloquea la versión.

## 0. Preparación

- [X] `npx tsc -b`, `npm test`, `npm run lint` (sin problemas nuevos) y
  `npm run build` sin errores.
- [X] `npm run preview` abre la build de producción y se usa para esta lista.
- [X] Servidor con: películas, series con varias temporadas y especiales
  (temporada 0), un episodio a medias, un título con tráiler,
  episodios con marcadores de Intro Skipper, un archivo HEVC/DTS (o
  similar) que el navegador no reproduzca directamente.
- [X] Consola del navegador abierta: anotar errores o avisos nuevos.
- [X] Probar en cada navegador elegido para la 1.0 (al menos Chrome/Edge y
  Firefox).

## 1. Servidor y sesión (crítica)

- [X] Primera visita (ventana privada): lleva a `/servidor`.
- [X] "Encontrados" sugiere el servidor si está en una dirección probable;
  "Buscar de nuevo" funciona.
- [X] Escribir IP sin puerto/protocolo (`192.168.x.x`) encuentra el servidor.
- [X] Dirección incorrecta: mensaje claro, sin bloquear la página.
- [X] Tras elegir servidor: login muestra "Servidor: nombre" y "Cambiar".
- [X] Login con contraseña incorrecta: "Usuario o contraseña incorrectos".
- [X] Login con servidor apagado: mensaje de conexión (no de contraseña).
- [X] Recargar la página mantiene la sesión y el servidor.
- [X] Menú de perfil: inicial del usuario y su nombre; "Cambiar servidor"
  muestra el actual como "Actual · Disponible"; elegirlo vuelve sin login.
- [X] Cambiar a otro servidor y volver: no pide la dirección ni el login otra vez.
- [X] "Olvidar" un servidor lo quita de la lista.
- [X] Cerrar sesión: va a `/login` sin aviso de caducidad; el modal de
  detalles no reaparece al volver a entrar.
- [X] Sesión revocada (borrar el dispositivo en el panel de Jellyfin):
  lleva a `/login` con aviso amarillo y, al entrar, vuelve a la misma
  página (con filtros).

## 2. Conexión y errores

- [X] Apagar el servidor: aparece la barra ámbar (≤ 60 s o al navegar), el
  Footer pasa a "Sin conexión con…".
- [X] "Reintentar ahora" muestra "Comprobando…".
- [X] "Cambiar servidor" desde la barra abre `/servidor` (sin barra ahí).
- [X] Encender el servidor: barra desaparece, aviso verde, las páginas en
  error se recargan solas (Inicio, Películas, Series, Mi lista,
  búsqueda, detalles).
- [X] Desconectar la red del equipo: "Sin conexión a internet" al momento.
- [X] Pantallas de error con mensaje según la causa y botón Reintentar.

## 3. Inicio

- [X] Hero: carrusel avanza cada 8 s; flechas y puntos; pausa con ratón y
  con foco de teclado.
- [X] Filas: Agregadas recientemente, Continuar viendo, Películas, Series,
  géneros (carga más al desplazarse).
- [X] Error parcial: aviso "Algunas secciones no pudieron cargarse" + Reintentar.
- [X] Footer visible con enlaces y estado del servidor.

## 4. Tarjetas y vista previa (MediaPreview V2 — no debe cambiar)

- [X] Hover con retardo abre la vista previa; salir la cierra.
- [X] Tráiler (YouTube) con autoplay según preferencias; sonido on/off;
  si un tráiler falla pasa al siguiente.
- [X] Solo una vista previa a la vez; se cierra al cambiar de pestaña, perder
  foco de ventana, abrir detalles o reproducir.
- [X] Teclado: flechas entre tarjetas y filas; Enter abre detalles (o
  reproduce en "Continuar viendo"); Tab recorre Reproducir → Mi lista →
  Detalles sin cerrar la vista previa; Escape la cierra.
- [X] Indicadores de foco visibles; `prefers-reduced-motion` respetado.

## 5. Detalles (modal)

- [X] Se abre con foco en "Reproducir"; Tab/Shift+Tab no salen del modal;
  Escape y ✕ cierran y devuelven el foco a la tarjeta.
- [X] Película: año, clasificación, duración, ★, sinopsis, reparto, géneros.
- [X] Serie: abre en la temporada del episodio pendiente y lo resalta;
  botón "Continuar T2:E5" / "Reproducir T1:E1".
- [X] Cambiar de temporada muestra spinner y luego episodios (sin parpadeo
  de "no hay episodios").
- [X] Error de detalles/temporadas/episodios: aviso con Reintentar.
- [X] Botón Mi lista (+ / ✓) con aviso; estado coherente en la vista previa.

## 6. Reproducción (crítica)

Desde **cada** punto de entrada: Hero, vista previa, detalles, lista de
episodios, "Continuar viendo", búsqueda (episodio) y recomendaciones finales.

- [X] Película y episodio empiezan; el modal de detalles no queda encima.
- [X] Reanudar desde la posición guardada.
- [X] Controles: play/pausa, ±10 s, volumen/silencio (recordados), barra
  de progreso con miniaturas (trickplay), pantalla completa.
- [X] Teclado: Espacio, ←/→, M, F, N, S, Escape (también en carga/error).
- [X] Accesibilidad: con foco de teclado en un botón, Espacio activa ese
  botón; en los deslizadores las flechas los mueven (no saltan 10 s).
- [X] Audio y subtítulos: cambiar pista conserva la posición; tamaño de
  subtítulos.
- [X] Saltar intro / resumen (botón y tecla S) con Intro Skipper.
- [X] Siguiente episodio: tarjeta en créditos (o últimos 20 s), cuenta
  atrás que se detiene al pausar, avance a los 30 s de créditos,
  "Reproducir ahora", ✕ cancela; botón ⏭ y tecla N; cruza temporadas y
  salta especiales; pantalla completa se mantiene.
- [X] Idioma recordado por serie en el siguiente episodio.
- [ ] Formato no compatible: pasa a conversión automáticamente y sigue
  desde la misma posición (panel de Jellyfin: "Transcodificando").
- [X] Error de red durante la reproducción: pantalla de error con
  Reintentar y Volver.
- [X] Final de película: recomendaciones (elegir, Ver de nuevo, Volver).
- [X] Final del último episodio: se cierra el reproductor.
- [X] Volver/Escape lleva a la página de origen.

### Progreso en Jellyfin (crítica)

- [X] Panel de Jellyfin → sesiones: una sola sesión activa mientras se ve.
- [X] Al volver/Escape/cerrar: el progreso queda guardado y aparece en
  "Continuar viendo".
- [X] Al pasar de episodio: el anterior queda visto.
- [X] Cerrar la pestaña durante la reproducción: el progreso se guarda
  (best-effort con `keepalive`; anotar el navegador si no ocurre —
  hallazgo 10, posible bloqueo CORS).

## 7. Biblioteca

- [X] Películas y Series: Hero con 8 títulos aleatorios, contador,
  cuadrícula, carga progresiva sin duplicados hasta el total.
- [X] Filtros: género, orden, estado; "Limpiar filtros"; sin resultados.
- [X] Filtros en la URL: se conservan al volver atrás y al recargar.
- [X] Teclado en la cuadrícula: ← → (con salto de fila) y ↑ ↓.
- [X] Mi lista: añadir/quitar desde vista previa y detalles; quitar desde la
  página la hace desaparecer; vacía muestra "Explorar películas".
- [X] Coincide con los favoritos de la app oficial de Jellyfin.

## 8. Búsqueda

- [X] Escribir en el Navbar abre `/buscar?q=` tras ~300 ms; Enter inmediato.
- [X] Atrás vuelve a la página anterior (no letra a letra).
- [X] Grupos Películas / Series / Episodios con contadores.
- [X] Episodio encontrado se reproduce directamente.
- [X] Menos de 2 caracteres, sin resultados y error: mensajes adecuados.
- [X] Escape/✕ borran; salir a otra sección vacía el buscador.

## 9. Navegación general

- [X] Navbar resalta la sección activa (también en el menú estrecho).
- [X] Solo teclado: toda la app usable con Tab/Enter/Escape/flechas.
- [X] Un error de interfaz muestra "Algo salió mal…" con Reintentar e Ir al
  inicio (no pantalla en blanco).
- [X] Rutas desconocidas redirigen a Inicio.

## 10. Móvil (Android con Chrome o Brave)

Probar con `npm run preview -- --host` desde el móvil en la misma red
(`http://IP-del-PC:4173`), en vertical y en horizontal.

### Base y navegación

- [X] Sin desplazamiento horizontal en ninguna página; el contenido no queda
  bajo la muesca ni bajo la barra de gestos.
- [X] El zoom con dos dedos funciona (no está bloqueado).
- [X] Lupa → buscador a lo ancho con el teclado abierto; menú se cierra al
  navegar, con Escape o tocando fuera.
- [X] Botones de icono cómodos de pulsar (≈44 px).

### Tarjetas, Hero y detalles

- [X] Tocar una tarjeta abre los detalles (sin vista previa); en "Continuar
  viendo" tocar reproduce y ⓘ abre los detalles.
- [X] Películas/Series/Mi lista en 2 columnas; filtros en rejilla.
- [X] Hero: solo imagen y título, sin tráiler; tocar abre los detalles;
  deslizar cambia de destacado; el desplazamiento vertical funciona.
- [X] Detalles a pantalla completa, ✕ fijo arriba; Atrás de Android los
  cierra; ✕ + Atrás no deja una entrada vacía.
- [X] Reproducir desde detalles (película y episodio) reproduce; Atrás en
  el reproductor vuelve a la página, no a los detalles.
- [X] Con ahorro de datos activado, los detalles no reproducen el tráiler.

### Reproductor táctil (crítica)

- [X] Toque en zona libre muestra/oculta controles (también en pausa) y
  cierra el menú de pistas; no pausa.
- [X] Doble toque izquierda/derecha = −10/+10 s (encadenable); centro =
  pantalla completa (gira a horizontal donde se permita).
- [X] Botones centrales (−10 s, reproducir/pausa, +10 s) funcionan.
- [X] Barra de progreso: tocar y arrastrar saltan al soltar; los controles no
  se ocultan mientras se arrastra.
- [X] Menú de audio/subtítulos cabe en pantalla y se desplaza; tarjeta de
  siguiente episodio y "Saltar intro" visibles y pulsables.
- [X] Progreso guardado al volver (Continuar viendo actualizado).
- [X] Archivo no compatible: pasa a conversión o muestra el error con
  Reintentar.

### Rendimiento y accesibilidad

- [X] Inicio y las filas se desplazan con fluidez en un móvil de gama media;
  las imágenes aparecen al acercarse (carga diferida).
- [X] TalkBack: se puede abrir un título, reproducir y volver (nombres de
  botones leídos correctamente).
- [X] Escritorio sin cambios: repasar rápido secciones 4–6 con ratón y
  teclado.

## 11. TV y mando (modo TV)

Probar en el PC con `npm run preview` y `?tv=1` en la dirección, **solo con el
teclado** (Enter = OK, Retroceso = Atrás). En un televisor, solo si su
navegador envía las flechas a la página (no en modo cursor).

### Modo TV y Atrás

- [X] Configuración → Modo TV: Automático / Activado / Desactivado se guarda;
  `?tv=1` / `?tv=0` lo activan y desactivan.
- [X] Atrás cierra lo abierto (detalles, menú de perfil, búsqueda móvil); si
  no hay nada, vuelve a la página anterior.
- [X] En la primera página pregunta "¿Salir de la app?"; "Seguir aquí" se
  queda y "Salir" (o Atrás otra vez) sale.
- [X] En el buscador, Retroceso borra texto y no navega.

### Navegación espacial

- [X] Sin foco, la primera flecha enfoca el Hero; se llega a Navbar, Hero,
  filas, filtros, footer y Configuración solo con flechas.
- [X] Subir al Navbar vuelve al principio; lo enfocado nunca queda tapado por
  el Navbar ni fuera de la pantalla.
- [X] Al volver a una fila, el foco cae en la tarjeta donde se dejó; al volver
  a una página con Atrás, la primera flecha recupera el último foco.
- [X] Detalles a pantalla completa con foco en Reproducir; las flechas no
  salen del modal; al cerrar, el foco vuelve a la tarjeta.

### Interfaz

- [X] Foco siempre visible (contorno blanco); tamaño de texto normal.
- [X] Tarjetas sin vista previa: OK abre los detalles; en "Continuar viendo"
  OK reproduce y arriba lleva a ⓘ (abajo vuelve a la tarjeta).

### Reproductor con mando (crítica)

- [X] OK = reproducir/pausa; izquierda/derecha = ±10 s; mantener pulsado
  acelera hasta 60 s por salto.
- [X] Arriba/abajo muestran los controles con foco en reproducir/pausa (o en
  "Saltar intro" / "Siguiente episodio" si están); flechas entre botones.
- [X] En la barra de progreso izquierda/derecha saltan; menú de pistas
  navegable sin salir de él.
- [X] Atrás: cierra el menú → oculta los controles → sale del reproductor.
- [X] Teclas multimedia del mando (si las tiene) funcionan.

### Sin modo TV

- [X] Escritorio y móvil sin cambios: repasar rápido secciones 4–6 y 10.

## Registro

```text
Fecha: 30/11/2026
Versión / commit: V2.2.0
Navegadores: Brave
Servidor (versión de Jellyfin): 10.11.11
Resultado: ✅
Fallos encontrados:
-
```
