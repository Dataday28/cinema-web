import { useFocusEffect } from 'expo-router';
import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useRef,
    useState,
    type ReactNode,
    type RefObject,
} from 'react';
import { Platform, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

/**
 * Estado del menú superior de la TV (V12.7b): si el foco está en él y si la
 * pantalla está desplazada. El menú se ve con el foco en él o con la pantalla
 * arriba del todo; al bajar al contenido se oculta, como en Netflix o Prime Video.
 */
interface TvMenuValue {
    menuFocusedRef: RefObject<boolean>;
    menuFocused: boolean;
    setMenuFocused: (focused: boolean) => void;
    contentAtTop: boolean;
    setContentAtTop: (atTop: boolean) => void;
}

const TvMenuContext = createContext<TvMenuValue | null>(null);

/** Desplazamiento (dp) a partir del cual el contenido deja de estar "arriba". */
const TOP_THRESHOLD = 24;

export function TvMenuProvider({ children }: { children: ReactNode }) {
    const menuFocusedRef = useRef(false);
    const [menuFocused, setMenuFocusedState] = useState(false);
    const [contentAtTop, setContentAtTop] = useState(true);

    const setMenuFocused = useCallback((focused: boolean) => {
        menuFocusedRef.current = focused;
        setMenuFocusedState(focused);
    }, []);

    const value = useMemo(
        () => ({ menuFocusedRef, menuFocused, setMenuFocused, contentAtTop, setContentAtTop }),
        [menuFocused, setMenuFocused, contentAtTop]
    );

    return <TvMenuContext.Provider value={value}>{children}</TvMenuContext.Provider>;
}

export function useTvMenu(): TvMenuValue | null {
    return useContext(TvMenuContext);
}

/**
 * Foco inicial (`hasTVPreferredFocus`) permitido: no si la pantalla se monta
 * mientras el foco está en el menú (al recorrerlo se cambia de pantalla y el
 * primer póster le robaría el foco). Se decide una vez, al montar.
 */
export function useAllowPreferredFocus(): boolean {
    const menu = useContext(TvMenuContext);
    const [allow] = useState(() => !menu?.menuFocusedRef.current);

    return allow;
}

/**
 * Manejador de desplazamiento de una pantalla con menú superior: avisa si está
 * arriba del todo. Al volver a la pantalla se recupera su último estado.
 * Fuera de la TV (o sin menú) no hace nada.
 */
export function useTvMenuScroll(): ((event: NativeSyntheticEvent<NativeScrollEvent>) => void) | undefined {
    const menu = useContext(TvMenuContext);
    const setContentAtTop = menu?.setContentAtTop;
    const atTopRef = useRef(true);

    useFocusEffect(
        useCallback(() => {
            setContentAtTop?.(atTopRef.current);
        }, [setContentAtTop])
    );

    const onScroll = useCallback(
        (event: NativeSyntheticEvent<NativeScrollEvent>) => {
            const atTop = event.nativeEvent.contentOffset.y < TOP_THRESHOLD;

            if (atTop === atTopRef.current) return;

            atTopRef.current = atTop;
            setContentAtTop?.(atTop);
        },
        [setContentAtTop]
    );

    return Platform.isTV && setContentAtTop ? onScroll : undefined;
}
