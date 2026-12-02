import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { useAllowPreferredFocus } from '../context/TvMenu';

/** Campo de texto con borde visible al enfocarlo (con el mando no hay otra pista de dónde está el foco). */
export function Field({ ref, ...props }: TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>> }) {
    // No robar el foco al menú superior de la TV (V12.7b).
    const allowPreferredFocus = useAllowPreferredFocus();
    const [focused, setFocused] = useState(false);

    return (
        <TextInput
            ref={ref}
            placeholderTextColor="#71717a"
            {...props}
            hasTVPreferredFocus={props.hasTVPreferredFocus && allowPreferredFocus}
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
