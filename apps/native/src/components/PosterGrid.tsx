import { memo, useCallback, useImperativeHandle, useRef, type ComponentRef, type ReactElement, type Ref } from 'react';
import {
    FlatList,
    Platform,
    StyleSheet,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { useTvMenuScroll } from '../context/TvMenu';
import { TV_CARD_GAP, TV_TOP_MENU_HEIGHT, useContentWidth } from '../theme/tv';
import { PosterCard } from './PosterCard';
import { RaisedCell } from './RaisedCell';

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
    /** TV: la tarjeta recibió el foco (vista previa superior, V12.7c). */
    onFocusItem?: (item: PosterItem) => void;
    /**
     * TV: la cuadrícula va bajo la vista previa (V12.7c), que ya deja el hueco
     * del menú superior: sin ese margen arriba.
     */
    belowPreview?: boolean;
    /** Para volver arriba desde fuera (p. ej. al enfocar los filtros de la cabecera). */
    ref?: Ref<PosterGridHandle>;
}

export interface PosterGridHandle {
    scrollToTop: () => void;
}

const PADDING = 24;
const GAP = Platform.isTV ? TV_CARD_GAP : 14;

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
export function PosterGrid({
    items,
    onPress,
    resolvingKey,
    header,
    footer,
    onEndReached,
    onScroll,
    showTitles = true,
    onFocusItem,
    belowPreview = false,
    ref,
}: Props) {
    const { columns, cardWidth } = useGridLayout();
    const list = useRef<ComponentRef<typeof FlatList<PosterItem>>>(null);

    useImperativeHandle(ref, () => ({
        scrollToTop: () => list.current?.scrollToOffset({ offset: 0, animated: true }),
    }));

    // Bajo la vista previa (TV, V12.7c): la fila enfocada sube arriba del todo para
    // que no quede a medias. La cabecera (filtros) vuelve a verse al subir a ella.
    // Estables (con refs) para que las celdas memorizadas no se vuelvan a dibujar
    // cada vez que cambia la pantalla (p. ej. la vista previa al mover el foco):
    // con muchas filas cargadas, la TV se volvía lenta (V12.7c2).
    const latest = useRef({ onFocusItem, onPress, belowPreview, columns });
    latest.current = { onFocusItem, onPress, belowPreview, columns };
    const focusCard = useCallback((item: PosterItem, index: number) => {
        const current = latest.current;

        current.onFocusItem?.(item);

        if (!current.belowPreview) return;

        list.current?.scrollToIndex({
            index: Math.floor(index / current.columns),
            viewPosition: 0,
            viewOffset: 12,
            animated: true,
        });
    }, []);
    const pressCard = useCallback((item: PosterItem) => latest.current.onPress(item), []);
    const trackFocus = Boolean(onFocusItem || belowPreview);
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
            ref={list}
            // TV: sin despegar las filas fuera de pantalla; si no, la de arriba no se puede
            // enfocar y el primer "arriba" solo desplaza (V12.7c).
            removeClippedSubviews={Platform.isTV ? false : undefined}
            data={items}
            numColumns={columns}
            keyExtractor={(item) => item.key}
            ListHeaderComponent={header}
            ListFooterComponent={footer ?? undefined}
            onEndReached={onEndReached}
            onEndReachedThreshold={0.6}
            onScroll={handleScroll}
            // Fila aún sin medir: no se desplaza (Android ya muestra la tarjeta enfocada).
            onScrollToIndexFailed={() => {}}
            scrollEventThrottle={handleScroll ? 100 : undefined}
            // Bajo la vista previa, todo el alto de su contenedor (que ocupa lo que queda):
            // sin esto medía toda la pantalla y la última fila quedaba fuera (V12.7c2).
            // Con `flex: 1` medía 1 dp.
            style={belowPreview ? styles.fill : undefined}
            contentContainerStyle={[styles.content, belowPreview && styles.contentBelowPreview]}
            columnWrapperStyle={styles.columns}
            // TV: la fila con la tarjeta enfocada, por encima de las otras (V12.7i).
            CellRendererComponent={Platform.isTV ? RaisedCell : undefined}
            // TV: menos pantallas montadas fuera de la vista (por defecto, 21) y de
            // dos en dos filas, para que bajar rápido no bloquee el mando (V12.7c3).
            windowSize={Platform.isTV ? 5 : undefined}
            maxToRenderPerBatch={Platform.isTV ? columns * 2 : undefined}
            initialNumToRender={Platform.isTV ? columns * 3 : undefined}
            renderItem={({ item, index }) => (
                <GridCell
                    item={item}
                    index={index}
                    width={cardWidth}
                    loading={resolvingKey === item.key}
                    onPress={pressCard}
                    showTitle={showTitles}
                    onFocusCard={trackFocus ? focusCard : undefined}
                />
            )}
        />
    );
}

interface CellProps {
    item: PosterItem;
    index: number;
    width: number;
    loading: boolean;
    onPress: (item: PosterItem) => void;
    showTitle: boolean;
    onFocusCard?: (item: PosterItem, index: number) => void;
}

/** Tarjeta de la cuadrícula: solo se vuelve a dibujar si cambian sus datos. */
const GridCell = memo(function GridCell({ item, index, width, loading, onPress, showTitle, onFocusCard }: CellProps) {
    return (
        <PosterCard
            item={item}
            width={width}
            loading={loading}
            onPress={onPress}
            hasTVPreferredFocus={index === 0}
            showTitle={showTitle}
            onFocusItem={onFocusCard ? (focused) => onFocusCard(focused, index) : undefined}
        />
    );
});

const styles = StyleSheet.create({
    fill: {
        height: '100%',
    },
    content: {
        paddingHorizontal: PADDING,
        paddingVertical: 24,
        // TV: hueco para el menú superior, que va encima (V12.7b).
        paddingTop: 24 + TV_TOP_MENU_HEIGHT,
        gap: 18,
    },
    contentBelowPreview: {
        paddingTop: 8,
    },
    columns: {
        gap: GAP,
    },
});
