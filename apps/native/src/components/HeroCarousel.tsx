import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    FlatList,
    Image,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Cada cuánto pasa solo al siguiente destacado (como la web). */
const INTERVAL_MS = 8000;

interface Props {
    items: MediaItem[];
    onOpen: (item: MediaItem) => void;
    /** Encima de la imagen, bajo la barra de estado (p. ej. cabecera de Inicio). */
    header?: ReactNode;
}

/**
 * Hero del móvil (V12.6b), como la web en pantallas táctiles: solo el logo del
 * título (o su nombre si no tiene) sobre la imagen de fondo, sin botones ni
 * sinopsis; tocarlo abre los detalles. Carrusel de destacados que pasa solo
 * cada 8 s y se cambia deslizando. La imagen sube por detrás de la barra de
 * estado y se funde con el negro de la pantalla.
 */
export function HeroCarousel({ items, onOpen, header }: Props) {
    const { width, height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const height = Math.round(Math.min(width * 1.15, screenHeight * 0.62));
    const listRef = useRef<FlatList<MediaItem>>(null);
    const [index, setIndex] = useState(0);
    const [dragging, setDragging] = useState(false);
    const total = items.length;

    // Lista nueva → volver al primero (ajuste durante el render, como la web).
    const [currentItems, setCurrentItems] = useState(items);

    if (currentItems !== items) {
        setCurrentItems(items);
        setIndex(0);
    }

    // Pasa solo al siguiente; se detiene mientras se desliza con el dedo.
    useEffect(() => {
        if (dragging || total <= 1) return;

        const timer = setTimeout(() => {
            const next = (index + 1) % total;

            listRef.current?.scrollToOffset({ offset: next * width, animated: true });
            setIndex(next);
        }, INTERVAL_MS);

        return () => clearTimeout(timer);
    }, [index, dragging, total, width]);

    const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        setDragging(false);
        setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
    };

    if (total === 0) return null;

    return (
        <View style={{ height }}>
            <FlatList
                ref={listRef}
                data={items}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item) => item.id}
                getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
                onScrollBeginDrag={() => setDragging(true)}
                onMomentumScrollEnd={handleScrollEnd}
                renderItem={({ item }) => (
                    <HeroSlide item={item} width={width} height={height} topInset={insets.top} onOpen={onOpen} />
                )}
            />

            {header && (
                <View style={[styles.header, { top: insets.top }]} pointerEvents="box-none">
                    {header}
                </View>
            )}

            {total > 1 && (
                <View style={styles.dots} pointerEvents="none">
                    {items.map((item, dotIndex) => (
                        <View key={item.id} style={[styles.dot, dotIndex === index && styles.dotActive]} />
                    ))}
                </View>
            )}
        </View>
    );
}

interface SlideProps {
    item: MediaItem;
    width: number;
    height: number;
    topInset: number;
    onOpen: (item: MediaItem) => void;
}

function HeroSlide({ item, width, height, topInset, onOpen }: SlideProps) {
    const [logoFailed, setLogoFailed] = useState(false);

    return (
        <Pressable
            onPress={() => onOpen(item)}
            style={{ width, height }}
            accessibilityRole="button"
            accessibilityLabel={`Ver detalles de ${item.title}`}
        >
            {item.backdrop && <Image source={{ uri: item.backdrop }} style={StyleSheet.absoluteFill} resizeMode="cover" />}

            {/* Arriba, para que se lea la barra de estado; abajo, fundido con el fondo. */}
            <LinearGradient
                colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
                style={[styles.topShade, { height: topInset + 90 }]}
                pointerEvents="none"
            />
            <LinearGradient
                colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)', '#000']}
                locations={[0, 0.55, 1]}
                style={styles.bottomShade}
                pointerEvents="none"
            />

            <View style={styles.titleArea} pointerEvents="none">
                {item.logo && !logoFailed ? (
                    <Image
                        source={{ uri: item.logo }}
                        style={[styles.logo, { width: width * 0.7 }]}
                        resizeMode="contain"
                        onError={() => setLogoFailed(true)}
                        accessibilityIgnoresInvertColors
                    />
                ) : (
                    <Text style={styles.title} numberOfLines={2}>
                        {item.title}
                    </Text>
                )}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    topShade: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
    },
    bottomShade: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: '50%',
    },
    titleArea: {
        position: 'absolute',
        left: 24,
        right: 24,
        bottom: 36,
        alignItems: 'center',
    },
    logo: {
        height: 96,
    },
    title: {
        color: '#fff',
        fontSize: 32,
        fontWeight: '800',
        textAlign: 'center',
    },
    header: {
        position: 'absolute',
        left: 0,
        right: 0,
    },
    dots: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 14,
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 6,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.4)',
    },
    dotActive: {
        width: 18,
        backgroundColor: '#fff',
    },
});
