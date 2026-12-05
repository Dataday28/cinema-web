import { router } from 'expo-router';

/** Detalles de una película o serie (`MediaItem.id`; en episodios es el de la serie). */
export function openDetails(mediaId: string): void {
    router.push({ pathname: '/details/[id]', params: { id: mediaId } });
}

/**
 * Reproductor con el elemento ya resuelto (película o episodio). Con
 * `fromStart`, empieza en 0:00 aunque haya una posición guardada (V12.7i).
 */
export function openPlayer(itemId: string, { fromStart = false }: { fromStart?: boolean } = {}): void {
    router.push({ pathname: '/watch/[id]', params: fromStart ? { id: itemId, start: '0' } : { id: itemId } });
}

/** Siguiente episodio: sustituye al reproductor actual (Atrás vuelve a donde se abrió el primero). */
export function replacePlayer(itemId: string): void {
    router.replace({ pathname: '/watch/[id]', params: { id: itemId } });
}
