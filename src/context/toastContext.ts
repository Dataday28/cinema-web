import { createContext } from 'react';

export type ToastVariant =
    | 'info'
    | 'success'
    | 'error';

export interface ToastOptions {
    message: string;
    variant?: ToastVariant;
    /** Milisegundos visible; por defecto 4000 (errores 6000). */
    duration?: number;
}

export interface ToastContextValue {
    showToast: (options: ToastOptions) => void;
}

/*
 * Contexto separado del Provider (ToastProvider.tsx) y del hook
 * (hooks/useToast.ts) para cumplir react-refresh/only-export-components.
 */
export const ToastContext =
    createContext<ToastContextValue | undefined>(undefined);
