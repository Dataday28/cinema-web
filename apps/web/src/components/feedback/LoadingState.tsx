import { StateLayout } from './StateLayout';

interface LoadingStateProps {
    /** Texto para lectores de pantalla (y visible bajo el spinner). */
    label?: string;
    fullScreen?: boolean;
}

export function LoadingState({
    label = 'Cargando…',
    fullScreen = false,
}: LoadingStateProps) {
    return (
        <StateLayout fullScreen={fullScreen} role="status">
            <div
                aria-hidden="true"
                className="
                    h-12 w-12
                    animate-spin
                    motion-reduce:animate-none
                    rounded-full
                    border-4
                    border-white/20
                    border-t-amber-400
                "
            />

            <p className="text-sm text-white/60">
                {label}
            </p>
        </StateLayout>
    );
}
