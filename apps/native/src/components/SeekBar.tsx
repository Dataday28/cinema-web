import { formatPlayerTime } from '@jellyfin-cinema/core/utils/time';
import { useEffect, useRef, useState } from 'react';
import {
    findNodeHandle,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
    type GestureResponderEvent,
    type HostInstance,
} from 'react-native';

import { tvFont } from '../theme/tv';
import { TrickplayPreview, type SeekPreview } from './TrickplayPreview';

interface Props {
    position: number;
    duration: number;
    /** Móvil: al soltar el dedo. */
    onSeek: (seconds: number) => void;
    /** Mientras se arrastra (para no ocultar los controles). */
    onInteraction: () => void;
    /** TV: Aceptar sobre la barra (reproducir/pausa). */
    onPress?: () => void;
    onFocusChange?: (focused: boolean) => void;
    hasTVPreferredFocus?: boolean;
    /** Miniaturas de la escena al arrastrar en el móvil (V12.6h). */
    preview?: SeekPreview;
    /** TV: destino del salto con el mando (V12.7g): la barra lo muestra con su miniatura. */
    scrubPosition?: number | null;
}

/**
 * Barra de progreso de los controles propios (V12.5). En el móvil se toca o
 * se arrastra; en la TV recibe el foco y el reproductor salta con
 * izquierda/derecha (lo gestiona `PlayerScreen` con las teclas del mando).
 */
export function SeekBar({
    position,
    duration,
    onSeek,
    onInteraction,
    onPress,
    onFocusChange,
    hasTVPreferredFocus,
    preview,
    scrubPosition = null,
}: Props) {
    const [scrub, setScrub] = useState<number | null>(null);
    const [focused, setFocused] = useState(false);
    const widthRef = useRef(1);
    // TV: izquierda/derecha no deben sacar el foco de la barra (Android lo mueve
    // al pulsar y el salto se hace al soltar): apuntan a la propia barra.
    const pressableRef = useRef<HostInstance>(null);
    const [selfHandle, setSelfHandle] = useState<number | undefined>(undefined);

    useEffect(() => {
        if (!Platform.isTV) return;

        setSelfHandle(findNodeHandle(pressableRef.current) ?? undefined);
    }, []);

    const shown = scrub ?? scrubPosition ?? position;
    const fraction = duration > 0 ? Math.min(1, Math.max(0, shown / duration)) : 0;

    const toSeconds = (event: GestureResponderEvent) =>
        Math.min(1, Math.max(0, event.nativeEvent.locationX / widthRef.current)) * duration;

    const track = (
        <View
            style={styles.touchArea}
            onLayout={(event) => {
                widthRef.current = Math.max(1, event.nativeEvent.layout.width);
            }}
            // Móvil: tocar o arrastrar; el salto se hace al soltar.
            onStartShouldSetResponder={() => !Platform.isTV && duration > 0}
            onMoveShouldSetResponder={() => !Platform.isTV && duration > 0}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(event) => {
                setScrub(toSeconds(event));
                onInteraction();
            }}
            onResponderMove={(event) => {
                setScrub(toSeconds(event));
                onInteraction();
            }}
            onResponderRelease={(event) => {
                onSeek(toSeconds(event));
                setScrub(null);
            }}
            onResponderTerminate={() => setScrub(null)}
            pointerEvents={Platform.isTV ? 'none' : 'auto'}
        >
            <View style={[styles.track, focused && styles.trackFocused]}>
                <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
            </View>
            {/* TV (V12.7h2): el punto solo aparece al adelantar o atrasar, más pequeño. */}
            {(!Platform.isTV || scrubPosition !== null) && (
                <View
                    style={[
                        styles.thumb,
                        Platform.isTV ? styles.thumbTv : focused && styles.thumbFocused,
                        { left: `${fraction * 100}%` },
                    ]}
                    pointerEvents="none"
                />
            )}
        </View>
    );

    // Miniatura sobre el punto de destino, sin salirse de la barra: en el móvil
    // al arrastrar; en la TV al saltar con el mando (V12.7g).
    const barWidth = widthRef.current;
    const previewWidth = Math.min(Platform.isTV ? TV_PREVIEW_WIDTH : PREVIEW_WIDTH, barWidth);
    const previewSeconds = Platform.isTV ? scrubPosition : scrub;
    const previewLeft = Math.min(Math.max(fraction * barWidth - previewWidth / 2, 0), barWidth - previewWidth);

    const previewNode = preview && previewSeconds !== null && barWidth > 1 && (
        <View style={[styles.preview, { left: previewLeft }]} pointerEvents="none">
            <TrickplayPreview preview={preview} seconds={previewSeconds} width={previewWidth} />
        </View>
    );
    const elapsed = <Text style={styles.time}>{formatPlayerTime(shown)}</Text>;
    const remaining = (
        <Text style={[styles.time, styles.timeMuted]}>-{formatPlayerTime(Math.max(0, duration - shown))}</Text>
    );

    // TV (V12.7h): una fila con los tiempos a los lados de la barra.
    if (Platform.isTV) {
        return (
            <View style={styles.tvRow}>
                {elapsed}
                <View style={styles.tvTrack}>
                    {previewNode}
                    <Pressable
                        ref={pressableRef}
                        nextFocusLeft={selfHandle}
                        nextFocusRight={selfHandle}
                        onPress={onPress}
                        hasTVPreferredFocus={hasTVPreferredFocus}
                        accessibilityRole="adjustable"
                        accessibilityLabel="Barra de progreso"
                        onFocus={() => {
                            setFocused(true);
                            onFocusChange?.(true);
                        }}
                        onBlur={() => {
                            setFocused(false);
                            onFocusChange?.(false);
                        }}
                    >
                        {track}
                    </Pressable>
                </View>
                {remaining}
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {previewNode}
            {track}
            <View style={styles.times}>
                {elapsed}
                {remaining}
            </View>
        </View>
    );
}

