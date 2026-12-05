import { useRef, type ComponentRef } from 'react';
import { FlatList, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { PosterItem } from '../jellyfin/library';
import { TV_CARD_GAP, useContentWidth } from '../theme/tv';
import { FocusRow } from './FocusRow';
import { LandscapeCard } from './LandscapeCard';
import { PosterCard } from './PosterCard';
import { RaisedCell } from './RaisedCell';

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
    /** TV: la tarjeta recibió el foco (vista previa superior, V12.7c). */
    onFocusItem?: (item: PosterItem) => void;
}

/** Margen lateral de las filas y separación entre tarjetas. */
const ROW_PADDING = 24;
const ROW_GAP = Platform.isTV ? TV_CARD_GAP : 14;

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
export function PosterRow({
    title,
    items,
    onPress,
    resolvingKey,
    preferFirstFocus = false,
    landscape = false,
    showTitles = true,
    onFocusItem,
}: Props) {
    const posterWidth = useRowCardWidth();
    const landscapeWidth = useLandscapeCardWidth();
    const list = useRef<ComponentRef<typeof FlatList<PosterItem>>>(null);
    const cardWidth = landscape ? landscapeWidth : posterWidth;

    // TV (V12.7c3): como en las plataformas de streaming, la tarjeta enfocada se
    // queda a la izquierda y es la fila la que se desplaza (hasta el final de la fila).
    const focusCard = (item: PosterItem) => {
        onFocusItem?.(item);

        if (!Platform.isTV) return;

        const index = items.indexOf(item);

        if (index >= 0) list.current?.scrollToOffset({ offset: index * (cardWidth + ROW_GAP), animated: true });
    };
    const handleFocus = onFocusItem || Platform.isTV ? focusCard : undefined;

    return (
        <View style={styles.row}>
            <Text style={styles.title}>{title}</Text>
            <FocusRow>
                <FlatList
                    ref={list}
                    horizontal
                    data={items}
                    keyExtractor={(item) => item.key}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.content}
                    // TV: la tarjeta enfocada, por encima de las vecinas (V12.7i).
                    CellRendererComponent={Platform.isTV ? RaisedCell : undefined}
                    renderItem={({ item, index }) =>
                        landscape ? (
                            <LandscapeCard
                                item={item}
                                width={landscapeWidth}
                                loading={resolvingKey === item.key}
                                onPress={onPress}
                                hasTVPreferredFocus={preferFirstFocus && index === 0}
                                onFocusItem={handleFocus}
                            />
                        ) : (
                            <PosterCard
                                item={item}
                                width={posterWidth}
                                loading={resolvingKey === item.key}
                                onPress={onPress}
                                hasTVPreferredFocus={preferFirstFocus && index === 0}
                                showTitle={showTitles}
                                onFocusItem={handleFocus}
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
        // Margen para que la tarjeta enfocada (escalada, elevada y con su sombra) no se recorte.
        paddingVertical: Platform.isTV ? 14 : 8,
    },
});
