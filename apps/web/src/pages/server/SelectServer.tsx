import {
    useCallback,
    useEffect,
    useState,
    type FormEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Server, X } from 'lucide-react';
import {
    checkServers,
    findServer,
    getSuggestedAddresses,
    type FoundServer,
} from '../../services/jellyfin/discovery';
import {
    getActiveServerAddress,
    getSavedServers,
    removeSavedServer,
    saveActiveServer,
    updateSavedServerInfo,
    type SavedServer,
} from '../../services/jellyfin/serverStore';
import { readServerSession } from '../../services/jellyfin/sessionStore';

type ServerStatus = 'checking' | 'online' | 'offline';

interface ServerCardProps {
    address: string;
    name?: string;
    version?: string;
    status: ServerStatus;
    isActive?: boolean;
    onConnect: () => void;
    onRemove?: () => void;
}

function ServerCard({
    address,
    name,
    version,
    status,
    isActive = false,
    onConnect,
    onRemove,
}: ServerCardProps) {
    const statusLabel = {
        checking: 'Comprobando…',
        online: version ? `Disponible · Jellyfin ${version}` : 'Disponible',
        offline: 'No responde',
    }[status];

    return (
        <li className="flex items-stretch gap-2">
            <button
                type="button"
                onClick={onConnect}
                disabled={status !== 'online'}
                className="
                    flex flex-1 items-center gap-4
                    cursor-pointer
                    rounded-lg
                    border border-white/10
                    bg-white/5
                    p-4
                    text-left
                    transition-colors
                    hover:border-white/30 hover:bg-white/10
                    focus:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-sky-400
                    disabled:cursor-not-allowed
                    disabled:opacity-60
                    disabled:hover:border-white/10
                    disabled:hover:bg-white/5
                "
            >
                <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-fuchsia-500/70 to-blue-500/70"
                >
                    <Server size={20} />
                </span>

                <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                        {name ?? address}
                        {isActive && (
                            <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 text-xs font-medium">
                                Actual
                            </span>
                        )}
                    </span>

                    {name && (
                        <span className="block truncate text-sm text-white/50">
                            {address}
                        </span>
                    )}

                    <span className="mt-1 flex items-center gap-1.5 text-xs text-white/60">
                        <span
                            aria-hidden="true"
                            className={`h-2 w-2 rounded-full ${
                                status === 'online'
                                    ? 'bg-emerald-400'
                                    : status === 'offline'
                                        ? 'bg-red-400'
                                        : 'bg-white/40 animate-pulse'
                            }`}
                        />
                        {statusLabel}
                    </span>
                </span>
            </button>

            {onRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    aria-label={`Olvidar el servidor ${name ?? address}`}
                    title="Olvidar servidor"
                    className="
                        flex w-11 shrink-0 items-center justify-center
                        cursor-pointer
                        rounded-lg
                        text-white/50
                        hover:bg-white/10 hover:text-white
                        focus:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-sky-400
                    "
                >
                    <X size={18} />
                </button>
            )}
        </li>
    );
}

/**
 * Selección de servidor (V6.5), similar a la de las apps de Jellyfin:
 * servidores usados antes, sugerencias que responden y dirección manual.
 * Aparece si no hay servidor configurado y desde "Cambiar servidor".
 */
