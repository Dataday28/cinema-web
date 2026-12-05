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
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FilterSelect } from '../components/FilterSelect';
import { FocusButton } from '../components/FocusButton';
import { FocusRow } from '../components/FocusRow';
import { HeroCarousel, useHeroVisibility } from '../components/HeroCarousel';
import { PosterGrid, useGridLayout, type PosterGridHandle } from '../components/PosterGrid';
import { ScreenStatus } from '../components/ScreenStatus';
import { GridSkeleton } from '../components/Skeleton';
import { TvHero, useTvPreviewItem } from '../components/TvPreview';
import { usePlayItem } from '../hooks/usePlayItem';
import { useLibraryPages } from '../hooks/useLibraryPages';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { SHOW_FOCUS, tvFont } from '../theme/tv';

interface Props {
    kind: LibraryKind;
    session: StoredSession;
}

/** TV: alto visible bajo el hero (los filtros y el principio de la cuadrícula). */
const TV_HERO_PEEK = 110;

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
 * cuadrícula con carga infinita. Los filtros son botones compactos con un
 * panel de opciones (móvil V12.6e, panel inferior; TV V12.7c, lista lateral).
 * En la TV, arriba, la vista previa del título enfocado.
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

    // Hero con destacados al azar de esta biblioteca, como la web (móvil V12.6b,
    // TV V12.7c). No dependen de los filtros; si fallan, la pantalla sigue sin hero.
    const [featured, setFeatured] = useState<{ kind: LibraryKind; items: MediaItem[] } | null>(null);

    useEffect(() => {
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
    const preview = useTvPreviewItem();
    // TV: al subir a los filtros, la cuadrícula vuelve arriba del todo (si no, el
    // siguiente "arriba" solo desplazaba en lugar de ir al menú).
    const gridRef = useRef<PosterGridHandle>(null);
    const showHeader = Platform.isTV
        ? () => {
              preview.setHeroMode(false);
              gridRef.current?.scrollToTop();
          }
        : undefined;
    const { resolvingKey, play } = usePlayItem(session);

    // Móvil (V12.6b): sin título de sección arriba; el hero ocupa la parte
    // superior. Mientras no hay hero, solo se deja el hueco de la barra de estado.
    const count = pages.status === 'ready' && pages.total > 0 && (
        <Text style={styles.count}>
            {pages.total} {pages.total === 1 ? 'título' : 'títulos'}
        </Text>
    );

    const header = (
        <View style={styles.header}>
            {Platform.isTV ? null : heroItems.length > 0 ? (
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

            {/* Una fila de filtros compactos; cada uno abre un panel con sus opciones. */}
            <FocusRow>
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
                        onFocus={showHeader}
                    />
                    <FilterSelect
                        title="Estado"
                        placeholder="Estado"
                        value={played}
                        options={PLAYED.map((value) => ({ value, label: texts.played[value] }))}
                        onChange={setPlayed}
                        active={played !== 'all'}
                        onFocus={showHeader}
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
                            onFocus={showHeader}
                        />
                    )}
                    {(played !== 'all' || genreId !== undefined) && (
                        <Pressable
                            onPress={() => {
                                setPlayed('all');
                                setGenreId(undefined);
                            }}
                            onFocus={showHeader}
                            accessibilityRole="button"
                            accessibilityLabel="Quitar filtros"
                            hitSlop={8}
                            style={({ pressed, focused }) => [
                                styles.clear,
                                pressed && styles.clearPressed,
                                SHOW_FOCUS && focused && styles.clearFocused,
                            ]}
                        >
                            <Text style={styles.clearText}>Limpiar</Text>
                        </Pressable>
                    )}
                    {/* TV: el número de títulos en la misma fila, para dejar sitio a la cuadrícula. */}
                    {Platform.isTV && count}
                </ScrollView>
            </FocusRow>

            {!Platform.isTV && count}

        </View>
    );

    let footer = null;

    if (pages.status === 'loading') {
        // Esqueleto de la cuadrícula (móvil V12.6d, TV V12.7b2).
        footer = <GridSkeleton columns={grid.columns} cardWidth={grid.cardWidth} titles={false} />;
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

    // TV (V12.7c): hero casi a pantalla completa; al bajar, vista previa del título
    // enfocado arriba y la cuadrícula debajo.
    if (Platform.isTV) {
        return (
            <View style={styles.screen}>
                <TvHero
                    featured={heroItems}
                    session={session}
                    previewStore={preview.store}
                    previewFallback={pages.items[0]?.media ?? null}
                    heroMode={preview.heroMode}
                    setHeroMode={preview.setHeroMode}
                    peek={TV_HERO_PEEK}
                    onPlay={(media) => play({ key: `hero-${media.id}`, title: media.title, media })}
                    onDetails={(media) => openDetails(media.id)}
                    loadingId={resolvingKey?.startsWith('hero-') ? resolvingKey.slice(5) : null}
                    onHeroFocus={() => gridRef.current?.scrollToTop()}
                />
                {/* Lo que deja el hero: la cuadrícula toma este alto (V12.7c2). */}
                <View style={styles.gridArea}>
                    <PosterGrid
                        ref={gridRef}
                        items={pages.items}
                        onPress={(item) => openDetails(item.media.id)}
                        header={header}
                        footer={footer}
                        showTitles={false}
                        onEndReached={pages.loadMore}
                        onFocusItem={preview.onFocusItem}
                        belowPreview
                    />
                </View>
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
    screen: {
        flex: 1,
        backgroundColor: '#000',
    },
    gridArea: {
        flex: 1,
    },
    header: {
        gap: 12,
        marginTop: 12,
        marginBottom: 4,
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
    clearFocused: {
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    clearText: {
        color: '#a1a1aa',
        fontSize: 13,
        fontWeight: '600',
        textDecorationLine: 'underline',
    },
    count: {
        alignSelf: 'center',
        color: '#a1a1aa',
        fontSize: tvFont(13),
        marginLeft: Platform.isTV ? 8 : 0,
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
