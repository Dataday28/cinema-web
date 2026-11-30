import { useContext } from 'react';
import { ToastContext } from '../context/toastContext';

/** Avisos breves globales: `showToast({ message, variant })`. */
export function useToast() {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error(
            'useToast debe utilizarse dentro de ToastProvider'
        );
    }

    return context;
}
