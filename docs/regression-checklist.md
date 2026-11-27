# Checklist de regresión manual — Jellyfin Web

Repasar antes de cada versión importante (y antes de etiquetar la 1.0).
Las pruebas automáticas (`npm test`) cubren la lógica pura; esta lista
cubre lo que solo se puede comprobar usando la app.

**Cómo usarla:** copiar la plantilla de "Registro" al final, marcar cada
punto (✅ ok / ❌ falla / ➖ no aplica) y anotar navegador y servidor.
Un ❌ en una sección marcada como **crítica** bloquea la versión.

## 0. Preparación

- [ ] `npx tsc -b`, `npm test`, `npm run lint` (sin problemas nuevos) y
      `npm run build` sin errores.
- [ ] `npm run preview` abre la build de producción y se usa para esta lista.
- [ ] Servidor con: películas, series con varias temporadas y especiales
      (temporada 0), un episodio a medias, un título con tráiler,
      episodios con marcadores de Intro Skipper, un archivo HEVC/DTS (o
      similar) que el navegador no reproduzca directamente.
- [ ] Consola del navegador abierta: anotar errores o avisos nuevos.
- [ ] Probar en cada navegador elegido para la 1.0 (al menos Chrome/Edge y
      Firefox).

## 1. Servidor y sesión (crítica)

- [ ] Primera visita (ventana privada): lleva a `/servidor`.
- [ ] "Encontrados" sugiere el servidor si está en una dirección probable;
      "Buscar de nuevo" funciona.
- [ ] Escribir IP sin puerto/protocolo (`192.168.x.x`) encuentra el servidor.
- [ ] Dirección incorrecta: mensaje claro, sin bloquear la página.
- [ ] Tras elegir servidor: login muestra "Servidor: nombre" y "Cambiar".
- [ ] Login con contraseña incorrecta: "Usuario o contraseña incorrectos".
- [ ] Login con servidor apagado: mensaje de conexión (no de contraseña).
- [ ] Recargar la página mantiene la sesión y el servidor.
- [ ] Menú de perfil: inicial del usuario y su nombre; "Cambiar servidor"
      muestra el actual como "Actual · Disponible"; elegirlo vuelve sin login.
- [ ] Cambiar a otro servidor y volver: no pide la dirección ni el login otra vez.
- [ ] "Olvidar" un servidor lo quita de la lista.
- [ ] Cerrar sesión: va a `/login` sin aviso de caducidad; el modal de
      detalles no reaparece al volver a entrar.
- [ ] Sesión revocada (borrar el dispositivo en el panel de Jellyfin):
      lleva a `/login` con aviso amarillo y, al entrar, vuelve a la misma
      página (con filtros).

## 2. Conexión y errores

- [ ] Apagar el servidor: aparece la barra ámbar (≤ 60 s o al navegar), el
      Footer pasa a "Sin conexión con…".
- [ ] "Reintentar ahora" muestra "Comprobando…".
- [ ] "Cambiar servidor" desde la barra abre `/servidor` (sin barra ahí).
- [ ] Encender el servidor: barra desaparece, aviso verde, las páginas en
      error se recargan solas (Inicio, Películas, Series, Mi lista,
      búsqueda, detalles).
- [ ] Desconectar la red del equipo: "Sin conexión a internet" al momento.
- [ ] Pantallas de error con mensaje según la causa y botón Reintentar.

## 3. Inicio

- [ ] Hero: carrusel avanza cada 8 s; flechas y puntos; pausa con ratón y
      con foco de teclado.
- [ ] Filas: Agregadas recientemente, Continuar viendo, Películas, Series,
      géneros (carga más al desplazarse).
- [ ] Error parcial: aviso "Algunas secciones no pudieron cargarse" + Reintentar.
- [ ] Footer visible con enlaces y estado del servidor.

## 4. Tarjetas y vista previa (MediaPreview V2 — no debe cambiar)

- [ ] Hover con retardo abre la vista previa; salir la cierra.
- [ ] Tráiler (YouTube) con autoplay según preferencias; sonido on/off;
      si un tráiler falla pasa al siguiente.
- [ ] Solo una vista previa a la vez; se cierra al cambiar de pestaña, perder
      foco de ventana, abrir detalles o reproducir.
- [ ] Teclado: flechas entre tarjetas y filas; Enter abre detalles (o
      reproduce en "Continuar viendo"); Tab recorre Reproducir → Mi lista →
      Detalles sin cerrar la vista previa; Escape la cierra.
- [ ] Indicadores de foco visibles; `prefers-reduced-motion` respetado.

## 5. Detalles (modal)

