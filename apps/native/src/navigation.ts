import { router } from 'expo-router';

/** Detalles de una película o serie (`MediaItem.id`; en episodios es el de la serie). */
export function openDetails(mediaId: string): void {
    router.push({ pathname: '/details/[id]', params: { id: mediaId } });
}

/** Reproductor con el elemento ya resuelto (película o episodio). */
export function openPlayer(itemId: string): void {
    router.push({ pathname: '/watch/[id]', params: { id: itemId } });
}
