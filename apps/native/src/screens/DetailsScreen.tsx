import Ionicons from '@expo/vector-icons/Ionicons';
import { getMediaDetails } from '@jellyfin-cinema/core/jellyfin/details';
import { getPlayLabel, resolvePlayTarget, type PlayTarget } from '@jellyfin-cinema/core/jellyfin/playTarget';
import { getEpisodes, getSeasons } from '@jellyfin-cinema/core/jellyfin/series';
import { setFavorite } from '@jellyfin-cinema/core/jellyfin/userData';
import type { Episode, MediaDetailsData, Season } from '@jellyfin-cinema/core/types/media';
import { router, useIsFocused } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Image,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
    type NativeScrollEvent,
    type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../components/Chip';
import { EpisodeRow } from '../components/EpisodeRow';
import { ExpandableText } from '../components/ExpandableText';
import { FocusButton } from '../components/FocusButton';
import { FocusRow } from '../components/FocusRow';
import { ScreenStatus } from '../components/ScreenStatus';
import { TrailerBackdrop, TrailerSoundButton } from '../components/TrailerBackdrop';
import { TvDetails } from '../components/TvDetails';
import { useAppActive } from '../hooks/useAppActive';
import { classifyError } from '../jellyfin/client';
import type { StoredSession } from '../jellyfin/session';
import { openPlayer } from '../navigation';
import { formatRuntime } from '../theme/format';
import { SHOW_FOCUS, TV_SAFE_RIGHT, tvFont } from '../theme/tv';

interface Props {
    mediaId: string;
    session: StoredSession;
    /** Aumenta al volver a la pantalla (p. ej. desde el reproductor): recargar progreso. */
    refreshKey: number;
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; details: MediaDetailsData; target: PlayTarget | null; seasons: Season[] };

/**
 * Detalles de una película o serie (V12.3c), como el modal de la web: fondo,
 * datos, Reproducir/Continuar (`resolvePlayTarget` + `getPlayLabel` de
 * `core`), Mi lista y, en series, temporadas y episodios.
 */
