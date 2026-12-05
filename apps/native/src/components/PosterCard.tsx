import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { useAllowPreferredFocus } from '../context/TvMenu';
import { SHOW_FOCUS, TV_CARD_FOCUS_TRANSFORM, TV_CARD_SHADOW, TV_CARD_SHADOW_FOCUSED, tvFont } from '../theme/tv';

interface Props {
    item: PosterItem;
    width: number;
    onPress: (item: PosterItem) => void;
    hasTVPreferredFocus?: boolean;
    /** Se está preparando la reproducción (p. ej. buscando el episodio de una serie). */
    loading?: boolean;
    /** Título y año bajo el póster. Inicio solo los muestra en "Continuar viendo". */
    showTitle?: boolean;
    /** TV: la tarjeta recibió el foco (vista previa superior, V12.7c). */
    onFocusItem?: (item: PosterItem) => void;
}

/** Tarjeta 2:3 con póster, título y barra de progreso. Enfocable con el mando. */
export function PosterCard({
    item,
    width,
    onPress,
    hasTVPreferredFocus,
    loading = false,
    showTitle = true,
    onFocusItem,
}: Props) {
    const allowPreferredFocus = useAllowPreferredFocus();
    const [focused, setFocused] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);

    return (
        <Pressable
            onPress={() => onPress(item)}
            onFocus={() => {
                setFocused(true);
                onFocusItem?.(item);
            }}
            onBlur={() => setFocused(false)}
            // Solo en la TV: en el móvil enfocar el primer elemento desplazaba la lista (V12.6b).
            hasTVPreferredFocus={Platform.isTV && hasTVPreferredFocus && allowPreferredFocus}
            style={[styles.card, { width }, SHOW_FOCUS && focused && styles.cardFocused]}
            accessibilityRole="button"
            accessibilityLabel={item.subtitle ? `${item.title}, ${item.subtitle}` : item.title}
        >
            <View style={[styles.poster, SHOW_FOCUS && styles.posterTv, SHOW_FOCUS && focused && styles.posterFocused]}>
                {item.posterUrl && !imageFailed ? (
                    <Image
                        source={{ uri: item.posterUrl }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        // TV: decodifica al tamaño de la tarjeta, no al de la imagen (menos memoria
                        // con cientos de pósters en Películas, V12.7c3).
                        resizeMethod={Platform.isTV ? 'resize' : undefined}
                        onError={() => setImageFailed(true)}
                    />
                ) : (
                    <Text style={styles.placeholder} numberOfLines={3}>
                        {item.title}
                    </Text>
                )}

                {loading && (
                    <View style={styles.loading}>
                        <ActivityIndicator color="#fff" />
                    </View>
                )}

                {item.progress !== undefined && (
                    <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${item.progress * 100}%` }]} />
                    </View>
                )}
            </View>

            {/* Dos líneas con altura fija: casi todos los títulos se cortaban en una (V12.6a). */}
            {showTitle && (
                <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                </Text>
            )}
            {showTitle && item.subtitle && (
                <Text style={styles.subtitle} numberOfLines={1}>
                    {item.subtitle}
                </Text>
            )}
        </Pressable>
    );
}

const TITLE_LINE = tvFont(13) + 4;

const styles = StyleSheet.create({
    card: {
        gap: 4,
    },
    // Por encima de las vecinas de su fila (cuadrícula).
    cardFocused: {
        transform: TV_CARD_FOCUS_TRANSFORM,
        zIndex: 1,
    },
    poster: {
        aspectRatio: 2 / 3,
        backgroundColor: '#27272a',
        borderRadius: 10,
        borderWidth: 3,
        borderColor: 'transparent',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    // TV (V12.7i): sin borde ni redondeo, con elevación.
    posterTv: {
        borderRadius: 0,
        borderWidth: 0,
        overflow: 'visible',
        boxShadow: TV_CARD_SHADOW,
    },
    posterFocused: {
        boxShadow: TV_CARD_SHADOW_FOCUSED,
    },
    placeholder: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
        textAlign: 'center',
        padding: 8,
    },
    loading: {
        ...StyleSheet.absoluteFill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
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
        fontSize: tvFont(13),
        lineHeight: TITLE_LINE,
        height: TITLE_LINE * 2,
        fontWeight: '600',
    },
    subtitle: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
    },
});
