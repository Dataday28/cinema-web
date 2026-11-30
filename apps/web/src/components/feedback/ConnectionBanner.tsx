import { WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ConnectionStatus } from '../../context/connectionContext';

interface ConnectionBannerProps {
    status: Exclude<ConnectionStatus, 'online'>;
    isChecking: boolean;
    onRetry: () => void;
}

const MESSAGES: Record<ConnectionBannerProps['status'], string> = {
    'browser-offline': 'Sin conexión a internet.',
    'server-unreachable': 'No hay conexión con el servidor de Jellyfin.',
};

/** Aviso fijo arriba mientras no hay conexión (por encima del Navbar). */
export function ConnectionBanner({
    status,
    isChecking,
    onRetry,
}: ConnectionBannerProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            className="
                fixed inset-x-0 top-0 z-60
                flex flex-wrap items-center justify-center gap-x-4 gap-y-1
                bg-amber-500/95
                px-4 pb-2
                pt-[calc(0.5rem+env(safe-area-inset-top))]
                text-sm font-medium text-black
                shadow-lg
            "
        >
            <span className="flex items-center gap-2">
                <WifiOff size={16} aria-hidden="true" />
                {MESSAGES[status]}
                <span className="font-normal text-black/70">
                    {isChecking ? 'Comprobando…' : 'Reintentando automáticamente.'}
                </span>
            </span>

            <button
                type="button"
                onClick={onRetry}
                disabled={isChecking}
                className="
                    cursor-pointer
                    rounded
                    bg-black/80
                    px-3 py-1
                    pointer-coarse:py-2.5
                    text-xs font-semibold text-white
                    hover:bg-black
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-black
                    focus-visible:ring-offset-2
                    focus-visible:ring-offset-amber-500
                    disabled:cursor-wait
                    disabled:opacity-60
                "
            >
                Reintentar ahora
            </button>

            {/* Se conserva el servidor actual: elegirlo de nuevo no pide la dirección. */}
            <Link
                to="/servidor"
                className="
                    rounded
                    px-2 py-1
                    pointer-coarse:py-2.5
                    text-xs font-semibold text-black underline
                    hover:bg-black/10
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-black
                "
            >
                Cambiar servidor
            </Link>
        </div>
    );
}
