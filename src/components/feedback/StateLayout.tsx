import type { ReactNode } from 'react';

interface StateLayoutProps {
    /** Ocupa toda la pantalla (página completa) o solo una sección. */
    fullScreen?: boolean;
    role?: 'status' | 'alert';
    children: ReactNode;
}

/** Contenedor común de LoadingState, EmptyState y ErrorState. */
export function StateLayout({
    fullScreen = false,
    role,
    children,
}: StateLayoutProps) {
    return (
        <div
            role={role}
            className={`
                flex flex-col items-center justify-center
                gap-4 px-6 text-center text-white
                ${fullScreen
                    ? 'min-h-screen bg-[#080a0d]'
                    : 'py-16'
                }
            `}
        >
            {children}
        </div>
    );
}
