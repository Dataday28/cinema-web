import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';
import { BottomSheet } from './BottomSheet';

export interface FilterOption<T extends string> {
    value: T;
    label: string;
    /** Texto más corto para el botón (la lista usa siempre `label`). */
    shortLabel?: string;
}

interface Props<T extends string> {
    /** Título del panel ("Ordenar por", "Género"…). */
    title: string;
    value: T;
    options: FilterOption<T>[];
    onChange: (value: T) => void;
    /** Filtro distinto del de por defecto: el botón se resalta. */
    active?: boolean;
    /** Texto del botón mientras el filtro no está activo (p. ej. "Género"). */
    placeholder?: string;
    /** Icono delante del texto (p. ej. el de ordenar). */
    icon?: keyof typeof Ionicons.glyphMap;
    /** El botón recibió el foco (TV). */
    onFocus?: () => void;
}

/**
 * Filtro compacto (móvil V12.6e, TV V12.7c): un botón con la opción elegida y
 * una flecha que abre un panel con todas las opciones (en el móvil, abajo; en
 * la TV, una lista lateral a la derecha). Sustituye a las filas de chips, que
 * ocupaban media pantalla en Películas/Series.
 */
export function FilterSelect<T extends string>({
    title,
    value,
    options,
    onChange,
    active = false,
    placeholder,
    icon,
    onFocus,
}: Props<T>) {
    const [open, setOpen] = useState(false);
    const selected = options.find((option) => option.value === value);
    const buttonLabel = (!active && placeholder) || selected?.shortLabel || selected?.label || title;

    const choose = (next: T) => {
        setOpen(false);
        if (next !== value) onChange(next);
    };

    return (
        <>
            <Pressable
                onPress={() => setOpen(true)}
                onFocus={onFocus}
                accessibilityRole="button"
                accessibilityLabel={`${title}: ${selected?.label ?? ''}`}
                // TV (V12.7c): el foco rellena el botón de blanco (antes, un borde que la
                // fila recortaba arriba y abajo al agrandarlo); activo, solo borde blanco.
                style={({ pressed, focused }) => [
                    styles.button,
                    active && (Platform.isTV ? styles.buttonActiveTv : styles.buttonActive),
                    pressed && styles.pressed,
                    SHOW_FOCUS && focused && styles.buttonFocused,
                ]}
            >
                {({ focused }) => {
                    const dark = (SHOW_FOCUS && focused) || (active && !Platform.isTV);
                    const color = dark ? '#000' : '#e4e4e7';

                    return (
                        <>
                            {icon && <Ionicons name={icon} size={15} color={color} />}
                            <Text style={[styles.buttonText, dark && styles.buttonTextActive]} numberOfLines={1}>
                                {buttonLabel}
                            </Text>
                            <Ionicons name="chevron-down" size={14} color={color} />
                        </>
                    );
                }}
            </Pressable>

            {Platform.isTV ? (
                <SidePanel title={title} open={open} onClose={() => setOpen(false)}>
                    {options.map((option) => {
                        const isSelected = option.value === value;

                        return (
                            <Pressable
                                key={option.value}
                                onPress={() => choose(option.value)}
                                // El foco empieza en la opción elegida.
                                hasTVPreferredFocus={isSelected}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isSelected }}
                                style={({ focused }) => [styles.sideOption, focused && styles.sideOptionFocused]}
                            >
                                {({ focused }) => (
                                    <>
                                        <Text
                                            style={[
                                                styles.sideOptionText,
                                                isSelected && styles.optionTextSelected,
                                                focused && styles.sideOptionTextFocused,
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {option.label}
                                        </Text>
                                        {isSelected && (
                                            <Ionicons name="checkmark" size={20} color={focused ? '#000' : '#fff'} />
                                        )}
                                    </>
                                )}
                            </Pressable>
                        );
                    })}
                </SidePanel>
            ) : (
            <BottomSheet visible={open} onClose={() => setOpen(false)} title={title}>
                <ScrollView bounces={false} style={styles.list}>
                    {options.map((option) => {
                        const isSelected = option.value === value;

                        return (
                            <Pressable
                                key={option.value}
                                onPress={() => choose(option.value)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isSelected }}
                                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                            >
                                <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                                    {option.label}
                                </Text>
                                {isSelected && <Ionicons name="checkmark" size={22} color="#fff" />}
                            </Pressable>
                        );
                    })}
                </ScrollView>
            </BottomSheet>
            )}
        </>
    );
}

/** Lista lateral de la TV (V12.7c): ocupa el lado derecho; Atrás la cierra. */
function SidePanel({
    title,
    open,
    onClose,
    children,
}: {
    title: string;
    open: boolean;
    onClose: () => void;
    children: ReactNode;
}) {
    return (
        <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.sideBackdrop}>
                <Pressable style={styles.sideDismiss} onPress={onClose} focusable={false} accessible={false} />
                <View style={styles.side}>
                    <Text style={styles.sideTitle}>{title}</Text>
                    <ScrollView style={styles.list} contentContainerStyle={styles.sideList}>
                        {children}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        maxWidth: 220,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#3f3f46',
        backgroundColor: '#18181b',
    },
    buttonFocused: {
        borderColor: '#fff',
        backgroundColor: '#fff',
    },
    buttonActive: {
        borderColor: '#fff',
        backgroundColor: '#fff',
    },
    buttonActiveTv: {
        borderColor: '#fff',
    },
    pressed: {
        opacity: 0.7,
    },
    buttonText: {
        flexShrink: 1,
        color: '#e4e4e7',
        fontSize: tvFont(13),
        fontWeight: '600',
    },
    buttonTextActive: {
        color: '#000',
    },
    // Sin esto la lista larga (géneros) se sale por debajo del panel.
    list: {
        flexShrink: 1,
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 8,
        paddingVertical: 14,
        borderRadius: 10,
    },
    optionPressed: {
        backgroundColor: '#27272a',
    },
    optionText: {
        flex: 1,
        color: '#d4d4d8',
        fontSize: 16,
    },
    optionTextSelected: {
        color: '#fff',
        fontWeight: '700',
    },
    sideBackdrop: {
        flex: 1,
        flexDirection: 'row',
        backgroundColor: 'rgba(0,0,0,0.55)',
    },
    sideDismiss: {
        flex: 1,
    },
    side: {
        width: 340,
        paddingTop: 32,
        paddingHorizontal: 16,
        backgroundColor: '#18181b',
        borderLeftWidth: 1,
        borderLeftColor: 'rgba(255,255,255,0.08)',
    },
    sideTitle: {
        color: '#fff',
        fontSize: tvFont(18),
        fontWeight: '700',
        marginBottom: 12,
        paddingHorizontal: 12,
    },
    sideList: {
        gap: 4,
        paddingBottom: 32,
    },
    sideOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 8,
    },
    sideOptionFocused: {
        backgroundColor: '#fff',
    },
    sideOptionText: {
        flex: 1,
        color: '#d4d4d8',
        fontSize: tvFont(15),
    },
    sideOptionTextFocused: {
        color: '#000',
    },
});
