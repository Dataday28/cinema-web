import { getTrickplayPosition } from '@jellyfin-cinema/core/jellyfin/trickplay';
import type { TrickplayInfo } from '@jellyfin-cinema/core/types/playback';
import { formatPlayerTime } from '@jellyfin-cinema/core/utils/time';
import { Image, StyleSheet, Text, View } from 'react-native';

/** Lo necesario para pedir y recortar las miniaturas de un vídeo. */
export interface SeekPreview {
    info: TrickplayInfo;
    /** URL del tile (sin token). */
    tileUrl: (tileIndex: number) => string;
    /** Cabeceras de la petición: el token va aquí. */
    headers: Record<string, string>;
}

interface Props {
    preview: SeekPreview;
    seconds: number;
    /** Ancho en pantalla de la miniatura. */
    width: number;
}

/**
 * Miniatura de la escena sobre la barra de progreso al arrastrar (V12.6h),
 * como `TrickplayPreview` de la web: se muestra la casilla del tile que toca,
 * desplazando la imagen completa del tile dentro de un marco con recorte.
 */
export function TrickplayPreview({ preview, seconds, width }: Props) {
    const { info } = preview;
    const height = Math.round((width * info.height) / info.width);
    const { tileIndex, row, column } = getTrickplayPosition(seconds, info);

    return (
        <View style={styles.box} pointerEvents="none">
            <View style={[styles.frame, { width: width + FRAME * 2, height: height + FRAME * 2 }]}>
                <Image
                    // Un tile por imagen: al cambiar de tile se carga el nuevo.
                    key={tileIndex}
                    source={{ uri: preview.tileUrl(tileIndex), headers: preview.headers }}
                    style={{
                        position: 'absolute',
                        width: width * info.tileWidth,
                        height: height * info.tileHeight,
                        left: -column * width,
                        top: -row * height,
                    }}
                    resizeMode="stretch"
                    fadeDuration={0}
                />
            </View>
            <Text style={styles.time}>{formatPlayerTime(seconds)}</Text>
        </View>
    );
}

/** Borde del marco (se suma al tamaño para no recortar la miniatura). */
const FRAME = 2;

const styles = StyleSheet.create({
    box: {
        alignItems: 'center',
        gap: 6,
    },
    frame: {
        overflow: 'hidden',
        borderRadius: 6,
        borderWidth: FRAME,
        borderColor: '#fff',
        backgroundColor: '#18181b',
    },
    time: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
        fontVariant: ['tabular-nums'],
        textShadowColor: 'rgba(0,0,0,0.8)',
        textShadowRadius: 4,
    },
});
