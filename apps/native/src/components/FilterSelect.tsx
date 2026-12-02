import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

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
}

/**
 * Filtro compacto del móvil (V12.6e): un botón con la opción elegida y una
 * flecha que abre un panel inferior con todas las opciones. Sustituye a las
 * filas de chips, que ocupaban media pantalla en Películas/Series.
 */
export function FilterSelect<T extends string>({
    title,
    value,
    options,
    onChange,
    active = false,
    placeholder,
    icon,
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
                accessibilityRole="button"
                accessibilityLabel={`${title}: ${selected?.label ?? ''}`}
                style={({ pressed }) => [styles.button, active && styles.buttonActive, pressed && styles.pressed]}
            >
                {icon && <Ionicons name={icon} size={15} color={active ? '#000' : '#e4e4e7'} />}
                <Text style={[styles.buttonText, active && styles.buttonTextActive]} numberOfLines={1}>
                    {buttonLabel}
                </Text>
                <Ionicons name="chevron-down" size={14} color={active ? '#000' : '#e4e4e7'} />
            </Pressable>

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
        </>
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
    buttonActive: {
        borderColor: '#fff',
        backgroundColor: '#fff',
    },
    pressed: {
        opacity: 0.7,
    },
    buttonText: {
        flexShrink: 1,
        color: '#e4e4e7',
        fontSize: 13,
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
});
