import {
    getFeaturedLibraryItems,
    getGenres,
    type JellyfinGenre,
    type LibraryKind,
    type LibraryPlayedFilter,
    type LibrarySort,
} from '@jellyfin-cinema/core/jellyfin/library';
import { LIBRARY_TEXTS, SORT_LABELS } from '@jellyfin-cinema/core/jellyfin/libraryLabels';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../components/Chip';
import { FilterSelect } from '../components/FilterSelect';
import { FocusButton } from '../components/FocusButton';
import { FocusRow } from '../components/FocusRow';
import { HeroCarousel, useHeroVisibility } from '../components/HeroCarousel';
import { PosterGrid, useGridLayout } from '../components/PosterGrid';
import { ScreenStatus } from '../components/ScreenStatus';
import { GridSkeleton } from '../components/Skeleton';
import { useLibraryPages } from '../hooks/useLibraryPages';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { tvFont } from '../theme/tv';

interface Props {
    kind: LibraryKind;
    session: StoredSession;
}

const SORTS: LibrarySort[] = ['added', 'name', 'released', 'rating'];
const PLAYED: LibraryPlayedFilter[] = ['all', 'unplayed', 'played'];
/** Valor de "Todos los géneros" en el filtro del móvil (los ids reales nunca están vacíos). */
const ALL_GENRES = '';
/** Orden en el botón compacto del móvil (en el panel, el texto completo). */
const SORT_SHORT: Record<LibrarySort, string> = {
    added: 'Recientes',
    name: 'A-Z',
    released: 'Estreno',
    rating: 'Valoración',
};

/**
 * Películas o Series (V12.3b), como la página de biblioteca de la web: filtros
 * de orden, visto y género (mismos textos, `libraryLabels` de `core`) y
 * cuadrícula con carga infinita. En el móvil los filtros son botones compactos
 * con panel inferior (V12.6e); en la TV, filas de chips.
 */
