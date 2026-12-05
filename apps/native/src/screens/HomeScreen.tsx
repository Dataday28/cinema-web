import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroCarousel, useHeroHeight, useHeroVisibility } from '../components/HeroCarousel';
import { PosterRow, useLandscapeCardWidth, useRowCardWidth } from '../components/PosterRow';
import { ProfileMenu } from '../components/ProfileMenu';
import { ScreenStatus } from '../components/ScreenStatus';
import { RowSkeleton, SkeletonBlock, SkeletonPulse } from '../components/Skeleton';
import { TvHero, TvHeroSkeleton, useTvPreviewItem } from '../components/TvPreview';
import { useTvMenuScroll } from '../context/TvMenu';
import { usePlayItem } from '../hooks/usePlayItem';
import { classifyError } from '../jellyfin/client';
import { getGenreRows, getHomeRows, type GenreRow, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { tvFont } from '../theme/tv';

/** TV: alto visible bajo el hero (el título y el principio de la primera fila). */
const TV_HERO_PEEK = 80;

interface Props {
    session: StoredSession;
    onLogout: () => void;
    onChangeServer: () => void;
    /** Aumenta al recuperarse la conexión: si Inicio quedó en error, recarga solo. */
    reconnectCount: number;
    /** Aumenta al volver a la pantalla (p. ej. desde el reproductor): recarga el progreso. */
    refreshKey: number;
}

interface HomeData {
    featured: MediaItem[];
    continueWatching: PosterItem[];
    recentlyAdded: PosterItem[];
    movies: PosterItem[];
    series: PosterItem[];
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: HomeData };

export function HomeScreen({ session, onLogout, onChangeServer, reconnectCount, refreshKey }: Props) {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const { resolvingKey, notice, play } = usePlayItem(session);
    const insets = useSafeAreaInsets();
    const hero = useHeroVisibility();
    const tvMenuScroll = useTvMenuScroll();
    const heroHeight = useHeroHeight();
    const posterWidth = useRowCardWidth();
    const landscapeWidth = useLandscapeCardWidth();
    // Filas por género (móvil V12.6d, TV V12.7c): llegan después del resto, sin
    // bloquear Inicio; mientras tanto, esqueletos. `null` = cargando.
    const [genreRows, setGenreRows] = useState<GenreRow[] | null>(null);

    useEffect(() => {
        let cancelled = false;

        getGenreRows(session)
            .then((rows) => {
                if (!cancelled) setGenreRows(rows);
            })
            .catch(() => {
                // Son un extra: si fallan, Inicio sigue sin ellas.
                if (!cancelled) setGenreRows([]);
            });

        return () => {
            cancelled = true;
        };
    }, [session]);

    const load = useCallback(async () => {
        try {
            const data = await getHomeRows(session);

            // Al recargar (volver del reproductor) se conservan los mismos destacados.
            setState((previous) => ({
                status: 'ready',
                data: {
                    ...data,
                    featured:
                        previous.status === 'ready' && previous.data.featured.length > 0
                            ? previous.data.featured
                            : data.featured,
                },
            }));
        } catch (error) {
            // Un 401 lo gestiona el interceptor global (sesión caducada → login).
            setState({
                status: 'error',
                message:
                    classifyError(error) === 'network'
                        ? 'No se pudo conectar con el servidor.'
                        : 'No se pudo cargar la biblioteca.',
            });
        }
    }, [session]);

    // También al volver a la pantalla (refreshKey): las filas se sustituyen sin
    // pasar por "cargando" para no perder la posición ni el foco.
    useEffect(() => {
        void load();
    }, [load, refreshKey]);

    // Volvió la conexión: recargar solo si Inicio se quedó con error (como la web, V6.3).
    const reloadIfFailed = useEffectEvent(() => {
        if (state.status === 'error') void load();
    });

    useEffect(() => {
        if (reconnectCount > 0) reloadIfFailed();
    }, [reconnectCount]);

    const retry = () => {
        setState({ status: 'loading' });
        void load();
    };

    // "Continuar viendo" reproduce directamente (como la web, V3.3); el resto abre los detalles.
    // "Continuar viendo" en tarjetas horizontales (móvil V12.6d, TV V12.7a). Móvil: como la
    // web, filas de Películas, Series y géneros.
    const details = (item: PosterItem) => openDetails(item.media.id);
    const rows =
        state.status === 'ready'
            ? [
                  {
                      key: 'continue',
                      title: 'Continuar viendo',
                      items: state.data.continueWatching,
                      onPress: play,
                      landscape: true,
                  },
                  { key: 'recent', title: 'Añadidas recientemente', items: state.data.recentlyAdded, onPress: details },
                  { key: 'movies', title: 'Películas', items: state.data.movies, onPress: details },
                  { key: 'series', title: 'Series', items: state.data.series, onPress: details },
                  ...(genreRows ?? []).map((row) => ({
                      key: `genre-${row.id}`,
                      title: row.title,
                      items: row.items,
                      onPress: details,
                  })),
              ].filter((row) => row.items.length > 0)
            : [];
    const featured = state.status === 'ready' ? state.data.featured : [];
    const mobileHero = !Platform.isTV && featured.length > 0;
    // TV (V12.7c): hero con los destacados y, al bajar, vista previa de la tarjeta enfocada.
    const preview = useTvPreviewItem();
    const tvHero = Platform.isTV && featured.length > 0;
    // Destacado como tarjeta, para reproducirlo como el resto (`usePlayItem`).
    const playFeatured = (media: MediaItem) => play({ key: `hero-${media.id}`, title: media.title, media });
    // TV: posición de cada fila, para subir la fila enfocada arriba del área de filas.
    const tvScroll = useRef<ComponentRef<typeof ScrollView>>(null);
    const rowTops = useRef<Record<string, number>>({});
    // TV (V12.7e2): con otra pantalla encima (detalles, reproductor) se ignoran
    // los cambios de foco de Inicio (Android lo movía al hero, que subía la lista
    // y, al volver, se veía bajar hasta la tarjeta). Al volver se recupera la
    // fila enfocada sin animación.
    const tvAway = useRef(false);
    const lastRow = useRef<string | null>(null);
    const { setHeroMode } = preview;

    useFocusEffect(
        useCallback(() => {
            if (tvAway.current) {
                tvAway.current = false;

                const top = lastRow.current ? rowTops.current[lastRow.current] : undefined;

                if (top !== undefined) {
                    setHeroMode(false);
                    tvScroll.current?.scrollTo({ y: Math.max(0, top - 4), animated: false });
                }
            }

            return () => {
                tvAway.current = true;
            };
        }, [setHeroMode])
    );

    const focusRow = (key: string) => (item: PosterItem) => {
        if (tvAway.current) return;

        lastRow.current = key;
        preview.onFocusItem(item);

        const top = rowTops.current[key];

        if (top !== undefined) tvScroll.current?.scrollTo({ y: Math.max(0, top - 4), animated: true });
    };

    // TV: sin cabecera; el perfil está en el menú superior (V12.7b).
    const header = Platform.isTV ? null : (
        // Móvil (V12.6b): nombre de la app y menú de perfil, encima del hero.
        <View style={styles.mobileHeader}>
            <Text style={styles.brand}>Jellyfin Cinema</Text>
            <ProfileMenu username={session.username} onChangeServer={onChangeServer} onLogout={onLogout} />
        </View>
    );

    // TV (V12.7c): hero casi a pantalla completa que, al bajar a las filas, se
    // convierte en la vista previa del título enfocado; el menú superior va encima.
    if (Platform.isTV) {
        return (
            <View style={styles.container}>
                {/* Al entrar en la app, esqueleto con la forma del hero (V12.7i). */}
                {state.status === 'loading' ? (
                    <TvHeroSkeleton peek={TV_HERO_PEEK} />
                ) : (
                    <TvHero
                        featured={featured}
                        session={session}
                        previewStore={preview.store}
                        previewFallback={rows[0]?.items[0]?.media ?? null}
                        heroMode={preview.heroMode}
                        setHeroMode={preview.setHeroMode}
                        peek={TV_HERO_PEEK}
                        onPlay={playFeatured}
                        onDetails={(media) => openDetails(media.id)}
                        loadingId={resolvingKey?.startsWith('hero-') ? resolvingKey.slice(5) : null}
                        onHeroFocus={() => {
                            lastRow.current = null;
                            tvScroll.current?.scrollTo({ y: 0, animated: true });
                        }}
                        preferFocus
                    />
                )}

                <ScrollView
                    ref={tvScroll}
                    style={styles.tvRows}
                    contentContainerStyle={styles.tvRowsContent}
                    onScroll={tvMenuScroll}
                    scrollEventThrottle={100}
                >
                    {notice && <Text style={styles.notice}>{notice}</Text>}

                    {/* Esqueleto con la forma de las filas mientras carga (V12.7b2). */}
                    {state.status === 'loading' && (
                        <SkeletonPulse>
                            <View style={styles.skeletonRows}>
                                <RowSkeleton cardWidth={landscapeWidth} landscape titles={false} />
                                <RowSkeleton cardWidth={posterWidth} titles={false} />
                            </View>
                        </SkeletonPulse>
                    )}
                    {state.status === 'error' && <ScreenStatus status="error" message={state.message} onRetry={retry} />}
                    {state.status === 'ready' && rows.length === 0 && (
                        <ScreenStatus status="empty" title="No hay contenido en la biblioteca." />
                    )}

                    {/* La fila enfocada sube arriba del todo (sin filas a medias bajo la vista previa). */}
                    {rows.map((row, rowIndex) => (
                        <View
                            key={row.key}
                            onLayout={(event) => {
                                rowTops.current[row.key] = event.nativeEvent.layout.y;
                            }}
                        >
                            <PosterRow
                                title={row.title}
                                items={row.items}
                                onPress={row.onPress}
                                resolvingKey={resolvingKey}
                                preferFirstFocus={!tvHero && rowIndex === 0}
                                landscape={row.landscape}
                                showTitles={row.key === 'continue'}
                                onFocusItem={focusRow(row.key)}
                            />
                        </View>
                    ))}

                    {state.status === 'ready' && genreRows === null && (
                        <SkeletonPulse>
                            <RowSkeleton cardWidth={posterWidth} titles={false} />
                        </SkeletonPulse>
                    )}
                </ScrollView>
            </View>
        );
    }

    // Móvil: esqueleto con la forma de Inicio mientras carga (V12.6d).
    if (state.status === 'loading') {
        return (
            <ScrollView style={styles.container} contentContainerStyle={[styles.content, styles.contentWithHero]}>
                <SkeletonPulse>
                    <View style={{ height: heroHeight }}>
                        <SkeletonBlock width="100%" height={heroHeight} radius={0} />
                        <View style={[styles.skeletonHeader, { top: insets.top }]}>{header}</View>
                    </View>
                    <View style={styles.skeletonRows}>
                        <RowSkeleton cardWidth={landscapeWidth} landscape />
                        <RowSkeleton cardWidth={posterWidth} titles={false} />
                    </View>
                </SkeletonPulse>
            </ScrollView>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={[styles.content, mobileHero && styles.contentWithHero]}
            onScroll={mobileHero ? hero.onScroll : undefined}
            scrollEventThrottle={100}
        >
            {mobileHero ? (
                <HeroCarousel
                    items={featured}
                    onOpen={(item) => openDetails(item.id)}
                    header={header}
                    session={session}
                    visible={hero.visible}
                />
            ) : (
                header && <View style={{ paddingTop: insets.top }}>{header}</View>
            )}

            {notice && <Text style={styles.notice}>{notice}</Text>}

            {state.status === 'error' && <ScreenStatus status="error" message={state.message} onRetry={retry} />}
            {state.status === 'ready' && rows.length === 0 && (
                <ScreenStatus status="empty" title="No hay contenido en la biblioteca." />
            )}

            {rows.map((row, rowIndex) => (
                <PosterRow
                    key={row.key}
                    title={row.title}
                    items={row.items}
                    onPress={row.onPress}
                    resolvingKey={resolvingKey}
                    preferFirstFocus={rowIndex === 0}
                    landscape={row.landscape}
                    // Título y año solo en "Continuar viendo".
                    showTitles={row.key === 'continue'}
                />
            ))}

            {state.status === 'ready' && genreRows === null && (
                <SkeletonPulse>
                    <View style={styles.skeletonRows}>
                        <RowSkeleton cardWidth={posterWidth} titles={false} />
                        <RowSkeleton cardWidth={posterWidth} titles={false} />
                    </View>
                </SkeletonPulse>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    content: {
        paddingVertical: 24,
        gap: 24,
    },
    // El hero del móvil empieza arriba del todo, por detrás de la barra de estado.
    contentWithHero: {
        paddingTop: 0,
    },
    // TV: filas bajo la vista previa (V12.7c).
    tvRows: {
        flex: 1,
    },
    tvRowsContent: {
        paddingTop: 4,
        paddingBottom: 24,
        gap: 18,
    },
    skeletonHeader: {
        position: 'absolute',
        left: 0,
        right: 0,
    },
    skeletonRows: {
        gap: 24,
    },
    mobileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 8,
    },
    brand: {
        color: '#fff',
        fontSize: 20,
        fontWeight: '800',
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowRadius: 6,
    },
    notice: {
        color: '#fca5a5',
        fontSize: tvFont(14),
        paddingHorizontal: 24,
    },
});
