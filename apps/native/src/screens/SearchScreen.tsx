import { searchLibrary } from '@jellyfin-cinema/core/jellyfin/search';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Field } from '../components/Field';
import { PosterRow } from '../components/PosterRow';
import { usePlayItem } from '../hooks/usePlayItem';
import { classifyError } from '../jellyfin/client';
import { toPosterItem, type PosterItem } from '../jellyfin/library';
import type { StoredSession } from '../jellyfin/session';
import { openDetails } from '../navigation';
import { tvFont } from '../theme/tv';

interface Props {
    session: StoredSession;
}

/** Como la web (V5.4): espera tras dejar de escribir y longitud mínima. */
const DEBOUNCE_MS = 300;
const MIN_LENGTH = 2;

interface SearchResult {
    query: string;
    movies: PosterItem[];
    series: PosterItem[];
    episodes: PosterItem[];
}

/**
 * Búsqueda (V12.3b) con `searchLibrary` de `core`: películas, series y
 * episodios en paralelo; cada tecla cancela la búsqueda anterior.
 */
export function SearchScreen({ session }: Props) {
    const [term, setTerm] = useState('');
    const [result, setResult] = useState<SearchResult | null>(null);
    const [failedQuery, setFailedQuery] = useState<{ query: string; message: string } | null>(null);
    const { resolvingKey, notice, play } = usePlayItem(session);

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

                    setFailedQuery({
                        query,
                        message:
                            classifyError(error) === 'network'
                                ? 'No se pudo conectar con el servidor.'
                                : 'No se pudo completar la búsqueda.',
                    });
                });
        }, DEBOUNCE_MS);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [active, query, session]);

    // Estados derivados de lo que hay (sin setState en el efecto).
    const current = active && result?.query === query ? result : null;
    const error = active && failedQuery?.query === query ? failedQuery.message : null;
    const searching = active && !current && !error;
    const empty = current && current.movies.length + current.series.length + current.episodes.length === 0;

    // Películas y series abren los detalles; los episodios se reproducen (como la web, V5.4).
    const details = (item: PosterItem) => openDetails(item.media.id);
    const rows = current
        ? [
              { key: 'movies', title: 'Películas', items: current.movies, onPress: details },
              { key: 'series', title: 'Series', items: current.series, onPress: details },
              { key: 'episodes', title: 'Episodios', items: current.episodes, onPress: play },
          ].filter((row) => row.items.length > 0)
        : [];

    return (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
                <Text style={styles.title}>Buscar</Text>
                <Field
                    value={term}
                    onChangeText={setTerm}
                    placeholder="Películas, series o episodios"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                    autoFocus={!Platform.isTV}
                    hasTVPreferredFocus={Platform.isTV}
                />
                {notice && <Text style={styles.notice}>{notice}</Text>}
            </View>

            {!active && (
                <Text style={styles.hint}>Escribe al menos {MIN_LENGTH} letras para buscar en tu biblioteca.</Text>
            )}
            {searching && <ActivityIndicator color="#fff" style={styles.status} />}
            {error && <Text style={styles.hint}>{error}</Text>}
            {empty && <Text style={styles.hint}>No hay resultados para "{query}".</Text>}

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
    status: {
        marginTop: 24,
    },
});
