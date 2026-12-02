import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

interface Props {
    value: string;
    onChangeText: (text: string) => void;
    placeholder?: string;
    autoFocus?: boolean;
}

/**
 * Caja de búsqueda del móvil (V12.6g): redondeada, con lupa delante y una "x"
 * para borrar lo escrito (vuelve a poner el foco para seguir escribiendo).
 */
export function SearchBar({ value, onChangeText, placeholder, autoFocus }: Props) {
    const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
    const [focused, setFocused] = useState(false);

    return (
        <View style={[styles.box, focused && styles.boxFocused]}>
            <Ionicons name="search" size={20} color="#a1a1aa" />
            <TextInput
                ref={inputRef}
                value={value}
                onChangeText={onChangeText}
                placeholder={placeholder}
                placeholderTextColor="#71717a"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                autoFocus={autoFocus}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                style={styles.input}
            />
            {value.length > 0 && (
                <Pressable
                    onPress={() => {
                        onChangeText('');
                        inputRef.current?.focus();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Borrar búsqueda"
                    hitSlop={10}
                >
                    <Ionicons name="close-circle" size={20} color="#a1a1aa" />
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: '#27272a',
        backgroundColor: '#18181b',
    },
    boxFocused: {
        borderColor: '#52525b',
    },
    input: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        paddingVertical: 12,
    },
});