- [ ] Se abre con foco en "Reproducir"; Tab/Shift+Tab no salen del modal;
      Escape y ✕ cierran y devuelven el foco a la tarjeta.
- [ ] Película: año, clasificación, duración, ★, sinopsis, reparto, géneros.
- [ ] Serie: abre en la temporada del episodio pendiente y lo resalta;
      botón "Continuar T2:E5" / "Reproducir T1:E1".
- [ ] Cambiar de temporada muestra spinner y luego episodios (sin parpadeo
      de "no hay episodios").
- [ ] Error de detalles/temporadas/episodios: aviso con Reintentar.
- [ ] Botón Mi lista (+ / ✓) con aviso; estado coherente en la vista previa.

## 6. Reproducción (crítica)

Desde **cada** punto de entrada: Hero, vista previa, detalles, lista de
episodios, "Continuar viendo", búsqueda (episodio) y recomendaciones finales.

- [ ] Película y episodio empiezan; el modal de detalles no queda encima.
- [ ] Reanudar desde la posición guardada.
- [ ] Controles: play/pausa, ±10 s, volumen/silencio (recordados), barra
      de progreso con miniaturas (trickplay), pantalla completa.
- [ ] Teclado: Espacio, ←/→, M, F, N, S, Escape (también en carga/error).
- [ ] Accesibilidad: con foco de teclado en un botón, Espacio activa ese
      botón; en los deslizadores las flechas los mueven (no saltan 10 s).
- [ ] Audio y subtítulos: cambiar pista conserva la posición; tamaño de
      subtítulos.
- [ ] Saltar intro / resumen (botón y tecla S) con Intro Skipper.
- [ ] Siguiente episodio: tarjeta en créditos (o últimos 20 s), cuenta
      atrás que se detiene al pausar, avance a los 30 s de créditos,
      "Reproducir ahora", ✕ cancela; botón ⏭ y tecla N; cruza temporadas y
      salta especiales; pantalla completa se mantiene.
- [ ] Idioma recordado por serie en el siguiente episodio.
- [ ] Formato no compatible: pasa a conversión automáticamente y sigue
      desde la misma posición (panel de Jellyfin: "Transcodificando").
- [ ] Error de red durante la reproducción: pantalla de error con
      Reintentar y Volver.
- [ ] Final de película: recomendaciones (elegir, Ver de nuevo, Volver).
- [ ] Final del último episodio: se cierra el reproductor.
- [ ] Volver/Escape lleva a la página de origen.

### Progreso en Jellyfin (crítica)

- [ ] Panel de Jellyfin → sesiones: una sola sesión activa mientras se ve.
- [ ] Al volver/Escape/cerrar: el progreso queda guardado y aparece en
      "Continuar viendo".
- [ ] Al pasar de episodio: el anterior queda visto.
- [ ] Cerrar la pestaña durante la reproducción: el progreso se guarda
      (best-effort con `keepalive`; anotar el navegador si no ocurre —
      hallazgo 10, posible bloqueo CORS).

## 7. Biblioteca

- [ ] Películas y Series: Hero con 8 títulos aleatorios, contador,
      cuadrícula, carga progresiva sin duplicados hasta el total.
- [ ] Filtros: género, orden, estado; "Limpiar filtros"; sin resultados.
- [ ] Filtros en la URL: se conservan al volver atrás y al recargar.
- [ ] Teclado en la cuadrícula: ← → (con salto de fila) y ↑ ↓.
- [ ] Mi lista: añadir/quitar desde vista previa y detalles; quitar desde la
      página la hace desaparecer; vacía muestra "Explorar películas".
- [ ] Coincide con los favoritos de la app oficial de Jellyfin.

## 8. Búsqueda

- [ ] Escribir en el Navbar abre `/buscar?q=` tras ~300 ms; Enter inmediato.
- [ ] Atrás vuelve a la página anterior (no letra a letra).
- [ ] Grupos Películas / Series / Episodios con contadores.
- [ ] Episodio encontrado se reproduce directamente.
- [ ] Menos de 2 caracteres, sin resultados y error: mensajes adecuados.
- [ ] Escape/✕ borran; salir a otra sección vacía el buscador.

## 9. Navegación general

- [ ] Navbar resalta la sección activa (también en el menú estrecho).
- [ ] Solo teclado: toda la app usable con Tab/Enter/Escape/flechas.
- [ ] Un error de interfaz muestra "Algo salió mal…" con Reintentar e Ir al
      inicio (no pantalla en blanco).
- [ ] Rutas desconocidas redirigen a Inicio.

## Registro

```text
Fecha:
Versión / commit:
Navegadores:
Servidor (versión de Jellyfin):
Resultado: ✅ / ❌
Fallos encontrados:
-
```