export function DetailsScreen({ mediaId, session, refreshKey }: Props) {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    // Móvil: franja negra bajo la barra de estado que aparece al desplazarse (V12.6a).
    const scrollY = useRef(new Animated.Value(0)).current;
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const [seasonId, setSeasonId] = useState<string | null>(null);
    const [episodes, setEpisodes] = useState<{ seasonId: string; items: Episode[] } | null>(null);
    const [favorite, setFavoriteState] = useState<boolean | undefined>();
    const [favoriteBusy, setFavoriteBusy] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [logoFailed, setLogoFailed] = useState(false);
    // Tráiler en la cabecera del móvil (V12.6c), como la web: con sonido
    // (se abrió con un toque) y se detiene al bajar, cambiar de pantalla o
    // salir de la app.
    const isFocused = useIsFocused();
    const appActive = useAppActive();
    const [headerVisible, setHeaderVisible] = useState(true);
    const [trailerMuted, setTrailerMuted] = useState(false);
    const [trailerPlaying, setTrailerPlaying] = useState(false);

    // Detalles, qué reproducir y temporadas.
    useEffect(() => {
        let cancelled = false;

        (async () => {
            const details = await getMediaDetails(mediaId, session);
            const isSeries = details.type === 'series';
            const [target, seasons] = await Promise.all([
                resolvePlayTarget(details, session),
                isSeries ? getSeasons(details.id, session) : Promise.resolve([] as Season[]),
            ]);

            return { details, target, seasons };
        })()
            .then(({ details, target, seasons }) => {
                if (cancelled) return;

                setState({ status: 'ready', details, target, seasons });
                setFavoriteState(details.isFavorite);
                // Temporada inicial: la del episodio que toca ver (o la primera).
                setSeasonId(
                    (current) =>
                        current ??
                        seasons.find((season) => season.seasonNumber === target?.seasonNumber)?.id ??
                        seasons[0]?.id ??
                        null
                );
            })
            .catch((error: unknown) => {
                if (cancelled) return;

                setState({
                    status: 'error',
                    message:
                        classifyError(error) === 'network'
                            ? 'No se pudo conectar con el servidor.'
                            : 'No se pudieron cargar los detalles.',
                });
            });

        return () => {
            cancelled = true;
        };
    }, [mediaId, session, refreshKey, attempt]);

    // TV: si los detalles tardan, se muestra el círculo de carga.
    const [slowLoading, setSlowLoading] = useState(false);

    useEffect(() => {
        setSlowLoading(false);
        if (state.status !== 'loading') return;

        const timer = setTimeout(() => setSlowLoading(true), 1500);

        return () => clearTimeout(timer);
    }, [state.status]);

    // Episodios de la temporada elegida.
    const seriesId = state.status === 'ready' && state.details.type === 'series' ? state.details.id : null;

    useEffect(() => {
        if (!seriesId || !seasonId) return;

        let cancelled = false;

        getEpisodes(seriesId, seasonId, session)
            .then((items) => {
                if (!cancelled) setEpisodes({ seasonId, items });
            })
            .catch(() => {
                if (!cancelled) setEpisodes({ seasonId, items: [] });
            });

        return () => {
            cancelled = true;
        };
    }, [seriesId, seasonId, session, refreshKey]);

    if (state.status === 'loading' && Platform.isTV) {
        // TV (V12.7e2): negro mientras carga (sin flecha); el círculo, solo si tarda.
        return <View style={styles.container}>{slowLoading && <ScreenStatus status="loading" />}</View>;
    }

    if (state.status !== 'ready') {
        return (
            <View style={styles.container}>
                <BackButton />
                {state.status === 'loading' ? (
                    <ScreenStatus status="loading" />
                ) : (
                    <ScreenStatus
                        status="error"
                        message={state.message}
                        onRetry={() => {
                            setState({ status: 'loading' });
                            setAttempt((value) => value + 1);
                        }}
                    />
                )}
            </View>
        );
    }

    const { details, target, seasons } = state;
    const isSeries = details.type === 'series';
    const meta = [
        details.year ? String(details.year) : undefined,
        formatRuntime(details.runtime),
        details.officialRating,
        details.rating ? `★ ${details.rating.toFixed(1)}` : undefined,
    ].filter(Boolean);
    const cast = (details.cast ?? []).slice(0, 8).map((person) => person.name);
    const seasonEpisodes = episodes?.seasonId === seasonId ? episodes.items : null;

    const handlePlay = () => {
        if (target) {
            openPlayer(target.itemId);
        } else {
            setNotice('Esta serie no tiene episodios para reproducir.');
        }
    };

    const toggleFavorite = () => {
        if (favoriteBusy) return;

        const next = !favorite;

        // Optimista, como la web (V5.3): si falla se revierte y se avisa.
        setFavoriteState(next);
        setFavoriteBusy(true);
        setNotice(null);

        setFavorite(details.id, next, session)
            .then((confirmed) => setFavoriteState(confirmed))
            .catch(() => {
                setFavoriteState(!next);
                setNotice('No se pudo actualizar Mi lista. Inténtalo de nuevo.');
            })
            .finally(() => setFavoriteBusy(false));
    };

    // TV (V12.7e): detalles a pantalla completa con su propio diseño.
    if (Platform.isTV) {
        return (
            <TvDetails
                details={details}
                target={target}
                seasons={seasons}
                seasonId={seasonId}
                onSelectSeason={setSeasonId}
                episodes={seasonEpisodes}
                favorite={favorite}
                onToggleFavorite={toggleFavorite}
                onPlay={handlePlay}
                onPlayFromStart={() => target && openPlayer(target.itemId, { fromStart: true })}
                onPlayEpisode={(episode) => openPlayer(episode.id)}
                notice={notice}
                session={session}
                active={isFocused && appActive}
            />
        );
    }

    // Móvil (V12.6b): cabecera más alta con el logo del título encima, como el hero.
    const backdropHeight = Platform.isTV ? Math.min(width * 0.5625, 520) : Math.round(width * 0.8);
    const heroTitle = !Platform.isTV;

    return (
        <View style={styles.container}>
            <Animated.ScrollView
                style={styles.container}
                contentContainerStyle={styles.content}
                onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
                    useNativeDriver: true,
                    listener: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
                        setHeaderVisible(event.nativeEvent.contentOffset.y < backdropHeight * 0.6),
                })}
                scrollEventThrottle={16}
            >
                <View style={[styles.backdrop, { height: backdropHeight }]}>
                    {details.backdrop && (
                        <Image source={{ uri: details.backdrop }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    )}
                    {heroTitle ? (
                        <>
                            <TrailerBackdrop
                                key={details.id}
                                itemId={details.id}
                                session={session}
                                width={width}
                                height={backdropHeight}
                                enabled={isFocused && appActive && headerVisible}
                                muted={trailerMuted}
                                onPlayingChange={setTrailerPlaying}
                            />
                            <LinearGradient
                                colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
                                style={[styles.topShade, { height: insets.top + 90 }]}
                                pointerEvents="none"
                            />
                            <LinearGradient
                                colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)', '#000']}
                                locations={[0, 0.55, 1]}
                                style={styles.bottomShade}
                                pointerEvents="none"
                            />
                            <View style={styles.heroTitle} pointerEvents="none">
                                {details.logo && !logoFailed ? (
                                    <Image
                                        source={{ uri: details.logo }}
                                        style={[styles.logo, { width: width * 0.7 }]}
                                        resizeMode="contain"
                                        onError={() => setLogoFailed(true)}
                                        accessibilityLabel={details.title}
                                    />
                                ) : (
                                    <Text style={styles.heroTitleText} numberOfLines={2}>
                                        {details.title}
                                    </Text>
                                )}
                            </View>
                        </>
                    ) : (
                        <View style={styles.shade} />
                    )}
                    <BackButton />
                    {heroTitle && trailerPlaying && (
                        <TrailerSoundButton
                            muted={trailerMuted}
                            onPress={() => setTrailerMuted((value) => !value)}
                            style={styles.sound}
                        />
                    )}
                </View>

                <View style={styles.body}>
                    {!heroTitle && <Text style={styles.title}>{details.title}</Text>}
                    {meta.length > 0 && <Text style={styles.meta}>{meta.join(' · ')}</Text>}
                    {details.genres && details.genres.length > 0 && (
                        <Text style={styles.genres}>{details.genres.join(', ')}</Text>
                    )}

                    <View style={[styles.actions, heroTitle && styles.actionsPhone]}>
                        <FocusButton
                            label={getPlayLabel(target)}
                            variant="primary"
                            onPress={handlePlay}
                            hasTVPreferredFocus
                            style={heroTitle ? styles.playPhone : styles.play}
                        >
                            <View style={styles.buttonContent}>
                                <Ionicons name="play" size={18} color="#000" />
                                <Text style={styles.playText}>{getPlayLabel(target)}</Text>
                            </View>
                        </FocusButton>

                        <FocusButton
                            label={favorite ? 'Quitar de Mi lista' : 'Añadir a Mi lista'}
                            onPress={toggleFavorite}
                        >
                            <View style={styles.buttonContent}>
                                <Ionicons name={favorite ? 'checkmark' : 'add'} size={18} color="#fff" />
                                <Text style={styles.listText}>Mi lista</Text>
                            </View>
                        </FocusButton>
                    </View>

                    {notice && <Text style={styles.notice}>{notice}</Text>}

                    {/* Móvil (V12.6f): sinopsis plegada a 3 líneas con "Más". */}
                    {details.description &&
                        (heroTitle ? (
                            <ExpandableText text={details.description} style={styles.description} />
                        ) : (
                            <Text style={styles.description}>{details.description}</Text>
                        ))}

                    {details.directors && details.directors.length > 0 && (
                        <Text style={styles.people}>
                            <Text style={styles.label}>Dirección: </Text>
                            {details.directors.map((person) => person.name).join(', ')}
                        </Text>
                    )}
                    {cast.length > 0 && (
                        <Text style={styles.people}>
                            <Text style={styles.label}>Reparto: </Text>
                            {cast.join(', ')}
                        </Text>
                    )}

                    {isSeries && seasons.length > 0 && (
                        <View style={styles.episodes}>
                            <Text style={styles.sectionTitle}>Episodios</Text>

                            <FocusRow>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    style={styles.chipsRow}
                                    contentContainerStyle={styles.chips}
                                >
                                    {seasons.map((season) => (
                                        <Chip
                                            key={season.id}
                                            label={season.title}
                                            selected={season.id === seasonId}
                                            onPress={() => setSeasonId(season.id)}
                                        />
                                    ))}
                                </ScrollView>
                            </FocusRow>

                            {seasonEpisodes === null ? (
                                <ActivityIndicator color="#fff" style={styles.loadingEpisodes} />
                            ) : seasonEpisodes.length === 0 ? (
                                <Text style={styles.people}>No hay episodios en esta temporada.</Text>
                            ) : (
                                // Móvil (V12.6f): las miniaturas alineadas con el texto
                                // (la fila tiene 8 de relleno para el resaltado).
                                <View style={heroTitle && styles.episodeListPhone}>
                                    {seasonEpisodes.map((episode) => (
                                        <EpisodeRow
                                            key={episode.id}
                                            episode={episode}
                                            highlighted={episode.id === target?.itemId}
                                            onPress={(pressed) => openPlayer(pressed.id)}
                                        />
                                    ))}
                                </View>
                            )}
                        </View>
                    )}
                </View>
            </Animated.ScrollView>

            {!Platform.isTV && insets.top > 0 && (
                <Animated.View
                    pointerEvents="none"
                    style={[
                        styles.statusBar,
                        {
                            height: insets.top,
                            opacity: scrollY.interpolate({
                                inputRange: [Math.max(0, backdropHeight - insets.top * 3), backdropHeight - insets.top],
                                outputRange: [0, 1],
                                extrapolate: 'clamp',
                            }),
                        },
                    ]}
                />
            )}
        </View>
    );
}

