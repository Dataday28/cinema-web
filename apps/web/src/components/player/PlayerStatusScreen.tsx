interface PlayerStatusScreenProps {
    variant: 'loading' | 'error';
    message: string;
    onBack: () => void;
    /** Solo para errores: vuelve a pedir la sesión y retoma la posición. */
    onRetry?: () => void;
    /**
     * `screen`: ocupa la pantalla (aún no hay reproductor).
     * `overlay`: encima del video ya montado.
     */
    layout?: 'screen' | 'overlay';
}

const buttonBase = `
    cursor-pointer
    rounded-md
    px-5 py-2
    font-semibold
    transition
    focus:outline-none
    focus-visible:ring-2
    focus-visible:ring-sky-400
    focus-visible:ring-offset-2
    focus-visible:ring-offset-black
`;

export function PlayerStatusScreen({
    variant,
    message,
    onBack,
    onRetry,
    layout = 'screen',
}: PlayerStatusScreenProps) {

    const isError = variant === 'error';

    return (
        <div
            role={isError ? 'alert' : 'status'}
            aria-live={isError ? 'assertive' : 'polite'}
            className={`
                ${layout === 'screen' ? 'fixed z-300 bg-black' : 'absolute z-50 bg-black/85'}
                inset-0
                flex flex-col
                items-center justify-center
                gap-5
                px-6
                text-center
                text-white
            `}
        >
            {!isError && (
                <div
                    aria-hidden="true"
                    className="
                        h-12 w-12
                        animate-spin
                        rounded-full
                        border-4
                        border-white/25
                        border-t-white
                        motion-reduce:animate-none
                    "
                />
            )}

            <p className={isError ? 'max-w-md text-lg' : 'text-white/80'}>
                {message}
            </p>

            <div className="flex gap-3">
                {isError && onRetry && (
                    <button
                        type="button"
                        // Foco inicial para poder reintentar con Enter.
                        autoFocus
                        onClick={onRetry}
                        className={`${buttonBase} bg-white text-black hover:bg-gray-200`}
                    >
                        Reintentar
                    </button>
                )}

                <button
                    type="button"
                    onClick={onBack}
                    className={`${buttonBase} bg-white/15 text-white hover:bg-white/25`}
                >
                    Volver
                </button>
            </div>

            {!isError && (
                <p className="text-xs text-white/40">
                    Pulsa Esc para volver
                </p>
            )}
        </div>
    );
}
