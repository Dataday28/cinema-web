import Ionicons from '@expo/vector-icons/Ionicons';
import { getPlayLabel, type PlayTarget } from '@jellyfin-cinema/core/jellyfin/playTarget';
import type { Episode, MediaDetailsData, Person, Season } from '@jellyfin-cinema/core/types/media';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
    ActivityIndicator,
    Animated,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';

import type { StoredSession } from '../jellyfin/session';
import { formatRuntime } from '../theme/format';
import { TV_SAFE_X, tvFont } from '../theme/tv';
import { FocusRow } from './FocusRow';
import { useLandscapeCardWidth } from './PosterRow';
import { TrailerBackdrop } from './TrailerBackdrop';

/** Margen izquierdo del contenido (el de seguridad más el de las pantallas). */
const LEFT = TV_SAFE_X + 24;
const LOGO = { height: 96, maxWidth: 440 };
const BUTTON_HEIGHT = 40;
const ROW_GAP = 14;
/** Espera máxima a la imagen de fondo y al logo antes de mostrar la pantalla (ms). */
const REVEAL_TIMEOUT = 1200;
/** Lo que asoma de la sección de abajo ("Episodios" o "Reparto"): indica que se puede bajar. */
const PEEK = 44;
const CAST_WIDTH = 104;
const MAX_CAST = 20;

type ViewRef = ComponentRef<typeof View>;

/** `requestTVFocus` existe en las vistas de react-native-tvos, pero no está en los tipos. */
function focusView(view: ViewRef | null) {
    (view as unknown as { requestTVFocus?: () => void } | null)?.requestTVFocus?.();
}

interface Props {
    details: MediaDetailsData;
    target: PlayTarget | null;
    seasons: Season[];
    seasonId: string | null;
    onSelectSeason: (seasonId: string) => void;
    /** Episodios de la temporada elegida (`null` mientras cargan). */
    episodes: Episode[] | null;
    favorite: boolean | undefined;
    onToggleFavorite: () => void;
    onPlay: () => void;
    /** Reproducir el mismo elemento desde 0:00 (V12.7i; solo se ofrece si hay avance). */
    onPlayFromStart: () => void;
    onPlayEpisode: (episode: Episode) => void;
    notice: string | null;
    session: StoredSession;
    /** La pantalla se ve y la app está activa: si no, el tráiler se detiene. */
    active: boolean;
}

/**
 * Detalles a pantalla completa en la TV (V12.7e), como las plataformas de
 * streaming: el tráiler local (con sonido y botón para silenciarlo) o la
 * imagen ocupan toda la pantalla; a la izquierda, logo, datos, botones y
 * sinopsis. El foco empieza en "Reproducir"; al bajar, temporadas y episodios
 * (series) y después el reparto, y el fondo se oscurece.
 */
