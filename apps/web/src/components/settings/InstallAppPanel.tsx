import { useState } from 'react';

import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { promptInstall } from '../../pwa/pwa';

/** Instalar la app (PWA, V11.2). */
export function InstallAppPanel() {
    const { canInstall, installed } = useInstallPrompt();
    const [dismissed, setDismissed] = useState(false);

    const handleInstall = async () => {
        const accepted = await promptInstall();

        if (!accepted) setDismissed(true);
    };

    let status: string;

    if (installed) {
        status = 'Estás usando la app instalada.';
    } else if (canInstall) {
        status = 'Instálala para abrirla desde el inicio del móvil o del escritorio, en su propia ventana.';
    } else if (!window.isSecureContext) {
        status =
            'Para instalarla hace falta abrir la web con https (o en localhost). Por http en la red local se puede usar igual, pero no instalar.';
    } else {
        status = dismissed
            ? 'Instalación cancelada. Puedes instalarla más tarde desde el menú del navegador ("Instalar app" o "Añadir a pantalla de inicio").'
            : 'Si el navegador lo permite, instálala desde su menú ("Instalar app" o "Añadir a pantalla de inicio").';
    }

    return (
        <section className="max-w-xl space-y-4 rounded-xl bg-zinc-900 p-6 text-white">
            <div>
                <h2 className="text-xl font-semibold">
                    Instalar la app
                </h2>

                <p className="mt-1 text-sm text-zinc-400" aria-live="polite">
                    {status}
                </p>
            </div>

            {canInstall && !installed && (
                <button
                    type="button"
                    onClick={() => void handleInstall()}
                    className="cursor-pointer rounded-lg bg-white px-5 py-2.5 font-semibold text-black hover:bg-white/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                >
                    Instalar
                </button>
            )}
        </section>
    );
}
