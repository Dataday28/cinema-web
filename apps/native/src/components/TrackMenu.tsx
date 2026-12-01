import Ionicons from '@expo/vector-icons/Ionicons';
import type { AudioTrack, SubtitleTrack } from '@jellyfin-cinema/core/types/playback';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    visible: boolean;
    audioTracks: AudioTrack[];
    subtitleTracks: SubtitleTrack[];
    selectedAudioIndex?: number;
    /** undefined = subtítulos desactivados. */
    selectedSubtitleIndex?: number;
    onSelectAudio: (track: AudioTrack) => void;
    /** null = desactivar. */
    onSelectSubtitle: (track: SubtitleTrack | null) => void;
    onClose: () => void;
}

function audioLabel(track: AudioTrack): string {
    return track.title ?? [track.language, track.codec?.toUpperCase()].filter(Boolean).join(' · ') ?? `Pista ${track.index}`;
}

function subtitleLabel(track: SubtitleTrack): string {
    const base = track.title ?? [track.language, track.codec?.toUpperCase()].filter(Boolean).join(' · ');

    return base || `Subtítulo ${track.index}`;
}

/**
 * Menú propio de audio y subtítulos (V12.4b), como el de la web: lista todas
 * las pistas del archivo (de Jellyfin), no solo las que llegan al reproductor,
 * que con conversión es una sola.
 */
export function TrackMenu({
    visible,
    audioTracks,
    subtitleTracks,
    selectedAudioIndex,
    selectedSubtitleIndex,
    onSelectAudio,
    onSelectSubtitle,
    onClose,
}: Props) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
            <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar menú de pistas">
                <Pressable style={styles.panel} onPress={() => {}}>
                    <ScrollView contentContainerStyle={styles.content}>
                        <Text style={styles.section}>Audio</Text>
                        {audioTracks.length === 0 && <Text style={styles.empty}>Sin pistas de audio.</Text>}
                        {audioTracks.map((track, index) => (
                            <Option
                                key={`a-${track.index}`}
                                label={audioLabel(track)}
                                selected={track.index === selectedAudioIndex}
                                onPress={() => onSelectAudio(track)}
                                preferFocus={track.index === selectedAudioIndex || (selectedAudioIndex === undefined && index === 0)}
                            />
                        ))}

                        <Text style={[styles.section, styles.sectionGap]}>Subtítulos</Text>
                        <Option
                            label="Desactivados"
                            selected={selectedSubtitleIndex === undefined}
                            onPress={() => onSelectSubtitle(null)}
                        />
                        {subtitleTracks.map((track) => (
                            <Option
                                key={`s-${track.index}`}
                                label={`${subtitleLabel(track)}${track.isExternal ? ' (externo)' : ''}`}
                                selected={track.index === selectedSubtitleIndex}
                                onPress={() => onSelectSubtitle(track)}
                            />
                        ))}
                    </ScrollView>
                </Pressable>
            </Pressable>
        </Modal>
    );
}

function Option({
    label,
    selected,
    onPress,
    preferFocus = false,
}: {
    label: string;
    selected: boolean;
    onPress: () => void;
    preferFocus?: boolean;
}) {
    return (
        <Pressable
            onPress={onPress}
            hasTVPreferredFocus={preferFocus}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ focused, pressed }) => [styles.option, ((SHOW_FOCUS && focused) || pressed) && styles.optionFocused]}
        >
            {/* Solo la opción activa lleva la marca; las demás dejan el hueco para alinear. */}
            <View style={styles.check}>{selected && <Ionicons name="checkmark" size={18} color="#fff" />}</View>
            <Text style={[styles.optionText, selected && styles.optionSelected]} numberOfLines={2}>
                {label}
            </Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    panel: {
        width: '86%',
        maxWidth: 420,
        maxHeight: '90%',
        backgroundColor: '#18181b',
        borderRadius: 12,
        marginRight: 16,
    },
    content: {
        padding: 16,
        gap: 4,
    },
    section: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
        fontWeight: '700',
        textTransform: 'uppercase',
        marginBottom: 4,
    },
    sectionGap: {
        marginTop: 16,
    },
    empty: {
        color: '#71717a',
        fontSize: tvFont(14),
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: 'transparent',
        paddingHorizontal: 10,
        paddingVertical: 10,
    },
    optionFocused: {
        borderColor: '#fff',
        backgroundColor: '#27272a',
    },
    check: {
        width: 18,
        alignItems: 'center',
    },
    optionText: {
        color: '#d4d4d8',
        fontSize: 15,
        flex: 1,
    },
    optionSelected: {
        color: '#fff',
        fontWeight: '700',
    },
});
