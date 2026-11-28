import { useEffect, useEffectEvent, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useMediaDetails } from '../../context/MediaDetailsContext';
import { useTvMode } from '../../hooks/useTvMode';
import {
    getRemoteAction,
    hasTvRootEntry,
    withoutTvRootEntry,
    withTvRootEntry,
} from '../../utils/tvRemote';

/** Una vez por pestaña: el historial sobrevive a las recargas. */
const GUARD_KEY = 'jellyfin-web-tv-guard';

function isEditableTarget(target: EventTarget | null): boolean {
    return (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.matches('input, textarea, select'))
    );
}

/** Las pantallas ya cierran con Escape: Atrás del mando lo reutiliza. */
function dispatchEscape() {
    const target = document.activeElement ?? document.body;

    target.dispatchEvent(
        new KeyboardEvent('keydown', {
            key: 'Escape',
            code: 'Escape',
            bubbles: true,
            cancelable: true,
        })
    );
}

/**
 * Atrás del mando en modo TV (V10.1):
 * 1. Con algo abierto (detalles, vista previa, menú, reproductor) lo cierra.
 * 2. Si no, vuelve a la página anterior.
 * 3. En la primera entrada de la app pide confirmación antes de salir.
 *
 * Las teclas propias de los televisores (GoBack, webOS 461, Tizen 10009,
 * Retroceso) se traducen aquí. Si el navegador gestiona Atrás él mismo
 * (retrocede en el historial), el punto 3 lo cubre una entrada de historial
 * extra: al volver a la primera se muestra la confirmación.
 */
export function TvRemoteHandler() {
    const { isTvMode } = useTvMode();
    const { isOpen: detailsOpen } = useMediaDetails();
    const location = useLocation();
    const navigate = useNavigate();
    const atRoot = isTvMode && hasTvRootEntry(location.state);

    // Entrada raíz marcada + copia encima: Atrás desde la copia cae en la
    // raíz (confirmación) en vez de salir de la app.
    // Solo dentro de la app (no en login/servidor: redirigen con `replace` y
    // borrarían la marca de la entrada raíz).
    const inApp =
        location.pathname !== '/login' && !location.pathname.startsWith('/servidor');

    const installGuard = useEffectEvent(() => {
        try {
            if (sessionStorage.getItem(GUARD_KEY) === '1') return;
            sessionStorage.setItem(GUARD_KEY, '1');
        } catch {
            // Sin sessionStorage: se instala igualmente (una vez por carga).
        }

        const target = {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
        };

        navigate(target, { replace: true, state: withTvRootEntry(location.state) });
        navigate(target, { state: withoutTvRootEntry(location.state) });
    });

    useEffect(() => {
        if (isTvMode && inApp) installGuard();
    }, [isTvMode, inApp]);

    const exitApp = () => {
        // Sale de la app retrocediendo más allá de su primera entrada. Si no
        // hay nada antes (abierta directamente), se intenta cerrar la pestaña.
        void navigate(-1);
        window.setTimeout(() => window.close(), 300);
    };

    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        const action = getRemoteAction({
            key: event.key,
            keyCode: event.keyCode,
            isEditable: isEditableTarget(event.target),
        });

        if (action !== 'back') return;

        event.preventDefault();
        event.stopPropagation();

        if (atRoot) {
            exitApp();
            return;
        }

        const hasOverlay =
            detailsOpen ||
            location.pathname.startsWith('/watch') ||
            document.querySelector('[data-dismissable]') !== null;

        if (hasOverlay) {
            dispatchEscape();
        } else {
            navigate(-1);
        }
    });

    useEffect(() => {
        if (!isTvMode) return;

        // Captura: antes que los atajos de las páginas.
        window.addEventListener('keydown', onKeyDown, true);

        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [isTvMode]);

    if (!atRoot) return null;

    return <TvExitPrompt onStay={() => navigate(1)} onExit={exitApp} />;
}

interface TvExitPromptProps {
    onStay: () => void;
    onExit: () => void;
}

function TvExitPrompt({ onStay, onExit }: TvExitPromptProps) {
    const stayRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        stayRef.current?.focus();
    }, []);

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            onStay();
        }
    };

    const buttonClass =
        'cursor-pointer rounded-lg px-6 py-3 text-lg font-semibold focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400';

    return (
        <div className="fixed inset-0 z-300 flex items-center justify-center bg-black/80 p-6">
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="tv-exit-title"
                aria-describedby="tv-exit-description"
                onKeyDown={handleKeyDown}
                className="w-full max-w-md rounded-xl bg-[#181818] p-8 text-center text-white shadow-2xl"
            >
                <h2 id="tv-exit-title" className="text-2xl font-bold">
                    ¿Salir de la app?
                </h2>

                <p id="tv-exit-description" className="mt-2 text-white/70">
                    Pulsa Atrás otra vez o elige Salir.
                </p>

                <div className="mt-8 flex justify-center gap-4">
                    <button
                        ref={stayRef}
                        type="button"
                        onClick={onStay}
                        className={`${buttonClass} bg-white text-black hover:bg-white/90`}
                    >
                        Seguir aquí
                    </button>

                    <button
                        type="button"
                        onClick={onExit}
                        className={`${buttonClass} bg-white/15 text-white hover:bg-white/25`}
                    >
                        Salir
                    </button>
                </div>
            </div>
        </div>
    );
}