export function TvDetails({
    details,
    target,
    seasons,
    seasonId,
    onSelectSeason,
    episodes,
    favorite,
    onToggleFavorite,
    onPlay,
    onPlayFromStart,
    onPlayEpisode,
    notice,
    session,
    active,
}: Props) {
    const { width, height } = useWindowDimensions();
    const episodeWidth = useLandscapeCardWidth();
    const scrollY = useRef(new Animated.Value(0)).current;
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const sectionTops = useRef<Record<string, number>>({});
    const playRef = useRef<ViewRef>(null);
    const episodeRow = useRef<ComponentRef<typeof ScrollView>>(null);
    const castRow = useRef<ComponentRef<typeof ScrollView>>(null);
    const [muted, setMuted] = useState(false);
    const [trailerPlaying, setTrailerPlaying] = useState(false);
    const [soundFocused, setSoundFocused] = useState(false);
    const [logoRatio, setLogoRatio] = useState<number | null>(null);
    const [logoFailed, setLogoFailed] = useState(false);
    const [backdropFailed, setBackdropFailed] = useState(false);
    // Entrada en fundido (V12.7e2): la pantalla aparece cuando ya tiene la imagen
    // de fondo y el logo (o tras una espera máxima), sin que salgan a trozos.
    const reveal = useRef(new Animated.Value(0)).current;
    const [backdropReady, setBackdropReady] = useState(!details.backdrop);
    const [revealTimedOut, setRevealTimedOut] = useState(false);

    // El botón de sonido desaparece al terminar el tráiler: si tenía el foco, vuelve a Reproducir.
    useEffect(() => {
        if (!trailerPlaying && soundFocused) {
            setSoundFocused(false);
            focusView(playRef.current);
        }
    }, [trailerPlaying, soundFocused]);

    const isSeries = details.type === 'series';
    const meta = [
        details.year ? String(details.year) : undefined,
        formatRuntime(details.runtime),
        details.officialRating,
        details.rating ? `★ ${details.rating.toFixed(1)}` : undefined,
    ].filter(Boolean);
    const actors = (details.cast ?? []).filter((person) => !person.type || person.type === 'Actor').slice(0, MAX_CAST);
    const directors = (details.directors ?? []).map((person) => person.name);
    const playLabel = getPlayLabel(target);
    // V12.7i: avance de lo que toca ver (película o episodio a medias): barra y "Desde el inicio".
    const progress = target?.progress && target.progress > 0 && target.progress < 100 ? target.progress : null;
    const targetRuntime = isSeries
        ? episodes?.find((episode) => episode.id === target?.itemId)?.runtime
        : details.runtime;
    const remaining =
        progress !== null && targetRuntime ? Math.max(1, Math.round(targetRuntime * (1 - progress / 100))) : null;
    const progressLabel =
        remaining === null
            ? `${Math.round(progress ?? 0)} % visto`
            : remaining >= 60
              ? `Quedan ${Math.floor(remaining / 60)} h${remaining % 60 ? ` ${remaining % 60} min` : ''}`
              : `Quedan ${remaining} min`;
    const logo = details.logo && !logoFailed ? details.logo : undefined;
    const ready = revealTimedOut || (backdropReady && (!logo || logoRatio !== null));

    useEffect(() => {
        const timer = setTimeout(() => setRevealTimedOut(true), REVEAL_TIMEOUT);

        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (ready) Animated.timing(reveal, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }, [ready, reveal]);

    // La sección enfocada sube arriba (los botones, al principio).
    const scrollToSection = (key: string) => {
        const top = sectionTops.current[key];

        if (top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top - 24), animated: true });
    };
    const scrollToTop = () => scroll.current?.scrollTo({ y: 0, animated: true });
    const sectionLayout = (key: string) => (event: { nativeEvent: { layout: { y: number } } }) => {
        sectionTops.current[key] = event.nativeEvent.layout.y;
    };

    // Primera vez en la fila de episodios: el que toca ver queda a la izquierda
    // (el foco entra por el más cercano).
    const highlightedIndex = episodes?.findIndex((episode) => episode.id === target?.itemId) ?? -1;

    return (
        <Animated.View style={[styles.container, { opacity: reveal }]}>
            {/* Fondo fijo a pantalla completa: imagen y, encima, el tráiler local. */}
            <View style={StyleSheet.absoluteFill}>
                {details.backdrop && !backdropFailed && (
                    <Image
                        source={{ uri: details.backdrop }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        onLoad={() => setBackdropReady(true)}
                        onError={() => {
                            setBackdropFailed(true);
                            setBackdropReady(true);
                        }}
                    />
                )}
                <TrailerBackdrop
                    key={details.id}
                    itemId={details.id}
                    session={session}
                    width={width}
                    height={height}
                    enabled={active}
                    muted={muted}
                    onPlayingChange={setTrailerPlaying}
                />
                {/* Para leer el texto a la izquierda y abajo. */}
                <LinearGradient
                    colors={['rgba(0,0,0,0.85)', 'rgba(0,0,0,0)']}
                    locations={[0, 0.6]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                    colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.9)']}
                    locations={[0.55, 1]}
                    style={StyleSheet.absoluteFill}
                />
                {/* Al bajar a episodios o reparto, el fondo se oscurece. */}
                <Animated.View
                    pointerEvents="none"
                    style={[
                        styles.dim,
                        {
                            opacity: scrollY.interpolate({
                                inputRange: [0, height * 0.6],
                                outputRange: [0, 0.8],
                                extrapolate: 'clamp',
                            }),
                        },
                    ]}
                />
            </View>

            <Animated.ScrollView
                ref={scroll}
                style={styles.container}
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
                    useNativeDriver: true,
                })}
                scrollEventThrottle={16}
            >
                {/* Primera pantalla: datos abajo a la izquierda; asoma la sección siguiente. */}
                <View style={[styles.page, { height: height - PEEK }]}>
                    <View style={styles.info}>
                        {logo ? (
                            <Image
                                source={{ uri: logo }}
                                resizeMode="contain"
                                accessibilityLabel={details.title}
                                onLoad={(event) => {
                                    const { width: logoWidth, height: logoHeight } = event.nativeEvent.source;

                                    if (logoWidth && logoHeight) setLogoRatio(logoWidth / logoHeight);
                                }}
                                onError={() => setLogoFailed(true)}
                                // Hasta conocer su proporción no se ve (si no, saldría centrado en la caja).
                                style={[
                                    styles.logo,
                                    { height: LOGO.height, width: LOGO.maxWidth },
                                    logoRatio
                                        ? { width: Math.min(LOGO.maxWidth, LOGO.height * logoRatio) }
                                        : styles.hidden,
                                ]}
                            />
                        ) : (
                            <Text style={styles.title} numberOfLines={2}>
                                {details.title}
                            </Text>
                        )}

                        {meta.length > 0 && <Text style={styles.meta}>{meta.join(' · ')}</Text>}
                        {details.genres && details.genres.length > 0 && (
                            <Text style={styles.genres} numberOfLines={1}>
                                {details.genres.join(', ')}
                            </Text>
                        )}

                        {progress !== null && (
                            <View style={styles.progressRow}>
                                <View style={styles.progressTrack}>
                                    <View style={[styles.progressFill, { width: `${progress}%` }]} />
                                </View>
                                <Text style={styles.progressText}>{progressLabel}</Text>
                            </View>
                        )}

                        <View style={styles.buttons}>
                            <Pressable
                                ref={playRef}
                                onPress={onPlay}
                                onFocus={scrollToTop}
                                hasTVPreferredFocus
                                accessibilityRole="button"
                                accessibilityLabel={playLabel}
                                style={({ focused }) => [styles.button, styles.play, focused && styles.buttonFocused]}
                            >
                                {({ focused }) => (
                                    <>
                                        <Ionicons name="play" size={18} color={focused ? '#000' : '#fff'} />
                                        <Text style={[styles.buttonText, focused && styles.buttonTextFocused]}>
                                            {playLabel}
                                        </Text>
                                    </>
                                )}
                            </Pressable>
                            {progress !== null && (
                                <Pressable
                                    onPress={onPlayFromStart}
                                    onFocus={scrollToTop}
                                    accessibilityRole="button"
                                    accessibilityLabel="Reproducir desde el inicio"
                                    style={({ focused }) => [styles.button, focused && styles.buttonFocused]}
                                >
                                    {({ focused }) => (
                                        <>
                                            <Ionicons name="play-skip-back" size={18} color={focused ? '#000' : '#fff'} />
                                            <Text style={[styles.buttonText, focused && styles.buttonTextFocused]}>
                                                Desde el inicio
                                            </Text>
                                        </>
                                    )}
                                </Pressable>
                            )}
                            <Pressable
                                onPress={onToggleFavorite}
                                onFocus={scrollToTop}
                                accessibilityRole="button"
                                accessibilityLabel={favorite ? 'Quitar de Mi lista' : 'Añadir a Mi lista'}
                                style={({ focused }) => [styles.button, focused && styles.buttonFocused]}
                            >
                                {({ focused }) => (
                                    <>
                                        <Ionicons
                                            name={favorite ? 'checkmark' : 'add'}
                                            size={20}
                                            color={focused ? '#000' : '#fff'}
                                        />
                                        <Text style={[styles.buttonText, focused && styles.buttonTextFocused]}>
                                            Mi lista
                                        </Text>
                                    </>
                                )}
                            </Pressable>
                            {trailerPlaying && (
                                <Pressable
                                    onPress={() => setMuted((value) => !value)}
                                    onFocus={() => {
                                        setSoundFocused(true);
                                        scrollToTop();
                                    }}
                                    onBlur={() => setSoundFocused(false)}
                                    accessibilityRole="button"
                                    accessibilityLabel={muted ? 'Activar sonido del tráiler' : 'Silenciar tráiler'}
                                    style={({ focused }) => [
                                        styles.button,
                                        styles.round,
                                        focused && styles.buttonFocused,
                                    ]}
                                >
                                    {({ focused }) => (
                                        <Ionicons
                                            name={muted ? 'volume-mute' : 'volume-high'}
                                            size={20}
                                            color={focused ? '#000' : '#fff'}
                                        />
                                    )}
                                </Pressable>
                            )}
                        </View>

                        {notice && <Text style={styles.notice}>{notice}</Text>}

                        {details.description && (
                            <Text style={styles.description} numberOfLines={4}>
                                {details.description}
                            </Text>
                        )}
                        {directors.length > 0 && (
                            <Text style={styles.people} numberOfLines={1}>
                                <Text style={styles.label}>Dirección: </Text>
                                {directors.join(', ')}
                            </Text>
                        )}
                    </View>
                </View>

                {isSeries && seasons.length > 0 && (
                    <View style={styles.section} onLayout={sectionLayout('episodes')}>
                        <Text style={styles.sectionTitle}>Episodios</Text>

                        <FocusRow>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.seasons}>
                                {seasons.map((season) => (
                                    <SeasonTab
                                        key={season.id}
                                        season={season}
                                        selected={season.id === seasonId}
                                        onPress={() => onSelectSeason(season.id)}
                                        onFocus={() => scrollToSection('episodes')}
                                    />
                                ))}
                            </ScrollView>
                        </FocusRow>

                        {episodes === null ? (
                            <ActivityIndicator color="#fff" style={styles.loading} />
                        ) : episodes.length === 0 ? (
                            <Text style={styles.people}>No hay episodios en esta temporada.</Text>
                        ) : (
                            <ScrollView
                                // Otra temporada: otra fila, que empieza en el episodio que toca ver.
                                key={seasonId ?? 'none'}
                                ref={episodeRow}
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentOffset={{
                                    x: Math.max(0, highlightedIndex) * (episodeWidth + ROW_GAP),
                                    y: 0,
                                }}
                                style={styles.row}
                                contentContainerStyle={styles.rowContent}
                            >
                                {episodes.map((episode, index) => (
                                    <EpisodeCard
                                        key={episode.id}
                                        episode={episode}
                                        width={episodeWidth}
                                        highlighted={episode.id === target?.itemId}
                                        onPress={() => onPlayEpisode(episode)}
                                        onFocus={() => {
                                            scrollToSection('episodes');
                                            // La tarjeta enfocada queda a la izquierda, como en las filas.
                                            episodeRow.current?.scrollTo({
                                                x: index * (episodeWidth + ROW_GAP),
                                                animated: true,
                                            });
                                        }}
                                    />
                                ))}
                            </ScrollView>
                        )}
                    </View>
                )}

                {actors.length > 0 && (
                    <View style={styles.section} onLayout={sectionLayout('cast')}>
                        <Text style={styles.sectionTitle}>Reparto</Text>
                        <ScrollView
                            ref={castRow}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            style={styles.row}
                            contentContainerStyle={styles.rowContent}
                        >
                            {actors.map((person, index) => (
                                <CastCard
                                    key={`${person.id ?? person.name}-${index}`}
                                    person={person}
                                    onFocus={() => {
                                        scrollToSection('cast');
                                        castRow.current?.scrollTo({
                                            x: index * (CAST_WIDTH + ROW_GAP),
                                            animated: true,
                                        });
                                    }}
                                />
                            ))}
                        </ScrollView>
                    </View>
                )}
            </Animated.ScrollView>
        </Animated.View>
    );
}

