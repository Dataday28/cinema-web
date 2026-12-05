import Ionicons from '@expo/vector-icons/Ionicons';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useIsFocused } from 'expo-router';
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentRef,
    type ReactNode,
} from 'react';
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAllowPreferredFocus } from '../context/TvMenu';
import { SkeletonBlock, SkeletonPulse } from './Skeleton';
import { useAppActive } from '../hooks/useAppActive';
import type { PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { formatRuntime } from '../theme/format';
import { TV_SAFE_X, TV_TOP_MENU_HEIGHT, tvFont } from '../theme/tv';
import { TrailerBackdrop } from './TrailerBackdrop';

/** Espera tras mover el foco antes de cambiar la vista previa (al pasar rápido no parpadea). */
const FOCUS_DELAY_MS = 250;

/** Espera con el foco quieto antes de buscar el tráiler de la vista previa (más la de arriba). */
const PREVIEW_TRAILER_DELAY_MS = 3000;

/** Cada cuánto pasa el hero al siguiente destacado. */
const HERO_INTERVAL_MS = 8000;

/** Tras pulsar Reproducir o "Más detalles", los lados no cambian de destacado durante este tiempo. */
const LEAVE_GUARD_MS = 1500;

/** Alto del logo; el ancho sale de su proporción, con un máximo. Más grande en el hero. */
const LOGO = { height: 64, maxWidth: 300 };
const HERO_LOGO = { height: 90, maxWidth: 420 };

/** Alto de cada botón del hero y separación entre ellos (uno encima del otro). */
const HERO_BUTTON_HEIGHT = 40;
const HERO_BUTTON_GAP = 10;

/** Alto reservado bajo los datos del hero para los botones y los puntos. */
const HERO_ACTIONS_HEIGHT = HERO_BUTTON_HEIGHT * 2 + HERO_BUTTON_GAP + 30;

/** Proporción de los fondos (16:9). */
const BACKDROP_RATIO = 16 / 9;

/** Degradados del hero (V12.7j): gris oscuro semitransparente, más claro que el negro de antes. */
const HERO_SHADE = 'rgba(24,24,27,0.7)';

/** Alto de la vista previa: la mitad superior de la pantalla. */
export function useTvPreviewHeight(): number {
    const { height } = useWindowDimensions();

    return Math.round(height * 0.5);
}

/**
 * Título enfocado para la vista previa, fuera del estado de la pantalla: al
 * mover el foco solo se vuelve a dibujar la vista previa, no la pantalla
 * entera con su cuadrícula (V12.7c3: Películas se volvía lenta).
 */
export interface TvPreviewStore {
    get: () => MediaItem | null;
    subscribe: (listener: () => void) => () => void;
}

function createPreviewStore(): TvPreviewStore & { set: (item: MediaItem) => void } {
    let value: MediaItem | null = null;
    const listeners = new Set<() => void>();

    return {
        get: () => value,
        set: (item) => {
            value = item;
            listeners.forEach((listener) => listener());
        },
        subscribe: (listener) => {
            listeners.add(listener);

            return () => {
                listeners.delete(listener);
            };
        },
    };
}

/**
 * Estado de la parte superior de la TV (V12.7c): el hero mientras su botón
 * tiene el foco (y al entrar en la pantalla) y la vista previa del título
 * enfocado al bajar a las tarjetas o a los filtros. El título cambia con un
 * pequeño retraso (en `store`, que lee `TvHero`).
 */
export function useTvPreviewItem(): {
    store: TvPreviewStore;
    onFocusItem: (item: PosterItem) => void;
    /** `true`: hero; `false`: vista previa. */
    heroMode: boolean;
    setHeroMode: (hero: boolean) => void;
} {
    const [store] = useState(createPreviewStore);
    const [heroMode, setHeroMode] = useState(true);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (timer.current) clearTimeout(timer.current);
        },
        []
    );

    const onFocusItem = useCallback((item: PosterItem) => {
        setHeroMode(false);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => store.set(item.media), FOCUS_DELAY_MS);
    }, [store]);

    return { store, onFocusItem, heroMode, setHeroMode };
}

