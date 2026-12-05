import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    title: string;
    /** Modo de reproducción y motivo de la conversión (panel del botón de información). */
    details?: string;
    showTracks: boolean;
    onBack: () => void;
    onOpenTracks: () => void;
    /** Volver a empezar (solo la TV, V12.7h). */
    onRestart?: () => void;
}

/**
 * Cabecera del reproductor: flecha para salir, título y, a la derecha,
 * información de la reproducción y audio/subtítulos. Aparece con un toque o
 * una tecla del mando. Solo la flecha sale del reproductor; la información
 * (modo y motivo de la conversión) se abre con su botón.
 */
export function PlayerHeader({ title, details, showTracks, onBack, onOpenTracks, onRestart }: Props) {
    const [infoOpen, setInfoOpen] = useState(false);
    const infoLines = details ? details.split(' · ') : [];

    return (
        // TV (V12.7h): sin franja oscura detrás.
        <View style={[styles.header, Platform.isTV && styles.headerTv]}>
            <View style={styles.bar}>
                <Pressable
                    onPress={onBack}
                    accessibilityRole="button"
                    accessibilityLabel={`Salir de ${title}`}
                    hitSlop={8}
                    style={({ focused, pressed }) => [styles.button, ((SHOW_FOCUS && focused) || pressed) && styles.focused]}
                >
                    <Ionicons name="arrow-back" size={26} color="#fff" />
                </Pressable>

                <Text style={styles.title} numberOfLines={1}>
                    {title}
                </Text>

                {onRestart && (
                    <Pressable
                        onPress={onRestart}
                        accessibilityRole="button"
                        accessibilityLabel="Volver a empezar"
                        hitSlop={8}
                        style={({ focused, pressed }) => [styles.button, ((SHOW_FOCUS && focused) || pressed) && styles.focused]}
                    >
                        <Ionicons name="play-skip-back-outline" size={22} color="#fff" />
                    </Pressable>
                )}

                {infoLines.length > 0 && (
                    <Pressable
                        onPress={() => setInfoOpen((open) => !open)}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: infoOpen }}
                        accessibilityLabel="Información de la reproducción"
                        hitSlop={8}
                        style={({ focused, pressed }) => [
                            styles.button,
                            infoOpen && styles.buttonActive,
                            ((SHOW_FOCUS && focused) || pressed) && styles.focused,
                        ]}
                    >
                        <Ionicons name="information-circle-outline" size={24} color="#fff" />
                    </Pressable>
                )}

                {showTracks && (
                    <Pressable
                        onPress={onOpenTracks}
                        accessibilityRole="button"
                        accessibilityLabel="Audio y subtítulos"
                        hitSlop={8}
                        style={({ focused, pressed }) => [styles.button, ((SHOW_FOCUS && focused) || pressed) && styles.focused]}
                    >
                        <Ionicons name="chatbox-ellipses-outline" size={22} color="#fff" />
                    </Pressable>
                )}
            </View>

            {infoOpen && infoLines.length > 0 && (
                <View style={styles.info} accessibilityLiveRegion="polite">
                    <Text style={styles.infoTitle}>Reproducción</Text>
                    {infoLines.map((line) => (
                        <Text key={line} style={styles.infoLine}>
                            {line}
                        </Text>
                    ))}
                </View>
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
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    headerTv: {
        backgroundColor: 'transparent',
    },
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    title: {
        flex: 1,
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    button: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.55)',
        borderWidth: 2,
        borderColor: 'transparent',
    },
    buttonActive: {
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    focused: {
        borderColor: '#fff',
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    // Panel flotante bajo la cabecera, a la derecha (junto al botón); no
    // alarga la franja oscura de la cabecera.
    info: {
        position: 'absolute',
        // Relleno superior + botón (48) + separación.
        top: 16 + 48 + 10,
        right: 16,
        maxWidth: 420,
        gap: 4,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: 'rgba(24,24,27,0.92)',
    },
    infoTitle: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    infoLine: {
        color: '#fff',
        fontSize: tvFont(14),
    },
});