/** Temporada: el foco la rellena de blanco; la elegida, con borde (como los filtros). */
function SeasonTab({
    season,
    selected,
    onPress,
    onFocus,
}: {
    season: Season;
    selected: boolean;
    onPress: () => void;
    onFocus: () => void;
}) {
    return (
        <Pressable
            onPress={onPress}
            onFocus={onFocus}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={season.title}
            style={({ focused }) => [styles.season, selected && styles.seasonSelected, focused && styles.buttonFocused]}
        >
            {({ focused }) => (
                <Text style={[styles.seasonText, focused && styles.buttonTextFocused]}>{season.title}</Text>
            )}
        </Pressable>
    );
}

/** Episodio empezado y sin terminar. */
function inProgress(episode: Episode): boolean {
    return episode.progress !== undefined && episode.progress > 0 && !episode.watched;
}

/** Tarjeta 16:9 de episodio (como las de "Continuar viendo"): imagen, progreso, número y título. */
function EpisodeCard({
    episode,
    width,
    highlighted,
    onPress,
    onFocus,
}: {
    episode: Episode;
    width: number;
    highlighted: boolean;
    onPress: () => void;
    onFocus: () => void;
}) {
    const [focused, setFocused] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);
    const started = inProgress(episode);
    const badge = highlighted ? (started ? 'Continuar' : 'Siguiente') : undefined;
    const left =
        started && episode.runtime
            ? Math.max(1, Math.round(episode.runtime * (1 - (episode.progress ?? 0) / 100)))
            : undefined;
    const duration = left ? `Quedan ${left} min` : episode.runtime ? `${episode.runtime} min` : undefined;

    return (
        <Pressable
            onPress={onPress}
            onFocus={() => {
                setFocused(true);
                onFocus();
            }}
            onBlur={() => setFocused(false)}
            accessibilityRole="button"
            accessibilityLabel={`Episodio ${episode.episodeNumber}, ${episode.title}${episode.watched ? ', visto' : ''}${badge ? `, ${badge.toLowerCase()}` : ''}`}
            style={[styles.episode, { width }, focused && styles.cardFocused]}
        >
            <View style={[styles.thumb, focused && styles.thumbFocused]}>
                {episode.image && !imageFailed && (
                    <Image
                        source={{ uri: episode.image }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        resizeMethod="resize"
                        onError={() => setImageFailed(true)}
                    />
                )}
                {started && (
                    <View style={styles.track}>
                        <View style={[styles.fill, { width: `${episode.progress}%` }]} />
                    </View>
                )}
                {episode.watched && (
                    <View style={styles.watched}>
                        <Ionicons name="checkmark" size={14} color="#000" />
                    </View>
                )}
            </View>

            <View style={styles.episodeHeader}>
                {badge && <Text style={styles.badge}>{badge}</Text>}
                <Text style={styles.episodeTitle} numberOfLines={1}>
                    {episode.episodeNumber}. {episode.title}
                </Text>
            </View>
            {duration && <Text style={[styles.episodeMeta, started && styles.episodeMetaStarted]}>{duration}</Text>}
            {episode.description && (
                <Text style={styles.episodeDescription} numberOfLines={2}>
                    {episode.description}
                </Text>
            )}
        </Pressable>
    );
}

