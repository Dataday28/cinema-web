import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest, WebViewHttpErrorEvent } from 'react-native-webview/lib/WebViewTypes';

/**
 * Origen con el que se carga la página del reproductor. YouTube exige que el
 * reproductor insertado se identifique (sin origen/Referer devuelve un error de
 * configuración); en apps se usa el identificador de la aplicación.
 */
const PLAYER_ORIGIN = 'https://com.jellyfincinema.app';

/** Sin "reproduciendo" en este tiempo se da por fallido (como la web). */
const PLAYBACK_TIMEOUT_MS = 12000;

interface Props {
    /** Id de YouTube ya validado (`getYouTubeVideoId` de `core`). */
    videoId: string;
    muted: boolean;
    onReady: () => void;
    onEnded: () => void;
    onError: () => void;
    /** Cargando más vídeo (YouTube pinta su rueda encima): mejor ocultarlo. */
    onBuffering?: (buffering: boolean) => void;
}

/**
 * Página mínima con la IFrame API de YouTube, como `YouTubePreview` de la web:
 * sin controles, con avisos de "reproduciendo", "terminado" y "error" hacia
 * React Native. El volumen se cambia sin recargar el vídeo.
 */
function playerHtml(videoId: string, muted: boolean): string {
    const config = JSON.stringify({ videoId, muted, origin: PLAYER_ORIGIN });

    return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000}#player{position:absolute;top:0;left:0;width:100%;height:100%}</style>
</head><body>
<div id="player"></div>
<script>
var config = ${config};
var player = null;
function send(type) { window.ReactNativeWebView.postMessage(type); }
function setMuted(value) {
    if (!player) { config.muted = value; return; }
    if (value) { player.mute(); } else { player.setVolume(70); player.unMute(); }
}
window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('player', {
        width: '100%',
        height: '100%',
        videoId: config.videoId,
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, enablejsapi: 1, origin: config.origin },
        events: {
            onReady: function (event) {
                event.target.setVolume(70);
                if (config.muted) { event.target.mute(); }
                event.target.playVideo();
            },
            onStateChange: function (event) {
                if (event.data === 1) send('playing');
                if (event.data === 3) send('buffering');
                if (event.data === 0) send('ended');
            },
            onError: function () { send('error'); }
        }
    });
};
</script>
<script src="https://www.youtube.com/iframe_api" onerror="send('error')"></script>
</body></html>`;
}

/** Solo la propia página del reproductor; nada de abrir YouTube dentro de la app. */
function allowNavigation(request: ShouldStartLoadRequest): boolean {
    return request.isTopFrame === false || request.url.startsWith(PLAYER_ORIGIN) || request.url === 'about:blank';
}

export function YouTubeTrailer({ videoId, muted, onReady, onEnded, onError, onBuffering }: Props) {
    // `WebView<object>`: con el genérico por defecto (`undefined`) sus tipos
    // dejan las props en `never` con TypeScript estricto.
    const webViewRef = useRef<WebView<object>>(null);
    // Se lee al montar: los cambios de sonido van por `setMuted`, sin recargar.
    const initialMuted = useRef(muted).current;
    const started = useRef(false);
    const failed = useRef(false);
    const callbacks = useRef({ onReady, onEnded, onError, onBuffering });

    useEffect(() => {
        callbacks.current = { onReady, onEnded, onError, onBuffering };
    });

    const fail = () => {
        if (failed.current) return;

        failed.current = true;
        callbacks.current.onError();
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            if (!started.current) fail();
        }, PLAYBACK_TIMEOUT_MS);

        return () => clearTimeout(timer);
    }, [videoId]);

    useEffect(() => {
        webViewRef.current?.injectJavaScript(`window.setMuted && setMuted(${muted ? 'true' : 'false'}); true;`);
    }, [muted]);

    const handleMessage = (event: WebViewMessageEvent) => {
        switch (event.nativeEvent.data) {
            case 'playing':
                callbacks.current.onBuffering?.(false);

                if (!started.current) {
                    started.current = true;
                    callbacks.current.onReady();
                }
                break;
            case 'buffering':
                callbacks.current.onBuffering?.(true);
                break;
            case 'ended':
                callbacks.current.onEnded();
                break;
            case 'error':
                // Como la web: un error cuenta aunque ya hubiera empezado.
                fail();
                break;
        }
    };

    return (
        <WebView<object>
            ref={webViewRef}
            source={{ html: playerHtml(videoId, initialMuted), baseUrl: PLAYER_ORIGIN }}
            originWhitelist={['https://*', 'about:blank']}
            onShouldStartLoadWithRequest={allowNavigation}
            onMessage={handleMessage}
            onError={fail}
            // El proceso del WebView murió (p. ej. sin memoria): quitar el tráiler y dejar la imagen.
            onRenderProcessGone={fail}
            onHttpError={(event: WebViewHttpErrorEvent) => {
                // Solo la página principal; los recursos de YouTube van aparte.
                if (event.nativeEvent.url.startsWith(PLAYER_ORIGIN)) fail();
            }}
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback
            allowsFullscreenVideo={false}
            setSupportMultipleWindows={false}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
            androidLayerType="hardware"
            style={styles.webView}
            containerStyle={styles.webView}
        />
    );
}

const styles = StyleSheet.create({
    webView: {
        flex: 1,
        backgroundColor: 'transparent',
    },
});
