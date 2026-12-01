import { Pressable, StyleSheet, Text } from 'react-native';

import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    label: string;
    selected: boolean;
    onPress: () => void;
}

/** Opción de filtro (orden, visto, género). Foco visible con el mando. */
export function Chip({ label, selected, onPress }: Props) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={({ focused, pressed }) => [
                styles.chip,
                selected && styles.selected,
                ((SHOW_FOCUS && focused) || pressed) && styles.focused,
            ]}
        >
            <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    chip: {
        backgroundColor: '#27272a',
        borderColor: 'transparent',
        borderWidth: 2,
        borderRadius: 999,
        paddingHorizontal: 14,
        paddingVertical: 6,
    },
    selected: {
        backgroundColor: '#fff',
    },
    focused: {
        borderColor: '#38bdf8',
    },
    text: {
        color: '#e4e4e7',
        fontSize: tvFont(13),
        fontWeight: '600',
    },
    selectedText: {
        color: '#000',
    },
});
