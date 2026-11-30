import { useSyncExternalStore } from 'react';

import { getInstallState, subscribeInstallState, type InstallState } from '../pwa/pwa';

/** Estado de instalación de la PWA (V11.2). */
export function useInstallPrompt(): InstallState {
    return useSyncExternalStore(subscribeInstallState, getInstallState);
}