/** "2023 · 1 h 52 min · ★ 7.8 · Drama, Suspense". Episodios: "T2 · E5 · Serie". */
function metaLine(item: MediaItem): string {
    const episode =
        item.type === 'episode'
            ? [
                  item.seasonNumber !== undefined ? `T${item.seasonNumber}` : undefined,
                  item.episodeNumber !== undefined ? `E${item.episodeNumber}` : undefined,
              ]
            : [];

    return [
        ...episode,
        item.year ? String(item.year) : undefined,
        formatRuntime(item.runtime),
        item.rating ? `★ ${item.rating.toFixed(1)}` : undefined,
        item.genres?.slice(0, 2).join(', ') || undefined,
    ]
        .filter(Boolean)
        .join('  ·  ');
}

interface PreviewProps {
    item: MediaItem | null;
    /** Alto (animado en el hero). Por defecto, la mitad de la pantalla. */
    height?: number | Animated.Value;
    /** Hero: logo más grande y hueco abajo para los botones. */
    hero?: boolean;
    /** Encima de la imagen y sin fundido al cambiar de título (botones del hero). */
    children?: ReactNode;
    /** Tráiler de YouTube (silenciado) sobre el fondo tras unos segundos (V12.7d). */
    trailer?: {
        session: StoredSession;
        /** `false`: se detiene y queda la imagen (pantalla oculta o app en segundo plano). */
        enabled: boolean;
        onActiveChange?: (active: boolean) => void;
        onEnded?: () => void;
    };
}

/**
 * Vista previa superior de la TV (V12.7c), como Netflix o Prime Video: la
 * mitad de arriba muestra el fondo del título enfocado con su logo (o título),
 * datos y sinopsis; las filas o la cuadrícula se desplazan debajo. El menú
 * superior queda encima. Ocupa todo el ancho (sale de los márgenes de la
 * pantalla) y cambia con un fundido corto.
 */
