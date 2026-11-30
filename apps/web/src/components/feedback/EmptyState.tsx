import type { ReactNode } from 'react';
import { StateAction } from './StateAction';
import { StateLayout } from './StateLayout';

interface EmptyStateProps {
    title: string;
    description?: string;
    /** Icono decorativo (p. ej. de lucide-react). */
    icon?: ReactNode;
    action?: {
        label: string;
        onClick: () => void;
    };
    fullScreen?: boolean;
}

export function EmptyState({
    title,
    description,
    icon,
    action,
    fullScreen = false,
}: EmptyStateProps) {
    return (
        <StateLayout fullScreen={fullScreen} role="status">
            {icon && (
                <div aria-hidden="true" className="text-white/40">
                    {icon}
                </div>
            )}

            <h2 className="text-xl font-semibold">
                {title}
            </h2>

            {description && (
                <p className="max-w-md text-white/60">
                    {description}
                </p>
            )}

            {action && (
                <StateAction
                    label={action.label}
                    onClick={action.onClick}
                />
            )}
        </StateLayout>
    );
}
