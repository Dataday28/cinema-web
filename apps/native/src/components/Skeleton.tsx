import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Esqueletos de carga (V12.6d), como `HomeSkeleton`/`GenreRowSkeleton` de la
 * web: bloques grises que laten mientras llega el contenido, con la forma de
 * lo que va a aparecer. Todos los bloques de un esqueleto comparten un solo
 * latido (`SkeletonPulse`).
 */
const PulseContext = createContext<Animated.Value | null>(null);

export function SkeletonPulse({ children }: { children: ReactNode }) {
    const opacity = useRef(new Animated.Value(0.5)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
                Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
            ])
        );

        loop.start();

        return () => loop.stop();
    }, [opacity]);

    return <PulseContext.Provider value={opacity}>{children}</PulseContext.Provider>;
}

export function SkeletonBlock({
    width,
    height,
    aspectRatio,
    radius = 8,
    style,
}: {
    width?: DimensionValue;
    height?: DimensionValue;
    aspectRatio?: number;
    radius?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const opacity = useContext(PulseContext) ?? 1;

    return (
        <Animated.View
            style={[styles.block, { width, height, aspectRatio, borderRadius: radius, opacity }, style]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        />
    );
}

/** Fila con título y tarjetas (pósters 2:3 u horizontales 16:9). */
export function RowSkeleton({
    cardWidth,
    landscape = false,
    titles = true,
}: {
    cardWidth: number;
    landscape?: boolean;
    titles?: boolean;
}) {
    return (
        <View style={styles.row}>
            <SkeletonBlock width={160} height={18} radius={4} style={styles.inset} />
            <View style={styles.cards}>
                {Array.from({ length: landscape ? 2 : 4 }, (_, index) => (
                    <View key={index} style={{ width: cardWidth, gap: 6 }}>
                        <SkeletonBlock width={cardWidth} aspectRatio={landscape ? 16 / 9 : 2 / 3} radius={10} />
                        {titles && <SkeletonBlock width="80%" height={12} radius={4} />}
                    </View>
                ))}
            </View>
        </View>
    );
}

/** Cuadrícula de pósters (Películas, Series, Mi lista). */
export function GridSkeleton({
    columns,
    cardWidth,
    rows = 3,
    titles = true,
}: {
    columns: number;
    cardWidth: number;
    rows?: number;
    titles?: boolean;
}) {
    return (
        <SkeletonPulse>
            <View style={styles.grid}>
                {Array.from({ length: rows }, (_, row) => (
                    <View key={row} style={styles.gridRow}>
                        {Array.from({ length: columns }, (_, column) => (
                            <View key={column} style={{ width: cardWidth, gap: 6 }}>
                                <SkeletonBlock width={cardWidth} aspectRatio={2 / 3} radius={10} />
                                {titles && <SkeletonBlock width="80%" height={12} radius={4} />}
                            </View>
                        ))}
                    </View>
                ))}
            </View>
        </SkeletonPulse>
    );
}

const styles = StyleSheet.create({
    block: {
        backgroundColor: '#27272a',
    },
    row: {
        gap: 12,
    },
    inset: {
        marginHorizontal: 24,
    },
    // Las tarjetas se cortan en el borde derecho, como en las filas de verdad.
    cards: {
        flexDirection: 'row',
        gap: 14,
        paddingLeft: 24,
        overflow: 'hidden',
    },
    grid: {
        gap: 18,
    },
    gridRow: {
        flexDirection: 'row',
        gap: 14,
    },
});
