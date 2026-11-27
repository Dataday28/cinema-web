import { useContext } from 'react';
import { FavoritesContext } from '../context/favoritesContext';

/** "Mi lista" (favoritos de Jellyfin) compartida por toda la app. */
export function useFavorites() {
    const context = useContext(FavoritesContext);

    if (!context) {
        throw new Error(
            'useFavorites debe utilizarse dentro de FavoritesProvider'
        );
    }

    return context;
}
