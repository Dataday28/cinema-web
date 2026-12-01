import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    title: string;
    /** Modo de reproducción y motivo de la conversión (línea pequeña bajo el título). */
    details?: string;
    showTracks: boolean;
    onBack: () => void;
    onOpenTracks: () => void;
}

/**
 * Cabecera del reproductor, como en la web: flecha y nombre para salir y,
 * a la derecha, audio y subtítulos. Aparece con un toque o una tecla del mando.
 */
export function PlayerHeader({ title, details, showTracks, onBack, onOpenTracks }: Props) {
    return (
        <View style={styles.header}>
            <Pressable
                onPress={onBack}
                accessibilityRole="button"
                accessibilityLabel={`Salir de ${title}`}
                style={({ focused, pressed }) => [styles.back, ((SHOW_FOCUS && focused) || pressed) && styles.focused]}
            >
                <Ionicons name="arrow-back" size={26} color="#fff" />
                <View style={styles.titles}>
                    <Text style={styles.title} numberOfLines={1}>
                        {title}
                    </Text>
                    {details ? (
                        <Text style={styles.details} numberOfLines={1}>
                            {details}
                        </Text>
                    ) : null}
                </View>
            </Pressable>

            {showTracks && (
                <Pressable
                    onPress={onOpenTracks}
                    accessibilityRole="button"
                    accessibilityLabel="Audio y subtítulos"
                    style={({ focused, pressed }) => [styles.tracks, ((SHOW_FOCUS && focused) || pressed) && styles.focused]}
                >
                    <Ionicons name="chatbox-ellipses-outline" size={22} color="#fff" />
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    back: {
        flexShrink: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 24,
        borderWidth: 2,
        borderColor: 'transparent',
    },
    titles: {
        flexShrink: 1,
    },
    title: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    details: {
        color: '#d4d4d8',
        fontSize: tvFont(12),
    },
    tracks: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.55)',
        borderWidth: 2,
        borderColor: 'transparent',
    },
    focused: {
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
});