export function TvPreview({ item, height, hero = false, children, trailer }: PreviewProps) {
    const halfHeight = useTvPreviewHeight();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    // V12.7j: en el hero, el fondo (imagen o tráiler) ocupa toda la pantalla, como
    // en detalles, también detrás de las tarjetas que asoman. En la vista previa,
    // la parte derecha con su proporción, anclada arriba: baja más allá de la
    // vista previa, por detrás de la primera fila, y se funde con el negro al final.
    const backdropWidth = hero ? screenWidth : screenWidth * 0.75;
    const backdropHeight = hero ? screenHeight : Math.round(backdropWidth / BACKDROP_RATIO);
    const opacity = useRef(new Animated.Value(0)).current;
    const [logoRatio, setLogoRatio] = useState<{ url: string; ratio: number } | null>(null);
    const [logoFailed, setLogoFailed] = useState<string | null>(null);
    const [failed, setFailed] = useState<string[]>([]);
    const [trailerPlaying, setTrailerPlaying] = useState(false);

    useEffect(() => {
        opacity.setValue(0);
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }, [opacity, item?.id]);

    // Episodios: el nombre de la serie arriba, el del episodio en los datos.
    const title = item?.type === 'episode' ? (item.seriesName ?? item.title) : item?.title;
    // Fondos a probar en orden (algunos episodios no tienen fondo propio).
    const backdrops = item
        ? [item.backdrop, item.landscape, item.image].filter((url): url is string => Boolean(url))
        : [];
    const backdrop = backdrops.find((url) => !failed.includes(url));
    const logo = item?.logo && logoFailed !== item.logo ? item.logo : undefined;
    const ratio = logo && logoRatio?.url === logo ? logoRatio.ratio : null;
    const logoSize = hero ? HERO_LOGO : LOGO;
    const meta = item ? metaLine(item) : '';

    return (
        <Animated.View style={[styles.preview, { height: height ?? halfHeight }]}>
            {item && (
                <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
                    {/* Fondo a la derecha, fundido a negro por su borde izquierdo (sin corte). */}
                    <View style={[styles.backdrop, { width: backdropWidth, height: backdropHeight }]}>
                        {backdrop && (
                            <Image
                                key={backdrop}
                                source={{ uri: backdrop }}
                                style={StyleSheet.absoluteFill}
                                resizeMode="cover"
                                onError={() => setFailed((list) => [...list, backdrop])}
                            />
                        )}
                        {/* Con el foco quieto en el título, su tráiler sustituye a la imagen;
                            al cambiar de título se desmonta (`key`) y se detiene. */}
                        {trailer && (
                            <TrailerBackdrop
                                key={item.id}
                                itemId={item.id}
                                // Vista previa: más espera, para no crear un reproductor por cada
                                // tarjeta al recorrer las filas (pesa en la TV).
                                startDelayMs={hero ? undefined : PREVIEW_TRAILER_DELAY_MS}
                                session={trailer.session}
                                width={backdropWidth}
                                height={backdropHeight}
                                enabled={trailer.enabled}
                                muted
                                onActiveChange={trailer.onActiveChange}
                                onPlayingChange={setTrailerPlaying}
                                onEnded={trailer.onEnded}
                            />
                        )}
                        <LinearGradient
                            // Hero (V12.7j): gris más claro, lo justo para leer el texto a la izquierda.
                            colors={hero ? [HERO_SHADE, 'rgba(24,24,27,0)'] : ['#000', 'rgba(0,0,0,0)']}
                            locations={hero ? [0, 0.55] : [0, 0.4]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={StyleSheet.absoluteFill}
                        />
                        {/* Abajo, al final del fondo: en el hero, gris claro bajo las tarjetas que
                            asoman; en la vista previa, fundido a negro tras la primera fila. */}
                        <LinearGradient
                            colors={hero ? ['rgba(24,24,27,0)', HERO_SHADE] : ['rgba(0,0,0,0)', '#000']}
                            locations={hero ? [0.6, 1] : [0.7, 1]}
                            style={StyleSheet.absoluteFill}
                        />
                    </View>
                    {/* Con el tráiler, oscurece arriba: el menú se lee sobre vídeos claros y
                        se tapan las bandas negras de los vídeos más panorámicos. */}
                    {trailerPlaying && (
                        <LinearGradient
                            colors={['rgba(0,0,0,0.85)', 'rgba(0,0,0,0)']}
                            style={styles.topShade}
                            pointerEvents="none"
                        />
                    )}

                    <View style={[styles.info, hero && styles.infoHero]}>
                        {logo ? (
                            <Image
                                key={logo}
                                source={{ uri: logo }}
                                resizeMode="contain"
                                accessibilityLabel={title}
                                onLoad={(event) => {
                                    const { width, height: logoHeight } = event.nativeEvent.source;

                                    if (width && logoHeight) setLogoRatio({ url: logo, ratio: width / logoHeight });
                                }}
                                onError={() => setLogoFailed(logo)}
                                // Hasta conocer su proporción no se ve (si no, saldría centrado en la caja).
                                style={[
                                    styles.logo,
                                    { height: logoSize.height, width: logoSize.maxWidth },
                                    ratio
                                        ? { width: Math.min(logoSize.maxWidth, logoSize.height * ratio) }
                                        : styles.logoMeasuring,
                                ]}
                            />
                        ) : (
                            <Text style={[styles.title, hero && styles.titleHero]} numberOfLines={2}>
                                {title}
                            </Text>
                        )}

                        {item.type === 'episode' && (
                            <Text style={styles.episode} numberOfLines={1}>
                                {item.title}
                            </Text>
                        )}
                        {meta !== '' && (
                            <Text style={styles.meta} numberOfLines={1}>
                                {meta}
                            </Text>
                        )}
                        {item.description && (
                            <Text style={styles.description} numberOfLines={3}>
                                {item.description}
                            </Text>
                        )}
                    </View>
                </Animated.View>
            )}

            {children}
        </Animated.View>
    );
}

type ViewRef = ComponentRef<typeof View>;

/** `requestTVFocus` existe en las vistas de react-native-tvos, pero no está en los tipos. */
function focusView(view: ViewRef | null) {
    (view as unknown as { requestTVFocus?: () => void } | null)?.requestTVFocus?.();
}

interface HeroProps {
    /** Destacados del carrusel. Sin ellos, solo la vista previa. */
    featured: MediaItem[];
    /** Título enfocado (de `useTvPreviewItem`) y el que se muestra mientras no hay ninguno. */
    previewStore: TvPreviewStore;
    previewFallback: MediaItem | null;
    /** Estado de `useTvPreviewItem`. */
    heroMode: boolean;
    setHeroMode: (hero: boolean) => void;
    /** Alto que queda visible debajo del hero (el principio de las tarjetas). */
    peek: number;
    onPlay: (item: MediaItem) => void;
    onDetails: (item: MediaItem) => void;
    /** Id del destacado que se está resolviendo para reproducir. */
    loadingId?: string | null;
    /** El foco volvió al hero: la pantalla sube las filas al principio. */
    onHeroFocus?: () => void;
    /** El foco inicial de la pantalla va al botón Reproducir. */
    preferFocus?: boolean;
    /** Para buscar los tráileres (V12.7d). */
    session: StoredSession;
}

/**
 * Hero de la TV (V12.7c, parecido a HBO Max): carrusel de destacados casi a
 * pantalla completa, dejando ver el principio de las tarjetas. Al bajar a
 * ellas se encoge hasta la vista previa del título enfocado; al volver a
 * subir, reaparece. Izquierda/derecha en los botones cambian de destacado;
 * pasa solo al siguiente cada 8 s.
 *
 * Los botones siguen montados (invisibles) en la vista previa: así "arriba"
 * desde la primera fila vuelve al hero en lugar de saltar al menú.
 */
export function TvHero({
    featured,
    previewStore,
    previewFallback,
    heroMode,
    setHeroMode,
    peek,
    onPlay,
    onDetails,
    loadingId,
    onHeroFocus,
    preferFocus = false,
    session,
}: HeroProps) {
    const previewItem = useSyncExternalStore(previewStore.subscribe, previewStore.get) ?? previewFallback;
    const { height: screenHeight } = useWindowDimensions();
    const previewHeight = useTvPreviewHeight();
    const heroHeight = screenHeight - peek;
    const hasHero = featured.length > 0;
    const showHero = hasHero && heroMode;
    const animatedHeight = useRef(new Animated.Value(showHero ? heroHeight : previewHeight)).current;
    const [index, setIndex] = useState(0);
    const allowPreferredFocus = useAllowPreferredFocus();
    const playRef = useRef<ViewRef>(null);
    const infoRef = useRef<ViewRef>(null);
    // Al entrar en el hero desde fuera (menú o filas) el foco va siempre a
    // Reproducir: si "Más detalles" o un lado lo reciben sin venir de un
    // elemento del hero (un blur justo antes), se le pasa a Reproducir sin
    // cambiar de destacado (antes, bajar del menú a un lado pasaba al siguiente).
    const lastBlur = useRef(0);
    const markBlur = () => {
        lastBlur.current = Date.now();
    };
    const fromHero = () => Date.now() - lastBlur.current < 300;
    // Botón al que vuelve el foco tras cambiar de destacado con los lados.
    const lastButton = useRef<'play' | 'info'>('play');
    // Los lados solo son enfocables con el foco en un botón del hero: si no, al
    // bajar del menú el foco podía caer en uno y pasar al siguiente destacado.
    const [buttonFocused, setButtonFocused] = useState(false);
    const buttonBlurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const blurButton = () => {
        markBlur();
        if (buttonBlurTimer.current) clearTimeout(buttonBlurTimer.current);
        buttonBlurTimer.current = setTimeout(() => setButtonFocused(false), 150);
    };

    useEffect(
        () => () => {
            if (buttonBlurTimer.current) clearTimeout(buttonBlurTimer.current);
        },
        []
    );

    useEffect(() => {
        Animated.timing(animatedHeight, {
            toValue: showHero ? heroHeight : previewHeight,
            duration: 300,
            useNativeDriver: false,
        }).start();
    }, [animatedHeight, showHero, heroHeight, previewHeight]);

    // Pasa solo al siguiente mientras se ve el hero (el cambio manual reinicia la
    // cuenta). No en las secciones que siguen montadas sin verse.
    // Tampoco mientras el destacado prepara o muestra su tráiler (al terminar, pasa al siguiente).
    const screenFocused = useIsFocused();
    // Igual, pero al instante (sin esperar a otro render), para los eventos de foco.
    const screenActive = useRef(true);

    // V12.7h3: botón pulsado para abrir otra pantalla (detalles o reproductor).
    // Al abrirse, Android pasa el foco un momento a un lado invisible y el hero
    // cambiaba de destacado; al volver, el foco vuelve a ese botón.
    const leftWith = useRef<{ button: 'play' | 'info'; at: number; restore: boolean } | null>(null);
    const leaveWith = (button: 'play' | 'info') => {
        leftWith.current = { button, at: Date.now(), restore: false };
    };
    const leaving = () => leftWith.current !== null && Date.now() - leftWith.current.at < LEAVE_GUARD_MS;

    useFocusEffect(
        useCallback(() => {
            screenActive.current = true;

            const left = leftWith.current?.restore ? leftWith.current : null;
            const timers = left
                ? [
                      setTimeout(() => focusView(left.button === 'info' ? infoRef.current : playRef.current), 50),
                      // Si el foco no llegó (se movió antes), se olvida.
                      setTimeout(() => {
                          if (leftWith.current === left) leftWith.current = null;
                      }, 1000),
                  ]
                : [];

            return () => {
                timers.forEach(clearTimeout);
                screenActive.current = false;
                // Solo si la pantalla se deja por el botón recién pulsado (no si, por
                // ejemplo, falló al reproducir y luego se cambió de sección).
                if (leftWith.current) {
                    if (leaving()) leftWith.current.restore = true;
                    else leftWith.current = null;
                }
            };
        }, [])
    );
    const appActive = useAppActive();
    const [trailerActive, setTrailerActive] = useState(false);

    useEffect(() => {
        if (!showHero || !screenFocused || !appActive || trailerActive || featured.length <= 1) return;

        const timer = setTimeout(() => setIndex((current) => (current + 1) % featured.length), HERO_INTERVAL_MS);

        return () => clearTimeout(timer);
    }, [showHero, screenFocused, appActive, trailerActive, featured.length, index]);

    // Tráiler del destacado (hero) o del título enfocado (vista previa); se
    // detiene al cambiar de pantalla o al salir de la app.
    const trailer = {
        session,
        enabled: screenFocused && appActive,
        onActiveChange: setTrailerActive,
        onEnded: () => {
            if (showHero && featured.length > 1) move(1);
        },
    };

    const current = hasHero ? featured[index % featured.length] : null;
    const move = (step: number) => setIndex((value) => (value + step + featured.length) % featured.length);
    // Botón por el que se entra al hero: Reproducir, o el que se pulsó al volver de otra pantalla.
    const entryButton = () =>
        leftWith.current?.restore && leftWith.current.button === 'info' ? infoRef.current : playRef.current;
    const focusHero = (button: 'play' | 'info') => {
        // Con otra pantalla encima, Android puede pasarle el foco: no cambia nada (V12.7e2).
        if (!screenActive.current) return;

        if (leftWith.current?.restore && leftWith.current.button === button) leftWith.current = null;

        lastButton.current = button;
        if (buttonBlurTimer.current) clearTimeout(buttonBlurTimer.current);
        setButtonFocused(true);
        setHeroMode(true);
        onHeroFocus?.();
    };
    // Lado izquierdo o derecho: cambia de destacado y devuelve el foco al botón.
    const focusEdge = (step: number) => {
        // Abriendo otra pantalla (o con ella encima): no se cambia de destacado.
        if (!screenActive.current || leaving()) return;

        if (!fromHero()) {
            focusView(entryButton());
            return;
        }

        move(step);
        focusView(lastButton.current === 'info' ? infoRef.current : playRef.current);
    };

    if (!current) return <TvPreview item={previewItem} trailer={trailer} />;

    return (
        <TvPreview item={showHero ? current : previewItem} height={animatedHeight} hero={showHero} trailer={trailer}>
            {/* Sin aplanar (Fabric): al cambiar la opacidad, la vista se quitaba y el
                botón enfocado se volvía a crear, perdiendo el foco. */}
            <View style={[styles.actions, !showHero && styles.hidden]} collapsable={false}>
                <View style={styles.buttons} collapsable={false}>
                    {/* A los lados, destinos invisibles: al llegarles el foco cambian de
                        destacado y lo devuelven al botón. */}
                    <Pressable
                        focusable={showHero && featured.length > 1 && buttonFocused}
                        onFocus={() => focusEdge(-1)}
                        onBlur={markBlur}
                        style={styles.edge}
                        accessible={false}
                    />
                    {/* Reproducir encima de "Más detalles", con el mismo ancho. */}
                    <View style={styles.column} collapsable={false}>
                        <Pressable
                            ref={playRef}
                            onFocus={() => focusHero('play')}
                            onBlur={blurButton}
                            onPress={() => {
                                leaveWith('play');
                                onPlay(current);
                            }}
                            hasTVPreferredFocus={preferFocus && allowPreferredFocus}
                            accessibilityRole="button"
                            accessibilityLabel={`Reproducir ${current.title}`}
                            style={({ focused }) => [styles.button, focused && styles.buttonFocused]}
                        >
                            {({ focused }) =>
                                loadingId === current.id ? (
                                    <ActivityIndicator color={focused ? '#000' : '#fff'} />
                                ) : (
                                    <>
                                        <Ionicons name="play" size={18} color={focused ? '#000' : '#fff'} />
                                        <Text style={[styles.buttonText, focused && styles.buttonTextFocused]}>
                                            Reproducir
                                        </Text>
                                    </>
                                )
                            }
                        </Pressable>
                        <Pressable
                            ref={infoRef}
                            onFocus={() => {
                                if (!fromHero() && entryButton() !== infoRef.current) {
                                    focusView(playRef.current);
                                    return;
                                }

                                focusHero('info');
                            }}
                            onBlur={blurButton}
                            onPress={() => {
                                leaveWith('info');
                                onDetails(current);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Más detalles de ${current.title}`}
                            style={({ focused }) => [styles.button, focused && styles.buttonFocused]}
                        >
                            {({ focused }) => (
                                <>
                                    <Ionicons name="information-circle-outline" size={20} color={focused ? '#000' : '#fff'} />
                                    <Text style={[styles.buttonText, focused && styles.buttonTextFocused]}>
                                        Más detalles
                                    </Text>
                                </>
                            )}
                        </Pressable>
                    </View>
                    <Pressable
                        focusable={showHero && featured.length > 1 && buttonFocused}
                        onFocus={() => focusEdge(1)}
                        onBlur={markBlur}
                        style={styles.edge}
                        accessible={false}
                    />
                </View>

                {featured.length > 1 && (
                    <View style={styles.dots}>
                        {featured.map((item, dot) => (
                            <View key={item.id} style={[styles.dot, dot === index && styles.dotActive]} />
                        ))}
                    </View>
                )}
            </View>
        </TvPreview>
    );
}

/**
 * Esqueleto del hero mientras carga Inicio (V12.7i): la misma forma que el
 * hero (logo, datos, sinopsis, los dos botones y los puntos) en su sitio, sobre
 * un fondo con un brillo suave a la derecha, donde irá la imagen. Los bloques
 * tienen el brillo que recorre los esqueletos de la TV.
 */
export function TvHeroSkeleton({ peek }: { peek: number }) {
    const { height: screenHeight } = useWindowDimensions();

    return (
        <SkeletonPulse>
            <View style={[styles.preview, { height: screenHeight - peek }]}>
                {/* Donde irá el fondo: un gris que se funde con el negro hacia la izquierda y abajo. */}
                <LinearGradient
                    colors={['#000', '#141417']}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                    colors={['rgba(0,0,0,0)', '#000']}
                    locations={[0.6, 1]}
                    style={StyleSheet.absoluteFill}
                />

                <View style={[styles.info, styles.infoHero]}>
                    <SkeletonBlock width={HERO_LOGO.maxWidth * 0.8} height={HERO_LOGO.height} radius={6} style={styles.logo} />
                    <SkeletonBlock width={280} height={tvFont(13) + 2} radius={4} />
                    <View style={styles.skeletonLines}>
                        <SkeletonBlock width="100%" height={tvFont(14)} radius={4} />
                        <SkeletonBlock width="94%" height={tvFont(14)} radius={4} />
                        <SkeletonBlock width="70%" height={tvFont(14)} radius={4} />
                    </View>
                </View>

                <View style={[styles.actions, styles.skeletonActions]}>
                    <View style={styles.column}>
                        <SkeletonBlock width={170} height={HERO_BUTTON_HEIGHT} radius={8} />
                        <SkeletonBlock width={170} height={HERO_BUTTON_HEIGHT} radius={8} />
                    </View>
                    <View style={[styles.dots, styles.skeletonDots]}>
                        {Array.from({ length: 8 }, (_, dot) => (
                            <View key={dot} style={[styles.dot, dot === 0 && styles.skeletonDotActive]} />
                        ))}
                    </View>
                </View>
            </View>
        </SkeletonPulse>
    );
}

const styles = StyleSheet.create({
    // Esqueleto del hero (V12.7i).
    skeletonLines: {
        gap: 8,
        paddingTop: 4,
    },
    // Sin los destinos invisibles de los lados: los bloques, alineados con el texto.
    skeletonActions: {
        left: TV_SAFE_X + 24,
    },
    skeletonDots: {
        paddingLeft: 0,
    },
    skeletonDotActive: {
        width: 18,
        backgroundColor: 'rgba(255,255,255,0.35)',
    },
    // Todo el ancho: las pestañas tienen margen lateral (TV_SAFE_X) y aquí se anula.
    // Sin recortar (V12.7j): el fondo sale por abajo, detrás de las filas.
    preview: {
        marginHorizontal: -TV_SAFE_X,
        overflow: 'visible',
    },
    // El fondo ocupa la parte derecha (unas tres cuartas partes), como en las plataformas.
    // Ancho y alto según su proporción (ver `backdropHeight`); como mínimo, el alto de la vista.
    backdrop: {
        position: 'absolute',
        top: 0,
        right: 0,
        minHeight: '100%',
    },
    topShade: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: TV_TOP_MENU_HEIGHT * 2,
    },
    info: {
        position: 'absolute',
        left: TV_SAFE_X + 24,
        bottom: 12,
        top: TV_TOP_MENU_HEIGHT + 8,
        width: '45%',
        justifyContent: 'flex-end',
        gap: 8,
    },
    // Hero: deja sitio abajo a los botones.
    infoHero: {
        bottom: 12 + HERO_ACTIONS_HEIGHT,
    },
    logo: {
        marginBottom: 4,
    },
    logoMeasuring: {
        opacity: 0,
    },
    title: {
        color: '#fff',
        fontSize: 30,
        fontWeight: '800',
    },
    titleHero: {
        fontSize: 38,
    },
    episode: {
        color: '#fff',
        fontSize: tvFont(16),
        fontWeight: '600',
    },
    meta: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
        fontWeight: '600',
    },
    description: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
        lineHeight: tvFont(14) + 6,
    },
    actions: {
        position: 'absolute',
        // Los destinos invisibles de los lados (2 + 12 de separación) quedan fuera.
        left: TV_SAFE_X + 24 - 14,
        bottom: 12,
        height: HERO_ACTIONS_HEIGHT,
        justifyContent: 'center',
        gap: 12,
    },
    // En la vista previa no se ven, pero siguen recibiendo el foco desde abajo.
    hidden: {
        opacity: 0,
    },
    buttons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    // Sin solaparse con los botones: si no, Android no los considera "a un lado".
    // Del centro de un botón al del otro: izquierda/derecha llegan desde los dos,
    // pero no quedan "encima" de Reproducir (si no, arriba iba a un lado y no al menú).
    edge: {
        width: 2,
        height: HERO_BUTTON_HEIGHT + HERO_BUTTON_GAP,
    },
    column: {
        gap: HERO_BUTTON_GAP,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: HERO_BUTTON_HEIGHT,
        width: 170,
        justifyContent: 'center',
        paddingHorizontal: 12,
        // Menos redondos (V12.7c3).
        borderRadius: 8,
        backgroundColor: 'rgba(63,63,70,0.8)',
    },
    buttonFocused: {
        backgroundColor: '#fff',
    },
    buttonText: {
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '700',
    },
    buttonTextFocused: {
        color: '#000',
    },
    dots: {
        flexDirection: 'row',
        gap: 6,
        paddingLeft: 14,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.35)',
    },
    dotActive: {
        width: 18,
        backgroundColor: '#fff',
    },
});
