import { PreviewSettingsPanel } from "../../components/settings/PreviewSettingsPanel";
import { TvModeSettingsPanel } from "../../components/settings/TvModeSettingsPanel";
import { InstallAppPanel } from "../../components/settings/InstallAppPanel";


export default function Settings() {
    return (
        <main className="min-h-screen bg-[#101010] px-4 pb-16 pt-28 text-white sm:px-6 md:px-12">
            <div className="mx-auto max-w-5xl">
                <header className="mb-10">
                    <h1 className="text-3xl font-bold">
                        Configuración
                    </h1>

                    <p className="mt-2 text-zinc-400">
                        Personaliza tu experiencia de reproducción.
                    </p>
                </header>

                <div className="space-y-6">
                    <PreviewSettingsPanel />
                    <TvModeSettingsPanel />
                    <InstallAppPanel />
                </div>
            </div>
        </main>
    );
}