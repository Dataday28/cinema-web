import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { useAllowPreferredFocus } from '../context/TvMenu';
import { SHOW_FOCUS } from '../theme/tv';

interface Props {
    label: string;
    onPress: () => void;
    /** `primary`: fondo blanco (acción principal). `secondary`: gris. */
    variant?: 'primary' | 'secondary';
    disabled?: boolean;
    loading?: boolean;
    hasTVPreferredFocus?: boolean;
    accessibilityLabel?: string;
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
}

/** Botón con borde de foco visible para el mando de la TV. */
export function FocusButton({
    label,
    onPress,
    variant = 'secondary',
    disabled = false,
    loading = false,
    hasTVPreferredFocus,
    accessibilityLabel,
    style,
    children,
}: Props) {
    const primary = variant === 'primary';
    const allowPreferredFocus = useAllowPreferredFocus();

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled || loading}
            // Solo en la TV: en el móvil enfocar el primer elemento desplazaba la lista (V12.6b).
            hasTVPreferredFocus={Platform.isTV && hasTVPreferredFocus && allowPreferredFocus}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? label}
            style={({ focused, pressed }) => [
                styles.button,
                primary ? styles.primary : styles.secondary,
                (disabled || loading) && styles.disabled,
                ((SHOW_FOCUS && focused) || pressed) && (primary ? styles.primaryFocused : styles.secondaryFocused),
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={primary ? '#000' : '#fff'} />
            ) : (
                children ?? <Text style={[styles.text, primary && styles.primaryText]}>{label}</Text>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        alignItems: 'center',
        justifyContent: 'center',
        borderColor: 'transparent',
        borderWidth: 3,
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    primary: {
        backgroundColor: '#fff',
    },
    secondary: {
        backgroundColor: '#27272a',
    },
    primaryFocused: {
        borderColor: '#38bdf8',
    },
    secondaryFocused: {
        borderColor: '#fff',
    },
    disabled: {
        opacity: 0.5,
    },
    text: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    primaryText: {
        color: '#000',
        fontWeight: '700',
    },
});
