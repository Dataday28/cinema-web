import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
    Animated,
    Easing,
    Platform,
    StyleSheet,
    View,
    type DimensionValue,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import { TV_CARD_GAP } from '../theme/tv';

/**
 * Esqueletos de carga (V12.6d), como `HomeSkeleton`/`GenreRowSkeleton` de la
 * web: bloques grises que laten mientras llega el contenido, con la forma de
 * lo que va a aparecer. Todos los bloques de un esqueleto comparten un solo
 * latido (`SkeletonPulse`).
 *
 * TV (V12.7i): en lugar del latido, un brillo que recorre cada bloque de
 * izquierda a derecha, todos a la vez, sobre un gris más oscuro.
 */
const PulseContext = createContext<Animated.Value | null>(null);

/** Brillo de la TV: duración de una pasada (con una pausa corta al final). */
const SHIMMER_MS = 1300;
const SHIMMER_PAUSE_MS = 300;

export function SkeletonPulse({ children }: { children: ReactNode }) {
    const value = useRef(new Animated.Value(Platform.isTV ? 0 : 0.5)).current;

    useEffect(() => {
        const loop = Platform.isTV
            ? Animated.loop(
                  Animated.sequence([
                      Animated.timing(value, {
                          toValue: 1,
                          duration: SHIMMER_MS,
                          easing: Easing.inOut(Easing.ease),
                          useNativeDriver: true,
                      }),
                      Animated.delay(SHIMMER_PAUSE_MS),
                      Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
                  ])
              )
            : Animated.loop(
                  Animated.sequence([
                      Animated.timing(value, { toValue: 1, duration: 700, useNativeDriver: true }),
                      Animated.timing(value, { toValue: 0.5, duration: 700, useNativeDriver: true }),
                  ])
              );

        loop.start();

        return () => loop.stop();
    }, [value]);

    return <PulseContext.Provider value={value}>{children}</PulseContext.Provider>;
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
    const pulse = useContext(PulseContext);

    if (Platform.isTV) {
        return (
            <ShimmerBlock
                progress={pulse}
                style={[styles.block, styles.blockTv, { width, height, aspectRatio, borderRadius: radius }, style]}
            />
        );
    }

    return (
        <Animated.View
            style={[styles.block, { width, height, aspectRatio, borderRadius: radius, opacity: pulse ?? 1 }, style]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        />
    );
}

/** Bloque de la TV: el brillo cruza el bloque según `progress` (0 → 1), con su ancho medido. */
function ShimmerBlock({ progress, style }: { progress: Animated.Value | null; style: StyleProp<ViewStyle> }) {
    const [width, setWidth] = useState(0);
    const band = Math.max(80, width * 0.5);

    return (
        <View
            style={style}
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            {progress && width > 0 && (
                <Animated.View
                    style={[
                        styles.shimmer,
                        {
                            width: band,
                            transform: [
                                { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-band, width] }) },
                            ],
                        },
                    ]}
                >
                    <LinearGradient
                        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0)']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={StyleSheet.absoluteFill}
                    />
                </Animated.View>
            )}
        </View>
    );
}

/** Redondeo de las tarjetas del esqueleto: en la TV, sin redondeo, como las tarjetas (V12.7i). */
const CARD_RADIUS = Platform.isTV ? 0 : 10;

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
                {/* Las que caben (la última, cortada), como las filas de verdad. */}
                {Array.from({ length: Platform.isTV ? (landscape ? 4 : 8) : landscape ? 2 : 4 }, (_, index) => (
                    <View key={index} style={{ width: cardWidth, gap: 6 }}>
                        <SkeletonBlock width={cardWidth} aspectRatio={landscape ? 16 / 9 : 2 / 3} radius={CARD_RADIUS} />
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
                                <SkeletonBlock width={cardWidth} aspectRatio={2 / 3} radius={CARD_RADIUS} />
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
    blockTv: {
        backgroundColor: '#1c1c1f',
        overflow: 'hidden',
    },
    shimmer: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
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
        gap: Platform.isTV ? TV_CARD_GAP : 14,
        paddingLeft: 24,
        overflow: 'hidden',
    },
    grid: {
        gap: 18,
    },
    gridRow: {
        flexDirection: 'row',
        gap: Platform.isTV ? TV_CARD_GAP : 14,
    },
});