export function SelectServer() {
    const navigate = useNavigate();

    const [activeAddress] = useState(getActiveServerAddress);
    const [savedServers, setSavedServers] = useState<SavedServer[]>(getSavedServers);
    const [statuses, setStatuses] = useState<Record<string, ServerStatus>>({});
    const [suggested, setSuggested] = useState<FoundServer[]>([]);
    const [isScanning, setIsScanning] = useState(true);
    const [scanToken, setScanToken] = useState(0);

    const [input, setInput] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const hasActiveSession =
        activeAddress !== null && readServerSession(activeAddress) !== null;

    // Comprobar guardados y sugerencias (en paralelo, una sola vez por "Buscar de nuevo").
    useEffect(() => {
        let cancelled = false;

        const saved = getSavedServers().map((server) => server.address);
        const suggestions = getSuggestedAddresses()
            .filter((address) => !saved.includes(address));

        checkServers([...saved, ...suggestions])
            .catch(() => [] as FoundServer[])
            .then((found) => {
                if (cancelled) return;

                const byAddress = new Map(found.map((server) => [server.address, server]));

                // Guardar nombre/versión actualizados de los servidores conocidos.
                for (const server of found) {
                    if (saved.includes(server.address)) {
                        updateSavedServerInfo(server.address, {
                            name: server.name,
                            version: server.version,
                        });
                    }
                }

                setSavedServers(getSavedServers());
                setStatuses(Object.fromEntries(
                    saved.map((address) => [
                        address,
                        byAddress.has(address) ? 'online' : 'offline',
                    ])
                ));
                setSuggested(found.filter((server) => !saved.includes(server.address)));
                setIsScanning(false);
            });

        return () => {
            cancelled = true;
        };
    }, [scanToken]);

    const rescan = () => {
        setIsScanning(true);
        setStatuses({});
        setScanToken((token) => token + 1);
    };

    const connect = useCallback((server: FoundServer) => {
        const isSameServer = server.address === activeAddress;

        saveActiveServer({
            address: server.address,
            name: server.name,
            version: server.version,
        });

        if (isSameServer && hasActiveSession) {
            navigate('/', { replace: true });
            return;
        }

        // Otro servidor: recarga completa para no mezclar datos, cachés ni
        // sesiones del anterior. Sin sesión guardada, la app lleva al login.
        window.location.assign('/');
    }, [activeAddress, hasActiveSession, navigate]);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!input.trim()) {
            setFormError('Escribe la dirección de tu servidor.');
            return;
        }

        setIsSearching(true);
        setFormError(null);

        try {
            const server = await findServer(input);

            if (server) {
                connect(server);
                return;
            }

            setFormError(
                'No se encontró un servidor de Jellyfin en esa dirección. ' +
                'Comprueba la dirección y el puerto, y que el servidor esté encendido.'
            );
        } catch (error) {
            console.warn('Error buscando el servidor:', error);
            setFormError('No se pudo comprobar esa dirección. Revisa que esté bien escrita.');
        } finally {
            setIsSearching(false);
        }
    };

    const handleRemove = (address: string) => {
        removeSavedServer(address);
        setSavedServers(getSavedServers());
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-[#080a0d] px-4 py-16 text-white">
            <div className="w-full max-w-xl space-y-10">
                <header className="text-center">
                    <h1 className="text-3xl font-bold md:text-4xl">
                        Conectar a un servidor
                    </h1>
                    <p className="mt-2 text-white/60">
                        Elige tu servidor de Jellyfin o escribe su dirección.
                    </p>
                </header>

                {savedServers.length > 0 && (
                    <section aria-labelledby="saved-servers-title" className="space-y-3">
                        <h2 id="saved-servers-title" className="text-sm font-semibold uppercase tracking-wide text-white/50">
                            Tus servidores
                        </h2>

                        <ul className="space-y-2">
                            {savedServers.map((server) => (
                                <ServerCard
                                    key={server.address}
                                    address={server.address}
                                    name={server.name}
                                    version={server.version}
                                    status={statuses[server.address] ?? 'checking'}
                                    isActive={server.address === activeAddress}
                                    onConnect={() => connect(server)}
                                    onRemove={() => handleRemove(server.address)}
                                />
                            ))}
                        </ul>
                    </section>
                )}

                <section aria-labelledby="found-servers-title" className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 id="found-servers-title" className="text-sm font-semibold uppercase tracking-wide text-white/50">
                            Encontrados
                        </h2>

                        <button
                            type="button"
                            onClick={rescan}
                            disabled={isScanning}
                            className="flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-sm text-white/70 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-wait disabled:opacity-60"
                        >
                            <RefreshCw size={14} aria-hidden="true" className={isScanning ? 'animate-spin motion-reduce:animate-none' : ''} />
                            Buscar de nuevo
                        </button>
                    </div>

                    <div aria-live="polite">
                        {isScanning ? (
                            <p className="text-sm text-white/50">Buscando servidores…</p>
                        ) : suggested.length > 0 ? (
                            <ul className="space-y-2">
                                {suggested.map((server) => (
                                    <ServerCard
                                        key={server.address}
                                        address={server.address}
                                        name={server.name}
                                        version={server.version}
                                        status="online"
                                        onConnect={() => connect(server)}
                                    />
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-white/50">
                                No se encontraron servidores automáticamente. El navegador no puede
                                explorar la red local como las apps de Jellyfin: escribe la dirección abajo.
                            </p>
                        )}
                    </div>
                </section>

                <section aria-labelledby="manual-server-title" className="space-y-3">
                    <h2 id="manual-server-title" className="text-sm font-semibold uppercase tracking-wide text-white/50">
                        Añadir servidor
                    </h2>

                    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                        <label className="block">
                            <span className="sr-only">Dirección del servidor</span>
                            <input
                                type="text"
                                inputMode="url"
                                autoComplete="url"
                                spellCheck={false}
                                value={input}
                                onChange={(event) => setInput(event.target.value)}
                                placeholder="Ej.: 192.168.1.10, mi-servidor:8096 o https://jellyfin.ejemplo.com"
                                aria-invalid={formError !== null}
                                aria-describedby={formError ? 'server-form-error' : 'server-form-hint'}
                                className="w-full rounded-md border border-white/10 bg-white/10 px-4 py-3 outline-none transition placeholder:text-gray-500 focus:border-white/30 focus:bg-white/15"
                            />
                        </label>

                        {formError ? (
                            <p id="server-form-error" role="alert" className="text-sm text-red-400">
                                {formError}
                            </p>
                        ) : (
                            <p id="server-form-hint" className="text-xs text-white/40">
                                Si no indicas el puerto, se prueban 8096 (http) y 8920 (https).
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isSearching}
                            className="w-full cursor-pointer rounded-md bg-white px-4 py-3 font-semibold text-black transition hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a0d] disabled:cursor-wait disabled:opacity-60"
                        >
                            {isSearching ? 'Buscando servidor…' : 'Conectar'}
                        </button>
                    </form>
                </section>

                {hasActiveSession && (
                    <div className="text-center">
                        <button
                            type="button"
                            onClick={() => {
                                const historyIndex =
                                    (window.history.state as { idx?: number } | null)?.idx ?? 0;

                                if (historyIndex > 0) {
                                    navigate(-1);
                                } else {
                                    navigate('/', { replace: true });
                                }
                            }}
                            className="inline-flex cursor-pointer items-center gap-2 rounded px-3 py-2 text-sm text-white/70 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                        >
                            <ArrowLeft size={16} aria-hidden="true" />
                            Volver
                        </button>
                    </div>
                )}
            </div>
        </main>
    );
}
