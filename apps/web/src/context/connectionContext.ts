import { createContext } from 'react';
import type { ServerInfo } from '@jellyfin-cinema/core/jellyfin/system';

export type ConnectionStatus =
    /** El servidor respondió al último ping. */
    | 'online'
    /** El navegador indica que no hay red. */
    | 'browser-offline'
    /** Hay red, pero el servidor de Jellyfin no responde. */
    | 'server-unreachable';

export interface ConnectionContextValue {
    status: ConnectionStatus;
    /** Hay una comprobación en curso (para el botón Reintentar). */
    isChecking: boolean;
    /** Se incrementa cada vez que se recupera la conexión. */
    reconnectCount: number;
    /** Nombre y versión del servidor (del último ping correcto). */
    serverInfo: ServerInfo | null;
    /** Comprobar ahora (botón Reintentar). */
    checkNow: () => void;
}

/*
 * Contexto separado del Provider y del hook (patrón del hallazgo 30) para
 * cumplir react-refresh/only-export-components.
 */
export const ConnectionContext =
    createContext<ConnectionContextValue | undefined>(undefined);
