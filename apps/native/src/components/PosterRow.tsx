import { FlatList, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { FocusRow } from './FocusRow';
import { LandscapeCard } from './LandscapeCard';
import { PosterCard } from './PosterCard';

interface Props {
    title: string;
    items: PosterItem[];
    onPress: (item: PosterItem) => void;
    resolvingKey?: string | null;
    /** Primera tarjeta con el foco inicial del mando (solo en la primera fila). */
    preferFirstFocus?: boolean;
    /** Tarjetas horizontales 16:9 ("Continuar viendo" en el móvil, V12.6d). */
    landscape?: boolean;
    /** Título y año bajo cada póster (por defecto sí). */
    showTitles?: boolean;
}

/** Ancho de tarjeta en filas: unas 3 por pantalla en el móvil vertical y unas 7 en la TV. */
export function useRowCardWidth(): number {
    const { width } = useWindowDimensions();

    return Platform.isTV ? Math.round(width / 7.5) : Math.round(Math.min(width, 600) / 3.4);
}

/** Tarjeta horizontal: algo más de una y media por pantalla en el móvil vertical. */
export function useLandscapeCardWidth(): number {
    const { width } = useWindowDimensions();

    return Math.round(Math.min(width, 600) * 0.62);
}

/** Fila con título y pósters en horizontal (Inicio, búsqueda). */
export function PosterRow({ title, items, onPress, resolvingKey, preferFirstFocus = false, landscape = false, showTitles = true }: Props) {
    const posterWidth = useRowCardWidth();
    const landscapeWidth = useLandscapeCardWidth();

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
                    renderItem={({ item, index }) =>
                        landscape ? (
                            <LandscapeCard
                                item={item}
                                width={landscapeWidth}
                                loading={resolvingKey === item.key}
                                onPress={onPress}
                            />
                        ) : (
                            <PosterCard
                                item={item}
                                width={posterWidth}
                                loading={resolvingKey === item.key}
                                onPress={onPress}
                                hasTVPreferredFocus={preferFirstFocus && index === 0}
                                showTitle={showTitles}
                            />
                        )
                    }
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
