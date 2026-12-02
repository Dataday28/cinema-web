import Ionicons from '@expo/vector-icons/Ionicons';
import { getGenres, getMediaByGenre, type JellyfinGenre } from '@jellyfin-cinema/core/jellyfin/library';
import { searchLibrary } from '@jellyfin-cinema/core/jellyfin/search';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Field } from '../components/Field';
import { PosterCard } from '../components/PosterCard';
import { useGridLayout } from '../components/PosterGrid';
import { PosterRow, useRowCardWidth } from '../components/PosterRow';
import { SearchBar } from '../components/SearchBar';
import { GridSkeleton, RowSkeleton, SkeletonPulse } from '../components/Skeleton';
import { useTvMenuScroll } from '../context/TvMenu';
import { usePlayItem } from '../hooks/usePlayItem';
import { classifyError } from '../jellyfin/client';
import { toPosterItem, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { TV_TOP_MENU_HEIGHT, tvFont } from '../theme/tv';

interface Props {
    session: StoredSession;
}

/** Como la web (V5.4): espera tras dejar de escribir y longitud mínima. */
const DEBOUNCE_MS = 300;
const MIN_LENGTH = 2;
/** Títulos de un género al explorarlo desde Buscar (sin paginar). */
const GENRE_ITEMS = 60;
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
 */
export function SearchScreen({ session }: Props) {
    const isPhone = !Platform.isTV;
    const [term, setTerm] = useState('');
    const [result, setResult] = useState<SearchResult | null>(null);
    const [failedQuery, setFailedQuery] = useState<{ query: string; message: string } | null>(null);
    const { resolvingKey, notice, play } = usePlayItem(session);
    const rowCardWidth = useRowCardWidth();
    const grid = useGridLayout();

    // Explorar por género (solo móvil).
    const [genres, setGenres] = useState<JellyfinGenre[]>([]);
    const [genre, setGenre] = useState<JellyfinGenre | null>(null);
    const [genreItems, setGenreItems] = useState<GenreItems | null>(null);
    const [genreAttempt, setGenreAttempt] = useState(0);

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
        if (!isPhone) return;

        let cancelled = false;

        getGenres(session)
            .then((list) => {
                if (!cancelled) setGenres(list);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [isPhone, session]);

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
    const browsing = isPhone && !active && genre !== null ? genre : null;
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

    // "Atrás" del móvil mientras se explora un género: volver a los géneros.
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

    return (
        <ScrollView
            contentContainerStyle={[styles.content, Platform.isTV && styles.contentTv]}
            onScroll={tvMenuScroll}
            scrollEventThrottle={100}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={isPhone ? 'on-drag' : undefined}
        >
            <View style={styles.header}>
                {isPhone ? (
                    <SearchBar
                        value={term}
                        onChangeText={changeTerm}
                        placeholder="Películas, series o episodios"
                        autoFocus
                    />
                ) : (
                    <>
                        <Text style={styles.title}>Buscar</Text>
                        <Field
                            value={term}
                            onChangeText={setTerm}
                            placeholder="Películas, series o episodios"
                            autoCapitalize="none"
                            autoCorrect={false}
                            returnKeyType="search"
                            hasTVPreferredFocus
                        />
                    </>
                )}
                {notice && <Text style={styles.notice}>{notice}</Text>}
            </View>

            {/* Móvil sin escribir: explorar por género. */}
            {isPhone && !active && !genre && genres.length > 0 && (
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, styles.inset]}>Explorar por género</Text>
                    <View style={styles.genreGrid}>
                        {genres.map((item, index) => (
                            <Pressable
                                key={item.id}
                                onPress={() => setGenre(item)}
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

            {!active && (!isPhone || (genres.length === 0 && !genre)) && (
                <Text style={styles.hint}>Escribe al menos {MIN_LENGTH} letras para buscar en tu biblioteca.</Text>
            )}
            {searching &&
                (isPhone ? (
                    <SkeletonPulse>
                        <View style={styles.skeletons}>
                            <RowSkeleton cardWidth={rowCardWidth} />
                            <RowSkeleton cardWidth={rowCardWidth} />
                        </View>
                    </SkeletonPulse>
                ) : (
                    // TV: esqueleto de la cuadrícula de resultados (V12.7b2).
                    <GridSkeleton columns={grid.columns} cardWidth={grid.cardWidth} titles={false} rows={2} />
                ))}
            {error && <Text style={styles.hint}>{error}</Text>}
            {empty &&
                (isPhone ? (
                    <View style={styles.message}>
                        <Ionicons name="search-outline" size={40} color="#52525b" />
                        <Text style={styles.messageTitle}>Sin resultados para "{query}"</Text>
                        <Text style={styles.messageText}>Prueba con otro título o revisa cómo está escrito.</Text>
                    </View>
                ) : (
                    <Text style={styles.hint}>No hay resultados para "{query}".</Text>
                ))}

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
    // TV: hueco para el menú superior, que va encima (V12.7b).
    contentTv: {
        paddingTop: 24 + TV_TOP_MENU_HEIGHT,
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
