import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { Toast } from '../components/feedback/Toast';
import {
    ToastContext,
    type ToastOptions,
    type ToastVariant,
} from './toastContext';

interface ToastEntry {
    id: number;
    message: string;
    variant: ToastVariant;
}

const DEFAULT_DURATION_MS = 4000;
const ERROR_DURATION_MS = 6000;
/** Como mucho se muestran estos avisos a la vez (los más antiguos salen). */
const MAX_TOASTS = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<ToastEntry[]>([]);
    const nextIdRef = useRef(0);
    const timersRef = useRef(new Map<number, number>());

    const dismissToast = useCallback((id: number) => {
        const timer = timersRef.current.get(id);

        if (timer !== undefined) {
            window.clearTimeout(timer);
            timersRef.current.delete(id);
        }

        setToasts((current) =>
            current.filter((toast) => toast.id !== id)
        );
    }, []);

    const showToast = useCallback(({
        message,
        variant = 'info',
        duration,
    }: ToastOptions) => {
        const id = nextIdRef.current++;

        setToasts((current) => {
            // Evitar duplicados idénticos seguidos (p. ej. doble clic).
            const withoutDuplicate = current.filter((toast) =>
                toast.message !== message || toast.variant !== variant
            );

            return [
                ...withoutDuplicate,
                { id, message, variant },
            ].slice(-MAX_TOASTS);
        });

        const timeout =
            duration ??
            (variant === 'error' ? ERROR_DURATION_MS : DEFAULT_DURATION_MS);

        timersRef.current.set(
            id,
            window.setTimeout(() => dismissToast(id), timeout)
        );
    }, [dismissToast]);

    useEffect(() => {
        const timers = timersRef.current;

        return () => {
            timers.forEach((timer) => window.clearTimeout(timer));
            timers.clear();
        };
    }, []);

    const value = useMemo(
        () => ({ showToast }),
        [showToast]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}

            {/* Por encima del reproductor (z-100) y de los modales (z-200). */}
            <div
                className="
                    pointer-events-none
                    fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 z-400
                    flex w-[min(32rem,calc(100vw-2rem))]
                    -translate-x-1/2
                    flex-col gap-2
                "
            >
                {toasts.map((toast) => (
                    <Toast
                        key={toast.id}
                        message={toast.message}
                        variant={toast.variant}
                        onDismiss={() => dismissToast(toast.id)}
                    />
                ))}
            </div>
        </ToastContext.Provider>
    );
}
