import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import type { ToastVariant } from '../../context/toastContext';

const VARIANT_STYLES: Record<ToastVariant, string> = {
    info: 'bg-neutral-800/95',
    success: 'bg-emerald-700/95',
    error: 'bg-red-600/95',
};

const VARIANT_ICONS = {
    info: Info,
    success: CircleCheck,
    error: CircleAlert,
} satisfies Record<ToastVariant, unknown>;

interface ToastProps {
    message: string;
    variant: ToastVariant;
    onDismiss: () => void;
}

export function Toast({
    message,
    variant,
    onDismiss,
}: ToastProps) {
    const Icon = VARIANT_ICONS[variant];

    return (
        <div
            // Los errores se anuncian de inmediato; el resto, cortésmente.
            role={variant === 'error' ? 'alert' : 'status'}
            className={`
                pointer-events-auto
                flex items-center gap-3
                rounded-md
                py-3 pl-4 pr-2
                text-sm font-medium text-white
                shadow-xl
                ${VARIANT_STYLES[variant]}
            `}
        >
            <Icon size={18} aria-hidden="true" className="shrink-0" />

            <span className="flex-1">
                {message}
            </span>

            <button
                type="button"
                onClick={onDismiss}
                aria-label="Cerrar aviso"
                className="
                    shrink-0
                    cursor-pointer
                    rounded
                    p-1
                    pointer-coarse:p-2.5
                    text-white/80
                    hover:bg-white/15 hover:text-white
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-white
                "
            >
                <X size={16} />
            </button>
        </div>
    );
}
