import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { useIsFocused } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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

import { useAppActive } from '../hooks/useAppActive';
import type { StoredSession } from '../jellyfin/session';
import { TrailerBackdrop, TrailerSoundButton } from './TrailerBackdrop';

/** Cada cuánto pasa solo al siguiente destacado (como la web). */
const INTERVAL_MS = 8000;
/** Margen para que termine la animación antes de volver al primero. */
const LOOP_JUMP_MS = 600;

interface Props {
    items: MediaItem[];
    onOpen: (item: MediaItem) => void;
    /** Encima de la imagen, bajo la barra de estado (p. ej. cabecera de Inicio). */
    header?: ReactNode;
    session: StoredSession;
    /** `false` si el hero ya no se ve (la pantalla se desplazó): sin tráiler. */
    visible?: boolean;
}

/**
 * Hero del móvil (V12.6b), como la web en pantallas táctiles: solo el logo del
 * título (o su nombre si no tiene) sobre la imagen de fondo, sin botones ni
 * sinopsis; tocarlo abre los detalles. Carrusel de destacados que pasa solo
 * cada 8 s y se cambia deslizando. La imagen sube por detrás de la barra de
 * estado y se funde con el negro de la pantalla.
 *
 * V12.6c: el destacado visible reproduce su tráiler, como la web (silenciado
 * por defecto, con botón de sonido); mientras se prepara o se ve no se pasa
 * al siguiente, y al terminar se avanza. Se detiene al deslizar, al cambiar
 * de pantalla, al desplazarse hacia abajo o al salir de la app.
 */
/** Alto del hero del móvil (también para su esqueleto de carga). */
export function useHeroHeight(): number {
    const { width, height } = useWindowDimensions();

    return Math.round(Math.min(width * 1.15, height * 0.62));
}

export function HeroCarousel({ items, onOpen, header, session, visible = true }: Props) {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const height = useHeroHeight();
    const listRef = useRef<FlatList<MediaItem>>(null);
    const [index, setIndex] = useState(0);
    const [dragging, setDragging] = useState(false);
    const total = items.length;
    const isFocused = useIsFocused();
    const appActive = useAppActive();
    const trailerEnabled = visible && isFocused && appActive && !dragging;
    const [trailerActive, setTrailerActive] = useState(false);
    const [trailerPlaying, setTrailerPlaying] = useState(false);
    // Silenciado al empezar; la elección se conserva entre destacados.
    const [muted, setMuted] = useState(true);
    // Copia del primero al final: al pasar del último se llega a ella y se
    // salta sin animación al primero real, así el carrusel siempre avanza y
    // vuelve al inicio (también deslizando con el dedo).
    const slides = total > 1 ? [...items, items[0]] : items;

    // Lista nueva → volver al primero (ajuste durante el render, como la web).
    const [currentItems, setCurrentItems] = useState(items);

    if (currentItems !== items) {
        setCurrentItems(items);
        setIndex(0);
    }

    // En la copia del primero: saltar al primero real cuando acabe la animación.
    useEffect(() => {
        if (total <= 1 || index < total) return;

        const timer = setTimeout(() => {
            listRef.current?.scrollToOffset({ offset: 0, animated: false });
            setIndex(0);
        }, LOOP_JUMP_MS);

        return () => clearTimeout(timer);
    }, [index, total]);

    const goNext = () => {
        if (total <= 1 || index >= total) return;

        const next = index + 1;

        listRef.current?.scrollToOffset({ offset: next * width, animated: true });
        setIndex(next);
    };

    // Pasa solo al siguiente; se detiene mientras se desliza con el dedo o
    // mientras el tráiler se prepara o se ve.
    useEffect(() => {
        if (dragging || trailerActive || total <= 1 || index >= total) return;

        const timer = setTimeout(() => {
            const next = index + 1;

            listRef.current?.scrollToOffset({ offset: next * width, animated: true });
            setIndex(next);
        }, INTERVAL_MS);

        return () => clearTimeout(timer);
    }, [index, dragging, trailerActive, total, width]);

    const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        setDragging(false);
        setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
    };

    if (total === 0) return null;

    return (
        <View style={{ height }}>
            <FlatList
                ref={listRef}
                data={slides}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item, itemIndex) => (itemIndex === total ? `${item.id}-loop` : item.id)}
                getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
                onScrollBeginDrag={() => setDragging(true)}
                onMomentumScrollEnd={handleScrollEnd}
                extraData={`${index}-${trailerEnabled}-${muted}`}
                renderItem={({ item, index: slideIndex }) => (
                    <HeroSlide item={item} width={width} height={height} topInset={insets.top} onOpen={onOpen}>
                        {/* Solo el destacado visible (nunca la copia del final). */}
                        {slideIndex === index && slideIndex < total && (
                            <TrailerBackdrop
                                key={item.id}
                                itemId={item.id}
                                session={session}
                                width={width}
                                height={height}
                                enabled={trailerEnabled}
                                muted={muted}
                                onActiveChange={setTrailerActive}
                                onPlayingChange={setTrailerPlaying}
                                onEnded={goNext}
                            />
                        )}
                    </HeroSlide>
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
                        <View key={item.id} style={[styles.dot, dotIndex === index % total && styles.dotActive]} />
                    ))}
                </View>
            )}

            {trailerPlaying && (
                <TrailerSoundButton muted={muted} onPress={() => setMuted((value) => !value)} style={styles.sound} />
            )}
        </View>
    );
}

/**
 * Para la pantalla que contiene el hero: `visible` pasa a `false` al
 * desplazarse más de un tercio de pantalla hacia abajo (el tráiler se detiene,
 * como en la web al dejar de verse el hero).
 */
export function useHeroVisibility() {
    const { height } = useWindowDimensions();
    const [visible, setVisible] = useState(true);

    const onScroll = useCallback(
        (event: NativeSyntheticEvent<NativeScrollEvent>) => setVisible(event.nativeEvent.contentOffset.y < height * 0.3),
        [height]
    );

    return { visible, onScroll };
}

interface SlideProps {
    item: MediaItem;
    width: number;
    height: number;
    topInset: number;
    onOpen: (item: MediaItem) => void;
    /** Tráiler: entre la imagen y los degradados. */
    children?: ReactNode;
}

function HeroSlide({ item, width, height, topInset, onOpen, children }: SlideProps) {
    const [logoFailed, setLogoFailed] = useState(false);

    return (
        <Pressable
            onPress={() => onOpen(item)}
            style={{ width, height }}
            accessibilityRole="button"
            accessibilityLabel={`Ver detalles de ${item.title}`}
        >
            {item.backdrop && <Image source={{ uri: item.backdrop }} style={StyleSheet.absoluteFill} resizeMode="cover" />}

            {children}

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
    sound: {
        right: 16,
        bottom: 8,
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