/** Actor: foto redonda (o su inicial), nombre y personaje. Solo informativo. */
function CastCard({ person, onFocus }: { person: Person; onFocus: () => void }) {
    const [focused, setFocused] = useState(false);
    const [imageFailed, setImageFailed] = useState(false);

    return (
        <Pressable
            focusable
            onFocus={() => {
                setFocused(true);
                onFocus();
            }}
            onBlur={() => setFocused(false)}
            accessibilityLabel={person.role ? `${person.name}, ${person.role}` : person.name}
            style={styles.cast}
        >
            <View style={[styles.photo, focused && styles.photoFocused]}>
                {person.image && !imageFailed ? (
                    <Image
                        source={{ uri: person.image }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        resizeMethod="resize"
                        onError={() => setImageFailed(true)}
                    />
                ) : (
                    <Text style={styles.initial}>{person.name.charAt(0).toUpperCase()}</Text>
                )}
            </View>
            <Text style={[styles.castName, focused && styles.castNameFocused]} numberOfLines={2}>
                {person.name}
            </Text>
            {person.role && (
                <Text style={styles.castRole} numberOfLines={1}>
                    {person.role}
                </Text>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    content: {
        paddingBottom: 40,
    },
    dim: {
        ...StyleSheet.absoluteFill,
        backgroundColor: '#000',
    },
    page: {
        justifyContent: 'flex-end',
    },
    info: {
        marginLeft: LEFT,
        width: '45%',
        gap: 10,
        paddingBottom: 12,
    },
    logo: {
        marginBottom: 4,
    },
    hidden: {
        opacity: 0,
    },
    title: {
        color: '#fff',
        fontSize: 38,
        fontWeight: '800',
    },
    meta: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
    genres: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
    },
    // V12.7i: avance de lo que toca ver, sobre los botones.
    progressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 2,
    },
    progressTrack: {
        width: 220,
        height: 4,
        borderRadius: 2,
        backgroundColor: 'rgba(255,255,255,0.25)',
        overflow: 'hidden',
    },
    progressFill: {
        height: 4,
        backgroundColor: '#ef4444',
    },
    progressText: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
        fontWeight: '600',
    },
    buttons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginVertical: 4,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: BUTTON_HEIGHT,
        paddingHorizontal: 18,
        borderRadius: 8,
        backgroundColor: 'rgba(63,63,70,0.8)',
    },
    play: {
        minWidth: 170,
    },
    round: {
        width: BUTTON_HEIGHT,
        paddingHorizontal: 0,
        borderRadius: BUTTON_HEIGHT / 2,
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
    notice: {
        color: '#fca5a5',
        fontSize: tvFont(14),
    },
    description: {
        color: '#e4e4e7',
        fontSize: tvFont(14),
        lineHeight: tvFont(14) + 7,
    },
    people: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
    },
    label: {
        color: '#a1a1aa',
    },
    section: {
        gap: 12,
        paddingTop: 16,
    },
    sectionTitle: {
        marginLeft: LEFT,
        color: '#fff',
        fontSize: 20,
        fontWeight: '700',
    },
    seasons: {
        gap: 10,
        paddingHorizontal: LEFT,
    },
    season: {
        height: 34,
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 8,
        borderWidth: 2,
        borderColor: 'transparent',
        backgroundColor: 'rgba(63,63,70,0.8)',
    },
    seasonSelected: {
        borderColor: '#fff',
    },
    seasonText: {
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
    loading: {
        alignSelf: 'flex-start',
        marginLeft: LEFT,
        marginVertical: 24,
    },
    // Con espacio arriba y abajo para el aumento de la tarjeta enfocada.
    row: {
        overflow: 'visible',
    },
    rowContent: {
        gap: ROW_GAP,
        paddingHorizontal: LEFT,
        paddingVertical: 8,
    },
    episode: {
        gap: 4,
    },
    cardFocused: {
        transform: [{ scale: 1.05 }],
    },
    thumb: {
        aspectRatio: 16 / 9,
        borderRadius: 10,
        borderWidth: 3,
        borderColor: 'transparent',
        overflow: 'hidden',
        backgroundColor: '#27272a',
    },
    thumbFocused: {
        borderColor: '#fff',
    },
    track: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 4,
        backgroundColor: 'rgba(255,255,255,0.25)',
    },
    fill: {
        height: 4,
        backgroundColor: '#ef4444',
    },
    watched: {
        position: 'absolute',
        top: 6,
        right: 6,
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    episodeHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    badge: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        overflow: 'hidden',
        backgroundColor: '#dc2626',
    },
    episodeTitle: {
        flex: 1,
        color: '#fff',
        fontSize: tvFont(14),
        fontWeight: '600',
    },
    episodeMeta: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
    },
    episodeMetaStarted: {
        color: '#f87171',
    },
    episodeDescription: {
        color: '#d4d4d8',
        fontSize: tvFont(12),
    },
    cast: {
        width: CAST_WIDTH,
        alignItems: 'center',
        gap: 6,
    },
    photo: {
        width: 88,
        height: 88,
        borderRadius: 44,
        borderWidth: 3,
        borderColor: 'transparent',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#27272a',
    },
    photoFocused: {
        borderColor: '#fff',
    },
    initial: {
        color: '#a1a1aa',
        fontSize: 30,
        fontWeight: '700',
    },
    castName: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
        fontWeight: '600',
        textAlign: 'center',
    },
    castNameFocused: {
        color: '#fff',
    },
    castRole: {
        color: '#a1a1aa',
        fontSize: tvFont(12),
        textAlign: 'center',
    },
});
