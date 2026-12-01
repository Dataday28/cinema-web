import {
    useState,
    type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getActiveServer } from '../../services/jellyfin/serverStore';
import {
    classifyJellyfinError,
    getJellyfinErrorMessage,
} from '@jellyfin-cinema/core/jellyfin/errors';

export function Login() {

    const {
        login,
        isLoading,
        sessionExpired,
    } = useAuth();

    // Fijo durante la visita: cambiar de servidor recarga la página.
    const [activeServer] = useState(getActiveServer);

    const [username, setUsername] =
        useState('');

    const [password, setPassword] =
        useState('');

    const [error, setError] =
        useState<string | null>(null);

    const handleSubmit = async (
        event: FormEvent
    ) => {

        event.preventDefault();

        setError(null);

        try {

            await login(
                username,
                password
            );

        } catch (error) {

            const kind = classifyJellyfinError(error);

            console.error('Error al iniciar sesión:', kind);

            // En el login, 401 significa credenciales incorrectas (no sesión caducada).
            setError(
                kind === 'unauthorized'
                    ? 'Usuario o contraseña incorrectos.'
                    : getJellyfinErrorMessage(kind)
            );

        }
    };

    return (
        <main
            className="
                flex
                min-h-screen
                items-center
                justify-center
                bg-[#080a0d]
                px-4
                text-white
            "
        >

            <div className="w-full max-w-md">

                <h1
                    className="
                        mb-2
                        text-center
                        text-4xl
                        font-bold
                    "
                >
                    Iniciar sesión
                </h1>

                <p
                    className="
                        mb-8
                        text-center
                        text-gray-400
                    "
                >
                    Accede a tu biblioteca
                </p>

                {activeServer && (
                    <div className="mb-6 flex items-center justify-between gap-3 rounded-md border border-white/10 bg-white/5 px-4 py-3 text-sm">
                        <span className="min-w-0">
                            <span className="block text-xs text-white/50">Servidor</span>
                            <span className="block truncate font-medium">
                                {activeServer.name ?? activeServer.address}
                            </span>
                        </span>

                        <Link
                            to="/servidor"
                            className="shrink-0 rounded px-2 py-1 font-semibold text-sky-300 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                        >
                            Cambiar
                        </Link>
                    </div>
                )}

                {sessionExpired && !error && (
                    <p
                        role="status"
                        className="
                            mb-6
                            rounded-md
                            border border-amber-400/30
                            bg-amber-400/10
                            px-4 py-3
                            text-sm text-amber-200
                        "
                    >
                        Tu sesión ha caducado o se cerró desde el servidor. Vuelve a iniciar sesión para continuar.
                    </p>
                )}

                <form
                    onSubmit={handleSubmit}
                    className="space-y-4"
                >

                    <input
                        type="text"
                        value={username}
                        onChange={(event) =>
                            setUsername(
                                event.target.value
                            )
                        }
                        placeholder="Usuario"
                        autoComplete="username"
                        className="
                            w-full
                            rounded-md
                            border
                            border-white/10
                            bg-white/10
                            px-4
                            py-3
                            outline-none
                            transition
                            placeholder:text-gray-500
                            focus:border-white/30
                            focus:bg-white/15
                            "
                    />

                    <input
                        type="password"
                        value={password}
                        onChange={(event) =>
                            setPassword(
                                event.target.value
                            )
                        }
                        placeholder="Contraseña"
                        autoComplete="current-password"
                        className="
                            w-full
                            rounded-md
                            border
                            border-white/10
                            bg-white/10
                            px-4
                            py-3
                            outline-none
                            transition
                            placeholder:text-gray-500
                            focus:border-white/30
                            focus:bg-white/15
                            "
                    />

                    {error && (
                        <p role="alert" className="text-sm text-red-400">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={
                            isLoading ||
                            !username
                        }
                        className="
                            w-full
                            rounded-md
                            bg-white
                            px-4
                            py-3
                            font-semibold
                            text-black
                            transition
                            hover:bg-gray-200
                            disabled:cursor-not-allowed
                            disabled:opacity-50
                            "
                    >
                        {isLoading
                            ? 'Iniciando sesión...'
                            : 'Iniciar sesión'}
                    </button>

                </form>

            </div>

        </main>
    );
}