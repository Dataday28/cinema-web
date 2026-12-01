import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

/** Campo de texto con borde visible al enfocarlo (con el mando no hay otra pista de dónde está el foco). */
export function Field(props: TextInputProps) {
    const [focused, setFocused] = useState(false);

    return (
        <TextInput
            placeholderTextColor="#71717a"
            {...props}
            onFocus={(event) => {
                setFocused(true);
                props.onFocus?.(event);
            }}
            onBlur={(event) => {
                setFocused(false);
                props.onBlur?.(event);
            }}
            style={[styles.input, focused && styles.inputFocused, props.style]}
        />
    );
}

const styles = StyleSheet.create({
    input: {
        backgroundColor: '#18181b',
        borderColor: '#3f3f46',
        borderWidth: 1,
        borderRadius: 8,
        color: '#fff',
        fontSize: 16,
        paddingHorizontal: 14,
        paddingVertical: 10,
    },
    inputFocused: {
        borderColor: '#fff',
        borderWidth: 2,
    },
});
