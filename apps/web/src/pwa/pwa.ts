/**
 * PWA (V11.2): registro del service worker y aviso de instalación.
 *
 * `beforeinstallprompt` llega una sola vez y pronto (Chrome/Brave/Edge), antes
 * de que se abra Configuración: se guarda aquí desde el arranque y la página lo
 * lee con `useInstallPrompt`. Safari y Firefox no lo tienen: allí se instala
 * desde el menú del navegador.
 */

/** Evento no estándar de Chromium (no está en los tipos del DOM). */
interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallState {
    /** El navegador permite instalar ahora (hay evento guardado). */
    canInstall: boolean;
    /** Abierta como app instalada (ventana propia). */
    installed: boolean;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let state: InstallState = { canInstall: false, installed: false };
const listeners = new Set<() => void>();

function setState(next: InstallState) {
    state = next;
    listeners.forEach((listener) => listener());
}

function isStandalone(): boolean {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        // iOS Safari
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

export function subscribeInstallState(listener: () => void): () => void {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

export function getInstallState(): InstallState {
    return state;
}

/** Muestra el diálogo del navegador. true si el usuario aceptó. */
export async function promptInstall(): Promise<boolean> {
    const event = deferredPrompt;

    if (!event) return false;

    // El evento solo se puede usar una vez.
    deferredPrompt = null;
    setState({ ...state, canInstall: false });

    await event.prompt();
    const choice = await event.userChoice;

    return choice.outcome === 'accepted';
}

export function initPwa() {
    setState({ canInstall: false, installed: isStandalone() });

    window.addEventListener('beforeinstallprompt', (event) => {
        // Sin la mini-barra automática: se ofrece desde Configuración.
        event.preventDefault();
        deferredPrompt = event as BeforeInstallPromptEvent;
        setState({ ...state, canInstall: true });
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        setState({ canInstall: false, installed: true });
    });

    // Solo en producción: en desarrollo la caché interferiría con Vite.
    // Requiere contexto seguro (https o localhost); por http en la red local
    // el navegador no lo permite y la app funciona igual, sin instalar.
    if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js').catch(() => {
                // Sin service worker la app funciona igual (solo no se instala).
            });
        });
    }
}
