import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { PlayerHeader } from './PlayerHeader';
import { SeekBar } from './SeekBar';
import type { SeekPreview } from './TrickplayPreview';
import { SHOW_FOCUS } from '../theme/tv';

/** Qué control recibe el foco al aparecer en la TV. */
export type ControlsFocus = 'play' | 'seek';

interface Props {
    title: string;
    details?: string;
    showTracks: boolean;
    playing: boolean;
    position: number;
    duration: number;
    focusTarget: ControlsFocus;
    onBack: () => void;
    onOpenTracks: () => void;
    onTogglePlay: () => void;
    onSkip: (seconds: number) => void;
    onSeek: (seconds: number) => void;
    onInteraction: () => void;
    onSeekBarFocusChange: (focused: boolean) => void;
    /** Miniaturas de la barra (si el servidor las tiene). */
    seekPreview?: SeekPreview;
    /** TV: destino del salto con el mando, aún sin hacer (V12.7g). */
    scrubPosition?: number | null;
}

/**
 * Controles propios del reproductor (V12.5), en lugar de los de Media3: en la
 * TV se ve siempre qué está enfocado (borde blanco) y en el móvil se manejan
 * con toques. Arriba, salir y pistas; en el centro, -10 s, reproducir/pausa y
 * +10 s; abajo, la barra de progreso.
 */
export function PlayerControls({
    title,
    details,
    showTracks,
    playing,
    position,
    duration,
    focusTarget,
    onBack,
    onOpenTracks,
    onTogglePlay,
    onSkip,
    onSeek,
    onInteraction,
    onSeekBarFocusChange,
    seekPreview,
    scrubPosition,
}: Props) {
    return (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {/* Oscurece el vídeo para que se lean los controles; no recibe toques. */}
            <View style={[StyleSheet.absoluteFill, styles.dim]} pointerEvents="none" />

            <PlayerHeader
                title={title}
                details={details}
                showTracks={showTracks}
                onBack={onBack}
                onOpenTracks={onOpenTracks}
            />

            <View style={styles.center} pointerEvents="box-none">
                <ControlButton icon="replay-10" label="Retroceder 10 segundos" onPress={() => onSkip(-10)} />
                <ControlButton
                    icon={playing ? 'pause' : 'play-arrow'}
                    label={playing ? 'Pausar' : 'Reproducir'}
                    onPress={onTogglePlay}
                    large
                    hasTVPreferredFocus={Platform.isTV && focusTarget === 'play'}
                />
                <ControlButton icon="forward-10" label="Avanzar 10 segundos" onPress={() => onSkip(10)} />
            </View>

            <View style={styles.bottom} pointerEvents="box-none">
                <SeekBar
                    position={position}
                    duration={duration}
                    onSeek={onSeek}
                    onInteraction={onInteraction}
                    onPress={onTogglePlay}
                    onFocusChange={onSeekBarFocusChange}
                    hasTVPreferredFocus={Platform.isTV && focusTarget === 'seek'}
                    preview={seekPreview}
                    scrubPosition={scrubPosition}
                />
            </View>
        </View>
    );
}

interface ButtonProps {
    icon: ComponentProps<typeof MaterialIcons>['name'];
    label: string;
    onPress: () => void;
    large?: boolean;
    hasTVPreferredFocus?: boolean;
}

function ControlButton({ icon, label, onPress, large = false, hasTVPreferredFocus }: ButtonProps) {
    return (
        <Pressable
            onPress={onPress}
            hasTVPreferredFocus={hasTVPreferredFocus}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={({ focused, pressed }) => [
                styles.button,
                large && styles.buttonLarge,
                ((SHOW_FOCUS && focused) || pressed) && styles.buttonFocused,
            ]}
        >
            {({ focused, pressed }) => (
                <MaterialIcons name={icon} size={large ? 48 : 36} color={(SHOW_FOCUS && focused) || pressed ? '#000' : '#fff'} />
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    dim: {
        backgroundColor: 'rgba(0,0,0,0.35)',
    },
    center: {
        ...StyleSheet.absoluteFill,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 40,
    },
    button: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: 'transparent',
    },
    buttonLarge: {
        width: 84,
        height: 84,
        borderRadius: 42,
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    buttonFocused: {
        backgroundColor: '#fff',
        borderColor: '#38bdf8',
    },
    bottom: {
        position: 'absolute',
        left: 24,
        right: 24,
        bottom: 16,
    },
});
