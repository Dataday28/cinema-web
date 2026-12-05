import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { useAllowPreferredFocus } from '../context/TvMenu';
import { SHOW_FOCUS, TV_CARD_FOCUS_TRANSFORM, TV_CARD_SHADOW, TV_CARD_SHADOW_FOCUSED, tvFont } from '../theme/tv';

interface Props {
    item: PosterItem;
    width: number;
    onPress: (item: PosterItem) => void;
    /** Se está preparando la reproducción (p. ej. buscando el episodio de una serie). */
    loading?: boolean;
    hasTVPreferredFocus?: boolean;
    /** TV: la tarjeta recibió el foco (vista previa superior, V12.7c). */
    onFocusItem?: (item: PosterItem) => void;
}

/**
 * Imágenes horizontales a probar en orden: el episodio usa su propia captura;
 * películas y series, la miniatura (Thumb) y si no tiene, el fondo.
 */
function landscapeSources(item: PosterItem): string[] {
    const { media } = item;
    const candidates =
        media.type === 'episode' ? [media.image, media.landscape, media.backdrop] : [media.landscape, media.backdrop];

    return candidates.filter((url): url is string => Boolean(url));
}

/** "Quedan 45 min" a partir de la duración y el progreso. */
function remainingLabel(item: PosterItem): string | undefined {
    const { runtime } = item.media;

    if (!runtime || item.progress === undefined) return undefined;

    const minutes = Math.max(1, Math.round(runtime * (1 - item.progress)));

    return minutes >= 60
        ? `Quedan ${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
        : `Quedan ${minutes} min`;
}

/**
 * Tarjeta horizontal 16:9 de "Continuar viendo" (móvil V12.6d, TV V12.7a):
 * imagen de la escena, icono de reproducir, barra de progreso, título y cuánto
 * queda. Tocarla reproduce directamente, como en la web. En la TV, el foco la
 * agranda y se eleva (sombra y halo), como los pósters (V12.7i).
 */
export function LandscapeCard({ item, width, onPress, loading = false, hasTVPreferredFocus, onFocusItem }: Props) {
    const allowPreferredFocus = useAllowPreferredFocus();
    const [focused, setFocused] = useState(false);
    const sources = landscapeSources(item);
    const [sourceIndex, setSourceIndex] = useState(0);
    const source = sources[sourceIndex];
    const remaining = remainingLabel(item);
    const detail = [item.subtitle, remaining].filter(Boolean).join(' · ');

    return (
        <Pressable
            onPress={() => onPress(item)}
            onFocus={() => {
                setFocused(true);
                onFocusItem?.(item);
            }}
            onBlur={() => setFocused(false)}
            hasTVPreferredFocus={Platform.isTV && hasTVPreferredFocus && allowPreferredFocus}
            style={({ pressed }) => [
                styles.card,
                { width },
                pressed && !SHOW_FOCUS && styles.pressed,
                SHOW_FOCUS && focused && styles.cardFocused,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Reproducir ${item.title}${detail ? `, ${detail}` : ''}`}
        >
            <View style={[styles.image, SHOW_FOCUS && styles.imageTv, SHOW_FOCUS && focused && styles.imageFocused]}>
                {source ? (
                    <Image
                        key={source}
                        source={{ uri: source }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        onError={() => setSourceIndex((index) => index + 1)}
                    />
                ) : (
                    <Text style={styles.placeholder} numberOfLines={2}>
                        {item.title}
                    </Text>
                )}

                <View style={styles.playBadge}>
                    {loading ? (
                        <ActivityIndicator color="#fff" size="small" />
                    ) : (
                        <Ionicons name="play" size={18} color="#fff" style={styles.playIcon} />
                    )}
                </View>

                {item.progress !== undefined && (
                    <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${item.progress * 100}%` }]} />
                    </View>
                )}
            </View>

            <Text style={styles.title} numberOfLines={1}>
                {item.title}
            </Text>
            {detail.length > 0 && (
                <Text style={styles.subtitle} numberOfLines={1}>
                    {detail}
                </Text>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        gap: 4,
    },
    pressed: {
        opacity: 0.7,
    },
    cardFocused: {
        transform: TV_CARD_FOCUS_TRANSFORM,
    },
    image: {
        aspectRatio: 16 / 9,
        backgroundColor: '#27272a',
        borderRadius: 10,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    // TV (V12.7i): sin borde ni redondeo, con elevación (como los pósters).
    imageTv: {
        borderRadius: 0,
        overflow: 'visible',
        boxShadow: TV_CARD_SHADOW,
    },
    imageFocused: {
        boxShadow: TV_CARD_SHADOW_FOCUSED,
    },
    placeholder: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
        textAlign: 'center',
        padding: 8,
    },
    playBadge: {
        position: 'absolute',
        left: 10,
        bottom: 12,
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.7)',
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    playIcon: {
        // El triángulo parece descentrado si no se desplaza un poco.
        marginLeft: 2,
    },
    progressTrack: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 4,
        backgroundColor: 'rgba(255,255,255,0.25)',
    },
    progressFill: {
        height: 4,
        backgroundColor: '#ef4444',
    },
    title: {
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
    },
});
