import type { ReactElement } from 'react';
import {
    FlatList,
    Platform,
    StyleSheet,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { useTvMenuScroll } from '../context/TvMenu';
import { TV_TOP_MENU_HEIGHT, useContentWidth } from '../theme/tv';
import { PosterCard } from './PosterCard';

interface Props {
    items: PosterItem[];
    onPress: (item: PosterItem) => void;
    resolvingKey?: string | null;
    /** Cabecera (título, filtros) que se desplaza con la cuadrícula. */
    header?: ReactElement;
    /** Pie: estado de carga, vacío o "Cargar más". */
    footer?: ReactElement | null;
    /** Cerca del final: cargar la página siguiente (carga infinita). */
    onEndReached?: () => void;
    /** Desplazamiento (p. ej. para detener el tráiler del hero, V12.6c). */
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    /** Título y año bajo cada póster (por defecto sí). */
    showTitles?: boolean;
}

const PADDING = 24;
const GAP = 14;

/**
 * Columnas y ancho de tarjeta de la cuadrícula (también para su esqueleto,
 * V12.6d). En la TV, 7 columnas en el ancho del contenido (V12.7a).
 */
export function useGridLayout(): { columns: number; cardWidth: number } {
    const width = useContentWidth();
    const columns = Platform.isTV ? 7 : Math.max(3, Math.floor(width / 150));

    return { columns, cardWidth: Math.floor((width - PADDING * 2 - GAP * (columns - 1)) / columns) };
}

/**
 * Cuadrícula de pósters (Películas, Series, Mi lista): 3 columnas en el móvil
 * vertical (como la web en móvil, V11.1), más en horizontal y 6 en la TV.
 * FlatList virtualiza: solo dibuja lo visible, aunque haya miles de títulos.
 */
export function PosterGrid({ items, onPress, resolvingKey, header, footer, onEndReached, onScroll, showTitles = true }: Props) {
    const { columns, cardWidth } = useGridLayout();
    // TV: avisa al menú superior de si la cuadrícula está arriba del todo (V12.7b).
    const tvMenuScroll = useTvMenuScroll();
    const handleScroll =
        onScroll || tvMenuScroll
            ? (event: NativeSyntheticEvent<NativeScrollEvent>) => {
                  onScroll?.(event);
                  tvMenuScroll?.(event);
              }
            : undefined;

    return (
        <FlatList
            // Cambiar el número de columnas exige montar la lista de nuevo.
            key={`grid-${columns}`}
            data={items}
            numColumns={columns}
            keyExtractor={(item) => item.key}
            ListHeaderComponent={header}
            ListFooterComponent={footer ?? undefined}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.6}
            onScroll={handleScroll}
            scrollEventThrottle={handleScroll ? 100 : undefined}
            contentContainerStyle={styles.content}
            columnWrapperStyle={styles.columns}
            renderItem={({ item, index }) => (
                <PosterCard
                    item={item}
                    width={cardWidth}
                    loading={resolvingKey === item.key}
                    onPress={onPress}
                    hasTVPreferredFocus={index === 0}
                    showTitle={showTitles}
                />
            )}
        />
    );
}

const styles = StyleSheet.create({
    content: {
        paddingHorizontal: PADDING,
        paddingVertical: 24,
        // TV: hueco para el menú superior, que va encima (V12.7b).
        paddingTop: 24 + TV_TOP_MENU_HEIGHT,
        gap: 18,
    },
    columns: {
        gap: GAP,
    },
});
