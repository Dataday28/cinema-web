import { FlatList, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { useContentWidth } from '../theme/tv';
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

/** Margen lateral de las filas y separación entre tarjetas. */
const ROW_PADDING = 24;
const ROW_GAP = 14;

/**
 * Ancho de tarjeta para que quepan `visible` tarjetas en el ancho del
 * contenido (la última, a medias: indica que la fila sigue).
 */
function rowCardWidth(contentWidth: number, visible: number): number {
    return Math.floor((contentWidth - ROW_PADDING - ROW_GAP * Math.floor(visible)) / visible);
}

/** Ancho de tarjeta en filas: unas 3 por pantalla en el móvil vertical y 7 y media en la TV (V12.7a). */
export function useRowCardWidth(): number {
    const { width } = useWindowDimensions();
    const contentWidth = useContentWidth();

    return Platform.isTV ? rowCardWidth(contentWidth, 7.5) : Math.round(Math.min(width, 600) / 3.4);
}

/** Tarjeta horizontal: algo más de una y media en el móvil vertical y 3 y media en la TV. */
export function useLandscapeCardWidth(): number {
    const { width } = useWindowDimensions();
    const contentWidth = useContentWidth();

    return Platform.isTV ? rowCardWidth(contentWidth, 3.5) : Math.round(Math.min(width, 600) * 0.62);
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
                                hasTVPreferredFocus={preferFirstFocus && index === 0}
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
        gap: ROW_GAP,
        paddingHorizontal: ROW_PADDING,
        // Margen para que la tarjeta enfocada (escalada) no se recorte.
        paddingVertical: 8,
    },
});
