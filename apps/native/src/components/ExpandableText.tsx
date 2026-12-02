import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { tvFont } from '../theme/tv';

interface Props {
    text: string;
    /** Líneas visibles mientras está plegado. */
    lines?: number;
    style?: StyleProp<TextStyle>;
}

/**
 * Texto plegado a unas líneas con "Más"/"Menos" (sinopsis de Detalles en el
 * móvil, V12.6f). El botón solo aparece si el texto no cabe: se mide con una
 * copia invisible del texto completo.
 */
export function ExpandableText({ text, lines = 3, style }: Props) {
    const [expanded, setExpanded] = useState(false);
    const [overflows, setOverflows] = useState(false);

    return (
        <View>
            <Text
                style={[style, styles.measure]}
                onTextLayout={(event) => setOverflows(event.nativeEvent.lines.length > lines)}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
            >
                {text}
            </Text>

            <Text style={style} numberOfLines={expanded ? undefined : lines}>
                {text}
            </Text>

            {overflows && (
                <Pressable
                    onPress={() => setExpanded((value) => !value)}
                    accessibilityRole="button"
                    accessibilityLabel={expanded ? 'Mostrar menos' : 'Mostrar sinopsis completa'}
                    hitSlop={8}
                    style={styles.toggle}
                >
                    <Text style={styles.toggleText}>{expanded ? 'Menos' : 'Más'}</Text>
                </Pressable>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    measure: {
        position: 'absolute',
        left: 0,
        right: 0,
        opacity: 0,
    },
    toggle: {
        alignSelf: 'flex-start',
        marginTop: 4,
    },
    toggleText: {
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '700',
    },
});
