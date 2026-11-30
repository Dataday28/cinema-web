import { useTvMode } from '../../hooks/useTvMode';
import type { TvModePreference } from '../../utils/tvRemote';

const OPTIONS: { value: TvModePreference; label: string }[] = [
    { value: 'auto', label: 'Automático' },
    { value: 'on', label: 'Activado' },
    { value: 'off', label: 'Desactivado' },
];

/** Modo TV (V10.1): manejo con mando a distancia. */
export function TvModeSettingsPanel() {
    const { preference, detected, isTvMode, setPreference } = useTvMode();

    return (
        <section className="max-w-xl space-y-4 rounded-xl bg-zinc-900 p-6 text-white">
            <div>
                <h2 className="text-xl font-semibold">
                    Modo TV
                </h2>

                <p className="mt-1 text-sm text-zinc-400">
                    Para usar la app con el mando a distancia: el botón Atrás cierra lo
                    abierto o vuelve a la página anterior y pide confirmación antes de
                    salir. "Automático" lo activa si el navegador se identifica como
                    televisor
                    {detected ? ' (este lo hace).' : ' (este no lo hace).'}
                </p>
            </div>

            <fieldset>
                <legend className="sr-only">Modo TV</legend>

                <div className="flex flex-wrap gap-3">
                    {OPTIONS.map((option) => (
                        <label
                            key={option.value}
                            className="
                                flex cursor-pointer items-center gap-2
                                rounded-lg border border-white/20 px-4 py-2
                                has-checked:border-white has-checked:bg-white/10
                                has-focus-visible:ring-2 has-focus-visible:ring-sky-400
                            "
                        >
                            <input
                                type="radio"
                                name="tv-mode"
                                value={option.value}
                                checked={preference === option.value}
                                onChange={() => setPreference(option.value)}
                                className="h-4 w-4 accent-red-600"
                            />
                            {option.label}
                        </label>
                    ))}
                </div>
            </fieldset>

            <p className="text-sm text-zinc-400" aria-live="polite">
                Estado actual: {isTvMode ? 'activado' : 'desactivado'}.
            </p>
        </section>
    );
}