const THUMB = 16;
/** Punto de la TV al saltar: más pequeño que el enfocado de antes (25,6). */
const THUMB_TV = 18;
/** Ancho de la miniatura en el móvil. */
const PREVIEW_WIDTH = 200;
/** En la TV, algo más grande: se ve desde el sofá. */
const TV_PREVIEW_WIDTH = 240;
const TOUCH_HEIGHT = 32;

const styles = StyleSheet.create({
    container: {
        gap: 4,
    },
    tvRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    tvTrack: {
        flex: 1,
    },
    preview: {
        position: 'absolute',
        bottom: '100%',
        marginBottom: 8,
    },
    touchArea: {
        height: TOUCH_HEIGHT,
        justifyContent: 'center',
    },
    track: {
        height: 4,
        borderRadius: 2,
        backgroundColor: 'rgba(255,255,255,0.3)',
        overflow: 'hidden',
    },
    trackFocused: {
        height: 8,
        borderRadius: 4,
    },
    fill: {
        height: '100%',
        backgroundColor: '#fff',
    },
    thumb: {
        position: 'absolute',
        top: (TOUCH_HEIGHT - THUMB) / 2,
        width: THUMB,
        height: THUMB,
        marginLeft: -THUMB / 2,
        borderRadius: THUMB / 2,
        backgroundColor: '#fff',
    },
    thumbTv: {
        top: (TOUCH_HEIGHT - THUMB_TV) / 2,
        width: THUMB_TV,
        height: THUMB_TV,
        marginLeft: -THUMB_TV / 2,
        borderRadius: THUMB_TV / 2,
    },
    thumbFocused: {
        top: (TOUCH_HEIGHT - THUMB * 1.6) / 2,
        width: THUMB * 1.6,
        height: THUMB * 1.6,
        marginLeft: (-THUMB * 1.6) / 2,
        borderRadius: (THUMB * 1.6) / 2,
    },
    times: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    time: {
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    timeMuted: {
        color: '#d4d4d8',
    },
});
