import { StateAction } from './StateAction';
import { StateLayout } from './StateLayout';

interface ErrorStateProps {
    title?: string;
    message?: string;
    onRetry?: () => void;
    retryLabel?: string;
    fullScreen?: boolean;
}

export function ErrorState({
    title = 'Algo salió mal',
    message = 'Comprueba la conexión con Jellyfin e inténtalo de nuevo.',
    onRetry,
    retryLabel = 'Reintentar',
    fullScreen = false,
}: ErrorStateProps) {
    return (
        <StateLayout fullScreen={fullScreen} role="alert">
            <h2 className="text-2xl font-semibold">
                {title}
            </h2>

            <p className="max-w-md text-white/60">
                {message}
            </p>

            {onRetry && (
                <StateAction
                    label={retryLabel}
                    onClick={onRetry}
                />
            )}
        </StateLayout>
    );
}
