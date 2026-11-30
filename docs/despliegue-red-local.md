# Despliegue en la red local (versión futura)

Notas guardadas a petición del usuario para una versión futura. **Nada de esto está implementado.**

**Objetivo:** un **PC servidor siempre encendido** dentro de la red privada que ejecute varios proyectos como
servicios (esta web, Jellyfin y otros). Cada uno tendrá un nombre en lugar de una IP y usará **https**, que es
lo que necesitan la PWA instalable (V11.2) y el service worker. El acceso será solo desde la red privada,
sin exponer nada a Internet.

> Comandos, rutas y menús son orientativos: verificarlos con la documentación oficial (Caddy, router, AdGuard
> Home/Pi-hole) y con las versiones instaladas en el momento de hacerlo.

---

## 1. Por qué hace falta

- **PWA en el móvil:** Chrome y Brave solo instalan la app y activan el service worker en un **contexto
  seguro** (https o `localhost`). Por `http://IP:4173` solo ofrecen un acceso directo; se comprobó en V11.2.
- **Contenido mixto:** si la web va por https, Jellyfin también tiene que ir por https. Si no, el navegador
  bloquea las peticiones de la web a `http://IP:8096` (ya visto en V6.5, hallazgo 51).
- **Comodidad:** escribir `cine.home.arpa` en lugar de `192.168.1.50:4173`, y que las direcciones no cambien.

## 2. Requisitos del PC servidor

1. **IP fija:** una reserva DHCP en el router (IP estática para la MAC del servidor), por ejemplo
   `192.168.1.50`. Si la IP cambia, todos los nombres dejan de funcionar.
2. **Siempre encendido**, sin suspensión. Opcional: arranque automático tras un corte de luz (opción de la BIOS).
3. **Firewall:** abrir 80/443 (Caddy) y 53 si el DNS local corre en el servidor, **solo para la red local**.
   No abrir puertos en el router hacia Internet.
4. Servicios que arranquen solos al encender: Caddy, Jellyfin, el DNS y cada proyecto.

## 3. Nombres en la red local

### Terminación recomendada

- **`.home.arpa`**: reservada oficialmente para redes domésticas (RFC 8375). Por ejemplo `cine.home.arpa` y
  `jellyfin.home.arpa`.
- **`.internal`**: también reservada para uso privado.
- **No usar**:
  - `.local` con un DNS normal, porque choca con mDNS;
  - dominios públicos inventados (`cine.com`), porque existen en Internet.

### Opciones para resolver los nombres

| Opción | Cómo | Ventajas | Limitaciones |
| --- | --- | --- | --- |
| **mDNS (`NOMBRE-PC.local`)** | Windows 10/11 anuncia su nombre en la red | Nada que configurar | Un solo nombre por equipo (no uno por servicio); Android/Android TV no siempre resuelven `.local` |
| **DNS local del router** | "DNS local" / "Host estático" en el router | Sin equipos extra | Depende del modelo; los routers de operador a menudo no lo tienen |
| **AdGuard Home o Pi-hole en el servidor** ⭐ | Registros locales (AdGuard: "DNS rewrites"; Pi-hole: "Local DNS Records") y el router reparte ese DNS por DHCP | Funciona en todos los dispositivos (TV incluida); permite comodín `*.home.arpa` → IP del servidor, así cada proyecto nuevo solo necesita su entrada en Caddy | Si el servidor se apaga, la red se queda sin DNS → poner un DNS secundario o volver al del router |
| **Archivo `hosts`** | Editar `hosts` en cada PC | Rápido para probar | Solo PCs; en Android/TV no (sin root) |

**Recomendado para el servidor multiproyecto:** AdGuard Home o Pi-hole con el comodín `*.home.arpa` apuntando al
servidor, más Caddy para repartir cada nombre a su servicio.

## 4. Caddy (servidor web y proxy inverso)

- Servidor web gratuito y de código abierto; un solo ejecutable para Windows, Linux y macOS.
- **https automático:** crea y renueva los certificados solo.
- **Sirve archivos estáticos:** la carpeta `dist` de `npm run build`, sin `npm run preview` en producción.
- **Proxy inverso:** pone https y un nombre delante de cada servicio (Jellyfin y otros proyectos) sin tocar su
  configuración.
- Se configura con un archivo de texto, el `Caddyfile`. Un bloque por servicio.

### Caddyfile de ejemplo (varios servicios)

```caddy
# Opciones globales (ver el apartado de certificados)
{
    # email tu-correo@ejemplo.com   # solo con la opción B (Let's Encrypt)
}

# Esta web (Jellyfin Web): archivos estáticos de `npm run build`
cine.home.arpa {
    tls internal
    root * C:/servicios/web-mov/dist
    encode zstd gzip

    # Aplicación de una sola página: cualquier ruta carga index.html
    try_files {path} /index.html
    file_server

    # PWA: el service worker y la página siempre en su última versión;
    # los archivos con hash, en caché para siempre.
    header /sw.js Cache-Control "no-cache"
    header /index.html Cache-Control "no-cache"
    header /assets/* Cache-Control "public, max-age=31536000, immutable"
}

# Jellyfin detrás de https (evita el contenido mixto)
jellyfin.home.arpa {
    tls internal
    reverse_proxy localhost:8096
}

# Otro proyecto que escucha en un puerto local
otro-proyecto.home.arpa {
    tls internal
    reverse_proxy localhost:3000
}
```

### Puesta en marcha (Windows)

