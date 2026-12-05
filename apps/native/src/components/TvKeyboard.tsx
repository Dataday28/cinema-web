import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TVFocusGuideView, View } from 'react-native';

import { useAllowPreferredFocus } from '../context/TvMenu';

/** Letras y números en filas de seis: seis filas completas (V12.7f3, sin la ñ). */
const KEYS = 'abcdefghijklmnopqrstuvwxyz1234567890'.split('');
const COLUMNS = 6;
const KEY_SIZE = 30;
const KEY_GAP = 4;

/** Ancho del teclado: seis teclas y sus separaciones. */
export const TV_KEYBOARD_WIDTH = COLUMNS * KEY_SIZE + (COLUMNS - 1) * KEY_GAP;

interface Props {
    value: string;
    onChange: (value: string) => void;
    hasTVPreferredFocus?: boolean;
}

/**
 * Teclado en pantalla de la TV (V12.7f): se maneja con el mando sin abrir el
 * del sistema (V12.7f2: compacto). Cuadrícula exacta de seis columnas: arriba
 * Espacio, Borrar (la última letra) y Borrar todo (iconos, dos teclas cada
 * uno); debajo las letras y los números. Lo escrito se muestra fuera, sobre
 * los resultados. Recuerda la última tecla al volver a él (`TVFocusGuideView autoFocus`).
 */
export function TvKeyboard({ value, onChange, hasTVPreferredFocus = false }: Props) {
    const allowPreferredFocus = useAllowPreferredFocus();
    const rows: string[][] = [];

    for (let index = 0; index < KEYS.length; index += COLUMNS) {
        rows.push(KEYS.slice(index, index + COLUMNS));
    }

    const type = (text: string) => onChange(value + text);

    return (
        <View style={styles.container}>
            <TVFocusGuideView autoFocus style={styles.keys}>
                <View style={styles.row}>
                    <Key
                        label="Espacio"
                        span={2}
                        icon={(color) => <MaterialCommunityIcons name="keyboard-space" size={22} color={color} />}
                        onPress={() => type(' ')}
                    />
                    <Key
                        label="Borrar"
                        span={2}
                        icon={(color) => <Ionicons name="backspace-outline" size={18} color={color} />}
                        onPress={() => onChange(value.slice(0, -1))}
                    />
                    <Key
                        label="Borrar todo"
                        span={2}
                        icon={(color) => <Ionicons name="trash-outline" size={18} color={color} />}
                        onPress={() => onChange('')}
                    />
                </View>
                {rows.map((row, rowIndex) => (
                    <View key={rowIndex} style={styles.row}>
                        {row.map((key, keyIndex) => (
                            <Key
                                key={key}
                                text={key}
                                onPress={() => type(key)}
                                hasTVPreferredFocus={
                                    hasTVPreferredFocus && allowPreferredFocus && rowIndex === 0 && keyIndex === 0
                                }
                            />
                        ))}
                    </View>
                ))}
            </TVFocusGuideView>
        </View>
    );
}

interface KeyProps {
    text?: string;
    /** Icono en lugar de texto, con el color que toca (negro con el foco). */
    icon?: (color: string) => ReactNode;
    /** Nombre para accesibilidad (por defecto, el texto). */
    label?: string;
    /** Teclas que ocupa (Espacio, Borrar, Borrar todo). */
    span?: number;
    onPress: () => void;
    hasTVPreferredFocus?: boolean;
}

/** Tecla: gris oscura; con el foco, blanca con el texto negro (como los botones de la TV). */
function Key({ text, icon, label, span = 1, onPress, hasTVPreferredFocus }: KeyProps) {
    const [focused, setFocused] = useState(false);
    const color = focused ? '#000' : '#fff';

    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            hasTVPreferredFocus={hasTVPreferredFocus}
            accessibilityRole="button"
            accessibilityLabel={label ?? text}
            style={[styles.key, { width: span * KEY_SIZE + (span - 1) * KEY_GAP }, focused && styles.keyFocused]}
        >
            {icon ? icon(color) : <Text style={[styles.keyText, { color }]}>{text}</Text>}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        width: TV_KEYBOARD_WIDTH,
    },
    keys: {
        gap: KEY_GAP,
    },
    row: {
        flexDirection: 'row',
        gap: KEY_GAP,
    },
    key: {
        height: KEY_SIZE,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 6,
        backgroundColor: '#27272a',
    },
    keyFocused: {
        backgroundColor: '#fff',
        transform: [{ scale: 1.08 }],
    },
    keyText: {
        fontSize: 15,
        fontWeight: '600',
    },
});
