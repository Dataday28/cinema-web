import Ionicons from '@expo/vector-icons/Ionicons';
import { getGenres, getMediaByGenre, type JellyfinGenre } from '@jellyfin-cinema/core/jellyfin/library';
import { searchLibrary } from '@jellyfin-cinema/core/jellyfin/search';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FocusRow } from '../components/FocusRow';
import { PosterCard } from '../components/PosterCard';
import { useGridLayout } from '../components/PosterGrid';
import { PosterRow, useRowCardWidth } from '../components/PosterRow';
import { SearchBar } from '../components/SearchBar';
import { GridSkeleton, RowSkeleton, SkeletonBlock, SkeletonPulse } from '../components/Skeleton';
import { TV_KEYBOARD_WIDTH, TvKeyboard } from '../components/TvKeyboard';
import { useTvMenuScroll } from '../context/TvMenu';
import { usePlayItem } from '../hooks/usePlayItem';
import { classifyError } from '../jellyfin/client';
import { toPosterItem, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { SHOW_FOCUS, TV_TOP_MENU_HEIGHT, tvFont, useContentWidth } from '../theme/tv';

interface Props {
    session: StoredSession;
}

/** Como la web (V5.4): espera tras dejar de escribir y longitud mínima. */
const DEBOUNCE_MS = 300;
const MIN_LENGTH = 2;
/** Títulos de un género al explorarlo desde Buscar (sin paginar). */
const GENRE_ITEMS = 60;
/** TV: separación entre el teclado y los resultados, y columnas de las fichas de género. */
const TV_PANEL_GAP = 32;
const TV_GENRE_COLUMNS = 4;
/** TV (V12.7f2): resultados en cuadrícula de pósters grandes y juntos. */
const TV_GRID_COLUMNS = 4;
const TV_GRID_GAP = 8;
const TV_RESULTS_PADDING = 12;
/** Colores de las fichas de género (se repiten en orden). */
const GENRE_COLORS = ['#7f1d1d', '#1e3a8a', '#14532d', '#581c87', '#7c2d12', '#134e4a', '#701a75', '#3f3f46'];

interface SearchResult {
    query: string;
    movies: PosterItem[];
    series: PosterItem[];
    episodes: PosterItem[];
}

type GenreItems = { genreId: string; items: PosterItem[] } | { genreId: string; error: string };

function errorText(error: unknown, fallback: string): string {
    return classifyError(error) === 'network' ? 'No se pudo conectar con el servidor.' : fallback;
}

/**
 * Búsqueda (V12.3b) con `searchLibrary` de `core`: películas, series y
 * episodios en paralelo; cada tecla cancela la búsqueda anterior.
 * Móvil (V12.6g): caja con lupa y "x", esqueletos mientras busca y, sin
 * escribir nada, fichas de género para explorar la biblioteca.
 * TV (V12.7f): teclado propio a la izquierda (sin el del sistema) y, a la
 * derecha, los resultados en filas o, sin escribir nada, las fichas de género.
 */
export function SearchScreen({ session }: Props) {
    const [term, setTerm] = useState('');
    const [result, setResult] = useState<SearchResult | null>(null);
    const [failedQuery, setFailedQuery] = useState<{ query: string; message: string } | null>(null);
    const { resolvingKey, notice, play } = usePlayItem(session);
    const rowCardWidth = useRowCardWidth();
    const grid = useGridLayout();

    // Explorar por género.
    const [genres, setGenres] = useState<JellyfinGenre[]>([]);
    const [genre, setGenre] = useState<JellyfinGenre | null>(null);
    const [genreItems, setGenreItems] = useState<GenreItems | null>(null);
    const [genreAttempt, setGenreAttempt] = useState(0);
    // TV: al volver de un género, el foco vuelve a su ficha.
    const [lastGenreId, setLastGenreId] = useState<string | null>(null);

    const query = term.trim();
    const active = query.length >= MIN_LENGTH;

    useEffect(() => {
        if (!active) return;

        const controller = new AbortController();
        const timer = setTimeout(() => {
            searchLibrary(query, session, controller.signal)
                .then((found) => {
                    setResult({
                        query,
                        movies: found.movies.items.map(toPosterItem),
                        series: found.series.items.map(toPosterItem),
                        episodes: found.episodes.items.map(toPosterItem),
                    });
                    setFailedQuery(null);
                })
                .catch((error: unknown) => {
                    if (controller.signal.aborted) return;

                    setFailedQuery({ query, message: errorText(error, 'No se pudo completar la búsqueda.') });
                });
        }, DEBOUNCE_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [active, query, session]);

    // Géneros de películas y series (si fallan, simplemente no se muestran).
    useEffect(() => {
        let cancelled = false;

        getGenres(session)
            .then((list) => {
                if (!cancelled) setGenres(list);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [session]);

    useEffect(() => {
        if (!genre) return;

        let cancelled = false;

        getMediaByGenre({ ...session, genreId: genre.id, limit: GENRE_ITEMS })
            .then((page) => {
                if (!cancelled) setGenreItems({ genreId: genre.id, items: page.items.map(toPosterItem) });
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setGenreItems({ genreId: genre.id, error: errorText(error, 'No se pudo cargar este género.') });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [genre, genreAttempt, session]);

    // Estados derivados de lo que hay (sin setState en el efecto).
    const current = active && result?.query === query ? result : null;
    const error = active && failedQuery?.query === query ? failedQuery.message : null;
    const searching = active && !current && !error;
    const empty = current && current.movies.length + current.series.length + current.episodes.length === 0;
    const browsing = !active && genre !== null ? genre : null;
    const currentGenre = genre && genreItems?.genreId === genre.id ? genreItems : null;

    // Películas y series abren los detalles; los episodios se reproducen (como la web, V5.4).
    const details = (item: PosterItem) => openDetails(item.media.id);
    const rows = current
        ? [
              { key: 'movies', title: 'Películas', items: current.movies, onPress: details },
              { key: 'series', title: 'Series', items: current.series, onPress: details },
              { key: 'episodes', title: 'Episodios', items: current.episodes, onPress: play },
          ].filter((row) => row.items.length > 0)
        : [];

    // "Atrás" mientras se explora un género: volver a los géneros.
    const isFocused = useIsFocused();
    const exploringGenre = browsing !== null && isFocused;

    useEffect(() => {
        if (!exploringGenre) return;

        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            setGenre(null);
            return true;
        });

        return () => subscription.remove();
    }, [exploringGenre]);

    const tvMenuScroll = useTvMenuScroll();

    const changeTerm = (text: string) => {
        setTerm(text);
        // Al buscar se deja de explorar el género.
        if (text.trim().length >= MIN_LENGTH) setGenre(null);
    };
    const openGenre = (item: JellyfinGenre) => {
        setLastGenreId(item.id);
        setGenre(item);
    };

    // TV (V12.7f): teclado a la izquierda y resultados (o géneros) a la derecha.
    const contentWidth = useContentWidth();

    if (Platform.isTV) {
        const panelWidth = contentWidth - 24 - TV_KEYBOARD_WIDTH - TV_PANEL_GAP;
        const innerWidth = panelWidth - TV_RESULTS_PADDING * 2;
        const tileWidth = Math.floor((innerWidth - 14 * (TV_GENRE_COLUMNS - 1)) / TV_GENRE_COLUMNS);
        const posterWidth = Math.floor((innerWidth - TV_GRID_GAP * (TV_GRID_COLUMNS - 1)) / TV_GRID_COLUMNS);
        // V12.7f2: películas y series juntas en una cuadrícula (sin episodios).
        const found = current ? [...current.movies, ...current.series] : [];
        const posterGrid = (items: PosterItem[]) => (
            <FocusRow style={styles.tvGrid}>
                {items.map((item, index) => (
                    <PosterCard
                        key={item.key}
                        item={item}
                        width={posterWidth}
                        onPress={details}
                        showTitle={false}
                        hasTVPreferredFocus={browsing !== null && index === 0}
                    />
                ))}
            </FocusRow>
        );
        const gridSkeleton = (
            <SkeletonPulse>
                <View style={styles.tvGrid}>
                    {Array.from({ length: TV_GRID_COLUMNS * 2 }, (_, index) => (
                        <SkeletonBlock key={index} width={posterWidth} aspectRatio={2 / 3} radius={10} />
                    ))}
                </View>
            </SkeletonPulse>
        );

        return (
            <View style={styles.tvContainer}>
                <View style={styles.tvKeyboard}>
                    <TvKeyboard value={term} onChange={changeTerm} hasTVPreferredFocus />
                    {notice && <Text style={styles.notice}>{notice}</Text>}
                </View>

                <ScrollView
                    style={styles.tvResults}
                    contentContainerStyle={styles.tvResultsContent}
                    onScroll={tvMenuScroll}
                    scrollEventThrottle={100}
                >
                    {/* Lo escrito, sin caja: solo el texto (o la indicación). */}
                    <Text style={[styles.tvQuery, !term && styles.tvQueryPlaceholder]} numberOfLines={1}>
                        {term || 'Busca películas o series'}
                    </Text>

                    {!active && !genre && genres.length > 0 && (
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Explorar por género</Text>
                            <FocusRow style={styles.genreGridTv}>
                                {genres.map((item, index) => (
                                    <TvGenreTile
                                        key={item.id}
                                        name={item.name}
                                        color={GENRE_COLORS[index % GENRE_COLORS.length]}
                                        width={tileWidth}
                                        onPress={() => openGenre(item)}
                                        hasTVPreferredFocus={item.id === lastGenreId}
                                    />
                                ))}
                            </FocusRow>
                        </View>
                    )}

                    {browsing && (
                        <View style={styles.section}>
                            <View>
                                <Text style={styles.sectionTitle}>{browsing.name}</Text>
                                <Text style={styles.tvBackHint}>Atrás para volver a los géneros</Text>
                            </View>

                            {currentGenre === null ? (
                                gridSkeleton
                            ) : 'error' in currentGenre ? (
                                <Text style={styles.tvHint}>{currentGenre.error}</Text>
                            ) : currentGenre.items.length === 0 ? (
                                <Text style={styles.tvHint}>No hay títulos en este género.</Text>
                            ) : (
                                posterGrid(currentGenre.items)
                            )}
                        </View>
                    )}

                    {!active && !genre && genres.length === 0 && (
                        <Text style={styles.tvHint}>Escribe al menos {MIN_LENGTH} letras para buscar en tu biblioteca.</Text>
                    )}
                    {searching && gridSkeleton}
                    {error && <Text style={styles.tvHint}>{error}</Text>}
                    {current && found.length === 0 && (
                        <Text style={styles.tvHint}>No hay resultados para "{query}".</Text>
                    )}
                    {found.length > 0 && posterGrid(found)}
                </ScrollView>
            </View>
        );
    }

    return (
        <ScrollView
            contentContainerStyle={styles.content}
            onScroll={tvMenuScroll}
            scrollEventThrottle={100}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
        >
            <View style={styles.header}>
                <SearchBar
                    value={term}
                    onChangeText={changeTerm}
                    placeholder="Películas, series o episodios"
                    autoFocus
                />
                {notice && <Text style={styles.notice}>{notice}</Text>}
            </View>

            {/* Móvil sin escribir: explorar por género. */}
            {!active && !genre && genres.length > 0 && (
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, styles.inset]}>Explorar por género</Text>
                    <View style={styles.genreGrid}>
                        {genres.map((item, index) => (
                            <Pressable
                                key={item.id}
                                onPress={() => openGenre(item)}
                                accessibilityRole="button"
                                style={({ pressed }) => [
                                    styles.genreTile,
                                    { backgroundColor: GENRE_COLORS[index % GENRE_COLORS.length] },
                                    pressed && styles.pressed,
                                ]}
                            >
                                <Text style={styles.genreText} numberOfLines={2}>
                                    {item.name}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </View>
            )}

            {browsing && (
                <View style={styles.section}>
                    <Pressable
                        onPress={() => setGenre(null)}
                        accessibilityRole="button"
                        accessibilityLabel={`${browsing.name}. Volver a los géneros`}
                        hitSlop={8}
                        style={styles.genreBack}
                    >
                        <Ionicons name="chevron-back" size={22} color="#fff" />
                        <Text style={styles.sectionTitle}>{browsing.name}</Text>
                    </Pressable>

                    {currentGenre === null ? (
                        <View style={styles.inset}>
                            <GridSkeleton columns={grid.columns} cardWidth={grid.cardWidth} rows={2} />
                        </View>
                    ) : 'error' in currentGenre ? (
                        <View style={styles.message}>
                            <Text style={styles.messageText}>{currentGenre.error}</Text>
                            <Pressable onPress={() => setGenreAttempt((value) => value + 1)} hitSlop={8}>
                                <Text style={styles.link}>Reintentar</Text>
                            </Pressable>
                        </View>
                    ) : currentGenre.items.length === 0 ? (
                        <Text style={styles.hint}>No hay títulos en este género.</Text>
                    ) : (
                        <View style={styles.posterGrid}>
                            {currentGenre.items.map((item) => (
                                <PosterCard key={item.key} item={item} width={grid.cardWidth} onPress={details} />
                            ))}
                        </View>
                    )}
                </View>
            )}

            {!active && genres.length === 0 && !genre && (
                <Text style={styles.hint}>Escribe al menos {MIN_LENGTH} letras para buscar en tu biblioteca.</Text>
            )}
            {searching && (
                <SkeletonPulse>
                    <View style={styles.skeletons}>
                        <RowSkeleton cardWidth={rowCardWidth} />
                        <RowSkeleton cardWidth={rowCardWidth} />
                    </View>
                </SkeletonPulse>
            )}
            {error && <Text style={styles.hint}>{error}</Text>}
            {empty && (
                <View style={styles.message}>
                    <Ionicons name="search-outline" size={40} color="#52525b" />
                    <Text style={styles.messageTitle}>Sin resultados para "{query}"</Text>
                    <Text style={styles.messageText}>Prueba con otro título o revisa cómo está escrito.</Text>
                </View>
            )}

            {rows.map((row) => (
                <PosterRow
                    key={row.key}
                    title={row.title}
                    items={row.items}
                    onPress={row.onPress}
                    resolvingKey={resolvingKey}
                />
            ))}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    content: {
        paddingVertical: 24,
        gap: 20,
    },
    // TV (V12.7f): teclado fijo a la izquierda y resultados a la derecha, bajo el menú superior.
    tvContainer: {
        flex: 1,
        flexDirection: 'row',
        gap: TV_PANEL_GAP,
    },
    tvKeyboard: {
        paddingTop: 32 + TV_TOP_MENU_HEIGHT,
        paddingLeft: 24,
        gap: 12,
    },
    tvResults: {
        flex: 1,
    },
    tvResultsContent: {
        paddingTop: 24 + TV_TOP_MENU_HEIGHT,
        paddingBottom: 32,
        paddingHorizontal: TV_RESULTS_PADDING,
        gap: 16,
    },
    tvQuery: {
        color: '#fff',
        fontSize: 26,
        fontWeight: '700',
    },
    tvQueryPlaceholder: {
        color: '#71717a',
        fontWeight: '400',
    },
    tvHint: {
        color: '#a1a1aa',
        fontSize: tvFont(14),
    },
    tvGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: TV_GRID_GAP,
    },
    genreGridTv: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 14,
    },
    tvBackHint: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
        marginTop: 2,
    },
    tvGenreTile: {
        height: 80,
        justifyContent: 'flex-end',
        padding: 12,
        borderRadius: 10,
        borderWidth: 3,
        borderColor: 'transparent',
    },
    tvGenreTileFocused: {
        borderColor: '#fff',
        transform: [{ scale: 1.05 }],
    },
    header: {
        gap: 12,
        marginTop: 12,
        paddingHorizontal: 24,
    },
    title: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '700',
    },
    notice: {
        color: '#fca5a5',
        fontSize: tvFont(14),
    },
    hint: {
        color: '#a1a1aa',
        fontSize: tvFont(14),
        paddingHorizontal: 24,
    },
    inset: {
        paddingHorizontal: 24,
    },
    section: {
        gap: 12,
    },
    sectionTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    genreGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        paddingHorizontal: 24,
    },
    // Dos columnas: cada ficha ocupa algo menos de la mitad y crece hasta llenar.
    genreTile: {
        width: '45%',
        flexGrow: 1,
        height: 64,
        justifyContent: 'flex-end',
        padding: 12,
        borderRadius: 10,
    },
    genreText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    pressed: {
        opacity: 0.7,
    },
    genreBack: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        marginLeft: 18,
    },
    posterGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: 14,
        rowGap: 18,
        paddingHorizontal: 24,
    },
    skeletons: {
        gap: 24,
    },
    message: {
        alignItems: 'center',
        gap: 8,
        marginTop: 32,
        paddingHorizontal: 24,
    },
    messageTitle: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
        textAlign: 'center',
    },
    messageText: {
        color: '#a1a1aa',
        fontSize: 14,
        textAlign: 'center',
    },
    link: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
        textDecorationLine: 'underline',
    },
});

/** TV: ficha de género enfocable (borde blanco y algo más grande con el foco). */
function TvGenreTile({
    name,
    color,
    width,
    onPress,
    hasTVPreferredFocus,
}: {
    name: string;
    color: string;
    width: number;
    onPress: () => void;
    hasTVPreferredFocus: boolean;
}) {
    const [focused, setFocused] = useState(false);

    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            hasTVPreferredFocus={hasTVPreferredFocus}
            accessibilityRole="button"
            style={[
                styles.tvGenreTile,
                { width, backgroundColor: color },
                SHOW_FOCUS && focused && styles.tvGenreTileFocused,
            ]}
        >
            <Text style={styles.genreText} numberOfLines={2}>
                {name}
            </Text>
        </Pressable>
    );
}
