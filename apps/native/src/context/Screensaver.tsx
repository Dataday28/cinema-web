import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Platform, useTVEventHandler } from 'react-native';

import { Screensaver } from '../components/Screensaver';
import type { StoredSession } from '../jellyfin/session';

/** Minutos sin tocar el mando hasta que aparece el salvapantallas (V12.7k). */
const IDLE_MS = 7 * 60 * 1000;

/** `true` mientras se ve el salvapantallas: los tráileres se detienen (`useAppActive`). */
const ScreensaverContext = createContext(false);

export function useScreensaverActive(): boolean {
    return useContext(ScreensaverContext);
}

/**
 * Salvapantallas de la TV (V12.7k): tras unos minutos sin pulsar nada en el
 * mando aparece a pantalla completa con imágenes de películas y series;
 * cualquier botón lo cierra (esa pulsación no hace nada más). Solo con la
 * sesión iniciada y nunca en el reproductor. En el móvil no hace nada.
 */
export function ScreensaverProvider({ session, children }: { session: StoredSession | null; children: ReactNode }) {
    const pathname = usePathname();
    const enabled = Platform.isTV && session !== null && !pathname.startsWith('/watch');
    const [active, setActive] = useState(false);
    const activeRef = useRef(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const show = useCallback((value: boolean) => {
        activeRef.current = value;
        setActive(value);
    }, []);

    // Vuelve a contar desde cero (cada pulsación del mando).
    const restart = useCallback(() => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = enabled ? setTimeout(() => show(true), IDLE_MS) : null;
    }, [enabled, show]);

    useEffect(() => {
        if (!enabled) show(false);
        restart();

        return () => {
            if (timer.current) clearTimeout(timer.current);
        };
    }, [enabled, restart, show]);

    // Cualquier tecla del mando: cierra el salvapantallas o reinicia la cuenta.
    // Se cierra al soltar la tecla (`eventKeyAction` 1): si se cerrara al
    // pulsarla, el soltar llegaría a la pantalla de debajo (Aceptar abriría la
    // tarjeta enfocada).
    useTVEventHandler((event) => {
        if (activeRef.current) {
            if ((event as { eventKeyAction?: number }).eventKeyAction === 0) return;
            show(false);
        }
        restart();
    });

    // Atrás no llega como evento de TV: también reinicia la cuenta (sin consumirlo).
    useEffect(() => {
        if (!Platform.isTV) return;

        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            restart();
            return false;
        });

        return () => subscription.remove();
    }, [restart]);

    // Al volver a la app, cuenta desde cero.
    useEffect(() => {
        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') restart();
            else show(false);
        });

        return () => subscription.remove();
    }, [restart, show]);

    const dismiss = useCallback(() => {
        show(false);
        restart();
    }, [restart, show]);

    return (
        <ScreensaverContext.Provider value={active}>
            {children}
            {enabled && session && <Screensaver visible={active} session={session} onDismiss={dismiss} />}
        </ScreensaverContext.Provider>
    );
}
