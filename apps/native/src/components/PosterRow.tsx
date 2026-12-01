import { FlatList, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { FocusRow } from './FocusRow';
import { PosterCard } from './PosterCard';

interface Props {
    title: string;
    items: PosterItem[];
    onPress: (item: PosterItem) => void;
    resolvingKey?: string | null;
    /** Primera tarjeta con el foco inicial del mando (solo en la primera fila). */
    preferFirstFocus?: boolean;
}

/** Ancho de tarjeta en filas: unas 3 por pantalla en el móvil vertical y unas 7 en la TV. */
export function useRowCardWidth(): number {
    const { width } = useWindowDimensions();

    return Platform.isTV ? Math.round(width / 7.5) : Math.round(Math.min(width, 600) / 3.4);
}

/** Fila con título y pósters en horizontal (Inicio, búsqueda). */
export function PosterRow({ title, items, onPress, resolvingKey, preferFirstFocus = false }: Props) {
    const cardWidth = useRowCardWidth();

    return (
        <View style={styles.row}>
            <Text style={styles.title}>{title}</Text>
            <FocusRow>
                <FlatList
                    horizontal
                    data={items}
                    keyExtractor={(item) => item.key}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                    renderItem={({ item, index }) => (
                        <PosterCard
                            item={item}
                            width={cardWidth}
                            loading={resolvingKey === item.key}
                            onPress={onPress}
                            hasTVPreferredFocus={preferFirstFocus && index === 0}
                        />
                    )}
                />
            </FocusRow>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        gap: 10,
    },
    title: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        paddingHorizontal: 24,
    },
    content: {
        gap: 14,
        paddingHorizontal: 24,
        // Margen para que la tarjeta enfocada (escalada) no se recorte.
        paddingVertical: 8,
    },
});
