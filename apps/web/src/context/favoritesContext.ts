import { createContext } from 'react';
import type { MediaItem } from '@jellyfin-cinema/core/types/media';

export interface FavoritesContextValue {
    /** Estado actual (cambios locales primero, luego el dato de Jellyfin). */
    isFavorite: (item: MediaItem) => boolean;
    /** Cambia "Mi lista" con actualización optimista; revierte si falla. */
    toggleFavorite: (item: MediaItem) => Promise<void>;
    /** Ids con una petición en curso (para deshabilitar el botón). */
    isPending: (item: MediaItem) => boolean;
}

/*
 * Contexto separado del Provider y del hook (mismo patrón que Toast,
 * hallazgo 30) para cumplir react-refresh/only-export-components.
 */
export const FavoritesContext =
    createContext<FavoritesContextValue | undefined>(undefined);
