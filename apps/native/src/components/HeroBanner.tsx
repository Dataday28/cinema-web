import Ionicons from '@expo/vector-icons/Ionicons';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { Image, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { FocusButton } from './FocusButton';
import { tvFont } from '../theme/tv';

interface Props {
    item: MediaItem;
    onPlay: () => void;
    onDetails: () => void;
    /** Resolviendo qué reproducir. */
    loading?: boolean;
}

/**
 * Destacado de Inicio (V12.3c): versión sencilla del Hero de la web (imagen de
 * fondo, título, sinopsis, Reproducir y Más información). Sin carrusel ni
 * tráiler por ahora.
 */
export function HeroBanner({ item, onPlay, onDetails, loading = false }: Props) {
    const { width } = useWindowDimensions();
    const height = Platform.isTV ? Math.round(width * 0.38) : Math.round(width * 0.75);

    return (
        <View style={[styles.hero, { height }]}>
            {item.backdrop && <Image source={{ uri: item.backdrop }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
            <View style={styles.shade} />

            <View style={styles.content}>
                <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                </Text>
                {item.description && (
                    <Text style={styles.description} numberOfLines={Platform.isTV ? 3 : 2}>
                        {item.description}
                    </Text>
                )}

                <View style={styles.actions}>
                    <FocusButton label="Reproducir" variant="primary" onPress={onPlay} loading={loading} hasTVPreferredFocus>
                        <View style={styles.buttonContent}>
                            <Ionicons name="play" size={18} color="#000" />
                            <Text style={styles.playText}>Reproducir</Text>
                        </View>
                    </FocusButton>
                    <FocusButton label="Más información" onPress={onDetails}>
                        <View style={styles.buttonContent}>
                            <Ionicons name="information-circle-outline" size={18} color="#fff" />
                            <Text style={styles.infoText}>Más información</Text>
                        </View>
                    </FocusButton>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    hero: {
        width: '100%',
        justifyContent: 'flex-end',
        backgroundColor: '#18181b',
    },
    shade: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    content: {
        gap: 8,
        paddingHorizontal: 24,
        paddingBottom: 20,
        maxWidth: 720,
    },
    title: {
        color: '#fff',
        fontSize: 26,
        fontWeight: '800',
    },
    description: {
        color: '#e4e4e7',
        fontSize: tvFont(14),
    },
    actions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 6,
    },
    buttonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    playText: {
        color: '#000',
        fontSize: 15,
        fontWeight: '700',
    },
    infoText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
});