export function LibraryScreen({ kind, session }: Props) {
    const texts = LIBRARY_TEXTS[kind];
    const insets = useSafeAreaInsets();
    const hero = useHeroVisibility();
    const grid = useGridLayout();
    // Orden por defecto como en la web: "Agregados recientemente".
    const [sort, setSort] = useState<LibrarySort>('added');
    const [played, setPlayed] = useState<LibraryPlayedFilter>('all');
    const [genreId, setGenreId] = useState<string | undefined>();
    const [genres, setGenres] = useState<JellyfinGenre[]>([]);

    const pages = useLibraryPages(session, { kind, sort, played, genreId });

    // Géneros de esta biblioteca (si fallan, simplemente no se muestra el filtro).
    useEffect(() => {
        let cancelled = false;

        getGenres(session, kind)
            .then((list) => {
                if (!cancelled) setGenres(list);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [session, kind]);

    // Móvil (V12.6b): hero con destacados al azar de esta biblioteca, como la
    // web. No dependen de los filtros; si fallan, la pantalla sigue sin hero.
    const [featured, setFeatured] = useState<{ kind: LibraryKind; items: MediaItem[] } | null>(null);

    useEffect(() => {
        if (Platform.isTV) return;

        let cancelled = false;

        getFeaturedLibraryItems(kind, session)
            .then((items) => {
                if (!cancelled) setFeatured({ kind, items });
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [session, kind]);

    const heroItems = featured?.kind === kind ? featured.items : [];

    // Móvil (V12.6b): sin título de sección arriba; el hero ocupa la parte
    // superior. Mientras no hay hero, solo se deja el hueco de la barra de estado.
    const header = (
        <View style={styles.header}>
            {Platform.isTV ? (
                <Text style={styles.title}>{texts.title}</Text>
            ) : heroItems.length > 0 ? (
                <View style={styles.hero}>
                    <HeroCarousel
                        items={heroItems}
                        onOpen={(item) => openDetails(item.id)}
                        session={session}
                        visible={hero.visible}
                    />
                </View>
            ) : (
                <View style={{ height: insets.top }} />
            )}

            {Platform.isTV ? (
                <>
                <FocusRow>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.chipsRow}
                        contentContainerStyle={styles.chips}
                    >
                        {SORTS.map((value) => (
                            <Chip key={value} label={SORT_LABELS[value]} selected={sort === value} onPress={() => setSort(value)} />
                        ))}
                    </ScrollView>
                </FocusRow>

                <FocusRow>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.chipsRow}
                        contentContainerStyle={styles.chips}
                    >
                        {PLAYED.map((value) => (
                            <Chip key={value} label={texts.played[value]} selected={played === value} onPress={() => setPlayed(value)} />
                        ))}
                    </ScrollView>
                </FocusRow>

                {genres.length > 0 && (
                    <FocusRow>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            style={styles.chipsRow}
                            contentContainerStyle={styles.chips}
                        >
                            <Chip label="Todos los géneros" selected={!genreId} onPress={() => setGenreId(undefined)} />
                            {genres.map((genre) => (
                                <Chip
                                    key={genre.id}
                                    label={genre.name}
                                    selected={genreId === genre.id}
                                    onPress={() => setGenreId(genre.id)}
                                />
                            ))}
                        </ScrollView>
                    </FocusRow>
                )}
                </>
            ) : (
                // Móvil (V12.6e): una fila de filtros compactos; cada uno abre un
                // panel inferior con sus opciones.
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.chipsRow}
                    contentContainerStyle={styles.chips}
                >
                    <FilterSelect
                        title="Ordenar por"
                        icon="swap-vertical"
                        value={sort}
                        options={SORTS.map((value) => ({ value, label: SORT_LABELS[value], shortLabel: SORT_SHORT[value] }))}
                        onChange={setSort}
                    />
                    <FilterSelect
                        title="Estado"
                        placeholder="Estado"
                        value={played}
                        options={PLAYED.map((value) => ({ value, label: texts.played[value] }))}
                        onChange={setPlayed}
                        active={played !== 'all'}
                    />
                    {genres.length > 0 && (
                        <FilterSelect
                            title="Género"
                            placeholder="Género"
                            value={genreId ?? ALL_GENRES}
                            options={[
                                { value: ALL_GENRES, label: 'Todos los géneros' },
                                ...genres.map((genre) => ({ value: genre.id, label: genre.name })),
                            ]}
                            onChange={(value) => setGenreId(value === ALL_GENRES ? undefined : value)}
                            active={genreId !== undefined}
                        />
                    )}
                    {(played !== 'all' || genreId !== undefined) && (
                        <Pressable
                            onPress={() => {
                                setPlayed('all');
                                setGenreId(undefined);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel="Quitar filtros"
                            hitSlop={8}
                            style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
                        >
                            <Text style={styles.clearText}>Limpiar</Text>
                        </Pressable>
                    )}
                </ScrollView>
            )}

            {pages.status === 'ready' && pages.total > 0 && (
                <Text style={styles.count}>
                    {pages.total} {pages.total === 1 ? 'título' : 'títulos'}
                </Text>
            )}

        </View>
    );

    let footer = null;

    if (pages.status === 'loading') {
        // Móvil: esqueleto de la cuadrícula (V12.6d); la TV, como antes.
        footer = Platform.isTV ? (
            <ScreenStatus status="loading" />
        ) : (
            <GridSkeleton columns={grid.columns} cardWidth={grid.cardWidth} titles={false} />
        );
    } else if (pages.status === 'error') {
        footer = <ScreenStatus status="error" message={pages.errorText} onRetry={pages.retry} />;
    } else if (pages.items.length === 0) {
        footer = <ScreenStatus status="empty" title={texts.emptyTitle} description={texts.emptyDescription} />;
    } else if (pages.loadingMore) {
        footer = <ActivityIndicator color="#fff" style={styles.more} />;
    } else if (pages.moreError) {
        footer = (
            <View style={styles.more}>
                <Text style={styles.moreText}>No se pudieron cargar más títulos.</Text>
                <FocusButton label="Reintentar" onPress={pages.loadMore} />
            </View>
        );
    }

    return (
        <PosterGrid
            items={pages.items}
            onPress={(item) => openDetails(item.media.id)}
            header={header}
            footer={footer}
            showTitles={false}
            onEndReached={pages.loadMore}
            onScroll={heroItems.length > 0 ? hero.onScroll : undefined}
        />
    );
}

const styles = StyleSheet.create({
    header: {
        gap: 12,
        marginTop: 12,
        marginBottom: 4,
    },
    title: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '700',
    },
    // El hero ocupa todo el ancho y sube hasta arriba (la cuadrícula tiene
    // 24 de margen alrededor y la cabecera 12 más arriba).
    hero: {
        marginHorizontal: -24,
        marginTop: -36,
    },
    // Las filas de chips llegan hasta los bordes de la pantalla (antes se cortaban
    // en el margen, V12.6a); el margen va dentro del contenido.
    chipsRow: {
        marginHorizontal: -24,
    },
    chips: {
        gap: 8,
        paddingHorizontal: 24,
    },
    clear: {
        justifyContent: 'center',
        paddingHorizontal: 6,
    },
    clearPressed: {
        opacity: 0.6,
    },
    clearText: {
        color: '#a1a1aa',
        fontSize: 13,
        fontWeight: '600',
        textDecorationLine: 'underline',
    },
    count: {
        color: '#a1a1aa',
        fontSize: tvFont(13),
    },
    more: {
        alignItems: 'center',
        gap: 10,
        marginVertical: 16,
    },
    moreText: {
        color: '#d4d4d8',
        fontSize: tvFont(14),
    },
});