1. Descargar Caddy desde la web oficial y dejarlo en una carpeta fija, por ejemplo `C:\servicios\caddy\`.
2. Probar con `caddy run` en la carpeta del `Caddyfile` y aplicar cambios con `caddy reload`.
3. Dejarlo como **servicio de Windows** que arranque solo (con `sc.exe` o WinSW, según la documentación oficial
   de Caddy).
4. Permitir los puertos 80 y 443 en el firewall, solo para la red privada.

Alternativa: el servidor con **Linux** (Debian/Ubuntu), donde Caddy se instala como servicio `systemd` desde su
repositorio oficial, o todos los servicios en **Docker** (Caddy, Jellyfin, AdGuard y los proyectos) con
`docker compose`. Decidirlo al preparar el servidor.

## 5. Certificados https

Como `*.home.arpa` no es un dominio público, ninguna autoridad de Internet emite certificados para él. Hay dos
caminos.

### Opción A: `tls internal`, la autoridad local de Caddy (gratis, 100 % local)

1. Caddy crea su propia autoridad de certificados (CA) y firma un certificado para cada nombre.
2. Se instala el certificado raíz de esa CA **una vez en cada dispositivo**:
   - **PC servidor:** `caddy trust`.
   - **Otros PCs con Windows:** importar `root.crt` en "Entidades de certificación raíz de confianza".
   - **Android:** copiar `root.crt` (en el servidor Windows: `%AppData%\Caddy\pki\authorities\local\root.crt`) y
     en Ajustes → Seguridad → Cifrado y credenciales → Instalar certificado → **Certificado de CA**. Chrome y
     Brave aceptan las CA instaladas por el usuario.
   - **Android TV:** suele ser difícil o imposible instalarlo; es la principal desventaja.
3. Guardar copia de seguridad de la carpeta de datos de Caddy. Si se pierde la CA, hay que reinstalar el
   certificado en todos los dispositivos.

### Opción B: dominio propio y Let's Encrypt validando por DNS (unos 10 € al año)

1. Comprar un dominio, por ejemplo `micasa.com`, en un proveedor con API de DNS (Cloudflare, por ejemplo).
2. Usar subdominios solo dentro de la red, como `cine.micasa.com` o `jellyfin.micasa.com`. En el DNS local
   (apartado 3) apuntan a la IP privada del servidor, y no hace falta publicarlos en Internet.
3. Caddy pide certificados reales a Let's Encrypt con el **desafío DNS-01**: demuestra que el dominio es tuyo
   creando un registro TXT por la API, **sin abrir ningún puerto a Internet**. Se puede pedir un comodín
   `*.micasa.com` para todos los proyectos.
4. Requiere un Caddy compilado con el módulo del proveedor DNS (`caddy-dns/<proveedor>`, con `xcaddy` o la
   página de descargas con módulos) y un token de API del proveedor. **El token es un secreto:** se guarda en
   una variable de entorno del servidor, nunca en el repositorio ni en el `Caddyfile` versionado.
5. Ventaja: ningún dispositivo instala nada, incluida la TV. Desventaja: coste anual y algo más de
   configuración.

**Recomendación:** empezar con A (gratis, rápido) y pasar a B si la TV u otros dispositivos lo necesitan.

## 6. Ajustes en Jellyfin y en esta app

- **Jellyfin:**
  - En Panel → Redes, añadir la IP del servidor (o `127.0.0.1` si Caddy corre en el mismo equipo) a
    **"Proxies conocidos"** (Known proxies), para que vea la IP real de los clientes.
  - No hace falta activar su https propio: lo pone Caddy.
- **Esta app:**
  - En "Cambiar servidor", añadir `https://jellyfin.home.arpa` (o el nombre elegido).
  - La lista de servidores recientes guarda cada dirección por separado: la antigua `http://IP:8096` se puede
    olvidar.
- **CORS:** la web (`cine.…`) y Jellyfin (`jellyfin.…`) son orígenes distintos, igual que ahora
  (`IP:4173` → `IP:8096`), que ya funciona. Comprobarlo de nuevo tras el cambio.
- **Variables de build:** `VITE_JELLYFIN_URL` (en `.env`, que no se versiona) puede apuntar a la nueva dirección
  https como sugerencia inicial.
- **Actualizar la web:** `npm run build` y copiar `dist` a la carpeta que sirve Caddy. La PWA toma la versión
  nueva al recargar, porque la navegación va primero a la red.

## 7. Seguridad

- Nada expuesto a Internet: sin reenvío de puertos en el router y firewall limitado a la red local.
- Si más adelante se quiere acceso desde fuera, usar una **VPN** (WireGuard o Tailscale) en lugar de abrir
  puertos.
- Tokens y claves (API de DNS, credenciales) solo en el servidor (variables de entorno o un archivo fuera del
  repositorio). Nunca en git.
- Mantener actualizados Caddy, Jellyfin y el sistema; hacer copias de seguridad de la configuración (Caddyfile,
  datos de Caddy, configuración de Jellyfin y del DNS).

## 8. Orden sugerido cuando se retome

1. Preparar el PC servidor: IP fija, sin suspensión, firewall y arranque automático.
2. DNS local (AdGuard Home o Pi-hole) con `*.home.arpa` → IP del servidor; configurar el router para repartirlo.
3. Caddy con `tls internal`: primero Jellyfin, luego esta web (`dist`) y después los demás proyectos.
4. Instalar el certificado raíz en PC y móvil; comprobar que la PWA se instala en el móvil.
5. En la app: servidor `https://jellyfin.home.arpa`; repasar la checklist de regresión (secciones 1, 6 y 10).
6. Si hace falta en la TV u otros dispositivos sin certificado: pasar a la opción B (dominio + DNS-01).
