import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { getScreensaverItems } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { formatRuntime } from '../theme/format';
import { TV_SAFE_X } from '../theme/tv';

/** Cada cuánto cambia de imagen y lo que dura el fundido entre dos. */
const SLIDE_MS = 12000;
const FADE_MS = 1500;
/** Acercamiento lento de cada imagen (efecto Ken Burns). */
const ZOOM = 1.12;
/** El aviso "Pulsa cualquier botón…" se ve solo al principio. */
const HINT_MS = 6000;

interface Props {
    visible: boolean;
    session: StoredSession;
    onDismiss: () => void;
}

/**
 * Salvapantallas de la TV (V12.7k): a pantalla completa, los fondos de
 * películas y series al azar, cada uno con un acercamiento lento y fundido al
 * siguiente; abajo a la izquierda, su logo (o título) y datos; arriba a la
 * derecha, la hora. Cualquier botón del mando lo cierra sin actuar sobre la
 * pantalla de debajo: es un `Modal` (otra ventana), que se queda con las teclas
 * y conserva el foco de la pantalla.
 */
export function Screensaver({ visible, session, onDismiss }: Props) {
    const [items, setItems] = useState<MediaItem[]>([]);
    const [index, setIndex] = useState(0);
    const [previous, setPrevious] = useState<number | null>(null);

    // Imágenes nuevas (y al azar) cada vez que aparece.
    useEffect(() => {
        if (!visible) return;

        let cancelled = false;

        setIndex(0);
        setPrevious(null);
        getScreensaverItems(session)
            .then((list) => {
                if (!cancelled) setItems(list);
            })
            .catch(() => {
                // Sin imágenes: queda la pantalla negra con la hora.
            });

        return () => {
            cancelled = true;
        };
    }, [visible, session]);

    // Pasa a la siguiente; la que se va queda debajo durante el fundido.
    useEffect(() => {
        if (!visible || items.length < 2) return;

        const timer = setTimeout(() => {
            setPrevious(index);
            setIndex((index + 1) % items.length);
        }, SLIDE_MS);

        return () => clearTimeout(timer);
    }, [visible, items.length, index]);

    // La siguiente imagen se descarga antes de que toque.
    useEffect(() => {
        const next = items[(index + 1) % Math.max(1, items.length)];

        if (next?.backdrop) Image.prefetch(next.backdrop).catch(() => {});
    }, [items, index]);

    const current = items[index];

    return (
        <Modal visible={visible} animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
            <View style={styles.container}>
                {previous !== null && items[previous] && previous !== index && (
                    <Slide key={`${items[previous].id}-${previous}`} item={items[previous]} fadeIn={false} />
                )}
                {current && <Slide key={`${current.id}-${index}`} item={current} fadeIn={previous !== null} />}

                <Clock />
                <Hint />

                {/* Recibe el foco del mando; cualquier tecla lo cierra (`ScreensaverProvider`). */}
                <Pressable
                    style={StyleSheet.absoluteFill}
                    hasTVPreferredFocus
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar el salvapantallas"
                />
            </View>
        </Modal>
    );
}

/** Una imagen: entra en fundido y se acerca despacio mientras se ve. */
function Slide({ item, fadeIn }: { item: MediaItem; fadeIn: boolean }) {
    const opacity = useRef(new Animated.Value(fadeIn ? 0 : 1)).current;
    const zoom = useRef(new Animated.Value(0)).current;
    const [logoRatio, setLogoRatio] = useState<number | null>(null);
    const [logoFailed, setLogoFailed] = useState(false);
    // Hacia un lado u otro, para que no se muevan todas igual.
    const [direction] = useState(() => (Math.random() < 0.5 ? -1 : 1));

    useEffect(() => {
        if (fadeIn) Animated.timing(opacity, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start();

        Animated.timing(zoom, {
            toValue: 1,
            duration: SLIDE_MS + FADE_MS * 2,
            easing: Easing.linear,
            useNativeDriver: true,
        }).start();
    }, [fadeIn, opacity, zoom]);

    const meta = [
        item.type === 'series' ? 'Serie' : 'Película',
        item.year ? String(item.year) : undefined,
        item.type === 'movie' ? formatRuntime(item.runtime) : undefined,
    ]
        .filter(Boolean)
        .join('  ·  ');
    const logo = item.logo && !logoFailed ? item.logo : undefined;

    return (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
            <Animated.Image
                source={{ uri: item.backdrop }}
                resizeMode="cover"
                style={[
                    StyleSheet.absoluteFill,
                    {
                        transform: [
                            { scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, ZOOM] }) },
                            { translateX: zoom.interpolate({ inputRange: [0, 1], outputRange: [0, direction * 24] }) },
                        ],
                    },
                ]}
            />
            <LinearGradient
                colors={['rgba(0,0,0,0.7)', 'rgba(0,0,0,0)']}
                locations={[0, 0.5]}
                start={{ x: 0, y: 1 }}
                end={{ x: 0.6, y: 0.3 }}
                style={StyleSheet.absoluteFill}
            />

            <View style={styles.info}>
                {logo ? (
                    <Image
                        source={{ uri: logo }}
                        resizeMode="contain"
                        accessibilityLabel={item.title}
                        onLoad={(event) => {
                            const { width, height } = event.nativeEvent.source;

                            if (width && height) setLogoRatio(width / height);
                        }}
                        onError={() => setLogoFailed(true)}
                        style={[
                            styles.logo,
                            logoRatio ? { width: Math.min(LOGO.maxWidth, LOGO.height * logoRatio) } : styles.hidden,
                        ]}
                    />
                ) : (
                    <Text style={styles.title} numberOfLines={2}>
                        {item.title}
                    </Text>
                )}
                {meta !== '' && <Text style={styles.meta}>{meta}</Text>}
            </View>
        </Animated.View>
    );
}

const LOGO = { height: 80, maxWidth: 340 };

/** "21:07", actualizada cada minuto. */
function Clock() {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 15000);

        return () => clearInterval(timer);
    }, []);

    const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;

    return (
        <View style={styles.clock} pointerEvents="none">
            <Text style={styles.clockText}>{time}</Text>
        </View>
    );
}

/** Aviso que se desvanece tras unos segundos. */
function Hint() {
    const opacity = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.timing(opacity, { toValue: 0, delay: HINT_MS, duration: 800, useNativeDriver: true }).start();
    }, [opacity]);

    return (
        <Animated.View style={[styles.hint, { opacity }]} pointerEvents="none">
            <Text style={styles.hintText}>Pulsa cualquier botón para volver</Text>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
        overflow: 'hidden',
    },
    info: {
        position: 'absolute',
        left: TV_SAFE_X + 24,
        bottom: 40,
        maxWidth: '50%',
        gap: 8,
    },
    logo: {
        height: LOGO.height,
        width: LOGO.maxWidth,
    },
    hidden: {
        opacity: 0,
    },
    title: {
        color: '#fff',
        fontSize: 34,
        fontWeight: '800',
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowRadius: 8,
    },
    meta: {
        color: '#e4e4e7',
        fontSize: 15,
        fontWeight: '600',
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowRadius: 6,
    },
    clock: {
        position: 'absolute',
        top: 28,
        right: TV_SAFE_X + 24,
    },
    clockText: {
        color: '#fff',
        fontSize: 34,
        fontWeight: '300',
        textShadowColor: 'rgba(0,0,0,0.8)',
        textShadowRadius: 10,
    },
    hint: {
        position: 'absolute',
        right: TV_SAFE_X + 24,
        bottom: 40,
    },
    hintText: {
        color: 'rgba(255,255,255,0.75)',
        fontSize: 14,
    },
});