/** Volver (también con el botón Atrás del móvil o del mando). */
function BackButton() {
    return (
        <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            style={({ focused, pressed }) => [styles.back, ((SHOW_FOCUS && focused) || pressed) && styles.backFocused]}
        >
            <Ionicons name="arrow-back" size={22} color="#fff" />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    content: {
        paddingBottom: 32,
    },
    statusBar: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: '#000',
    },
    backdrop: {
        width: '100%',
        backgroundColor: '#18181b',
    },
    shade: {
        ...StyleSheet.absoluteFill,
        backgroundColor: 'rgba(0,0,0,0.35)',
    },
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
        height: '55%',
    },
    heroTitle: {
        position: 'absolute',
        left: 24,
        right: 24,
        bottom: 8,
        alignItems: 'center',
    },
    logo: {
        height: 96,
    },
    sound: {
        right: 16,
        bottom: 12,
    },
    heroTitleText: {
        color: '#fff',
        fontSize: 30,
        fontWeight: '800',
        textAlign: 'center',
    },
    back: {
        position: 'absolute',
        top: 36,
        left: 16,
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.6)',
        borderWidth: 2,
        borderColor: 'transparent',
    },
    backFocused: {
        borderColor: '#fff',
    },
    body: {
        paddingLeft: 24,
        // TV: margen derecho de seguridad (overscan), V12.5c.
        paddingRight: 24 + TV_SAFE_RIGHT,
        gap: 12,
        marginTop: 16,
    },
    title: {
        color: '#fff',
        fontSize: 26,
        fontWeight: '700',
    },
    meta: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
    },
    genres: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
    },
    actions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 4,
    },
    play: {
        minWidth: 160,
    },
    // Móvil: "Reproducir" ocupa el ancho que deja "Mi lista".
    actionsPhone: {
        flexWrap: 'nowrap',
    },
    playPhone: {
        flex: 1,
    },
    buttonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    playText: {
        color: '#000',
        fontSize: 15,
        fontWeight: '700',
    },
    listText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    notice: {
        color: '#fca5a5',
        fontSize: tvFont(14),
    },
    description: {
        color: '#e4e4e7',
        fontSize: 15,
        lineHeight: 22,
    },
    people: {
        color: '#d4d4d8',
        fontSize: tvFont(13),
    },
    label: {
        color: '#a1a1aa',
    },
    episodes: {
        gap: 10,
        marginTop: 12,
    },
    sectionTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    // Las temporadas llegan hasta los bordes (el margen va dentro, V12.6a).
    chipsRow: {
        marginLeft: -24,
        marginRight: -(24 + TV_SAFE_RIGHT),
    },
    chips: {
        gap: 8,
        paddingLeft: 24,
        paddingRight: 24 + TV_SAFE_RIGHT,
    },
    episodeListPhone: {
        marginHorizontal: -8,
        gap: 4,
    },
    loadingEpisodes: {
        marginTop: 16,
    },
});
