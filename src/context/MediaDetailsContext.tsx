import {
    createContext,
    useContext,
    useState,
    type ReactNode,
} from 'react';

import type { MediaItem } from '../types/media';
import { useAuth } from './AuthContext';

interface MediaDetailsContextValue {
    selectedItem: MediaItem | null;
    isOpen: boolean;

    openMediaDetails: (item: MediaItem) => void;
    closeMediaDetails: () => void;
}

const MediaDetailsContext =
    createContext<MediaDetailsContextValue | undefined>(
        undefined
    );

interface MediaDetailsProviderProps {
    children: ReactNode;
}

export function MediaDetailsProvider({
    children,
}: MediaDetailsProviderProps) {

    const [selectedItem, setSelectedItem] =
        useState<MediaItem | null>(null);

    // Si la sesión termina (logout o caducada), no reabrir el modal al volver a entrar.
    const { session } = useAuth();
    const [sessionUserId, setSessionUserId] =
        useState(session?.userId ?? null);

    if ((session?.userId ?? null) !== sessionUserId) {
        setSessionUserId(session?.userId ?? null);
        setSelectedItem(null);
    }

    const openMediaDetails = (item: MediaItem) => {
        setSelectedItem(item);
    };

    const closeMediaDetails = () => {
        setSelectedItem(null);
    };

    return (
        <MediaDetailsContext.Provider
            value={{
                selectedItem,
                isOpen: selectedItem !== null,
                openMediaDetails,
                closeMediaDetails,
            }}
        >
            {children}
        </MediaDetailsContext.Provider>
    );
}

export function useMediaDetails() {
    const context = useContext(MediaDetailsContext);

    if (!context) {
        throw new Error(
            'useMediaDetails debe utilizarse dentro de MediaDetailsProvider'
        );
    }

    return context;
}