import { useContext } from 'react';
import { ConnectionContext } from '../context/connectionContext';

/** Estado de la conexión con el servidor de Jellyfin. */
export function useConnection() {
    const context = useContext(ConnectionContext);

    if (!context) {
        throw new Error(
            'useConnection debe utilizarse dentro de ConnectionProvider'
        );
    }

    return context;
}
