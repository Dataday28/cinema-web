import { Link } from 'react-router-dom';
import { useConnection } from '../../hooks/useConnection';
import { APP_NAME, APP_VERSION } from '../../appInfo';

const links = [
    { label: 'Inicio', href: '/' },
    { label: 'Películas', href: '/peliculas' },
    { label: 'Series', href: '/series' },
    { label: 'Mi lista', href: '/mi-lista' },
    { label: 'Configuración', href: '/settings' },
];

/** Pie de página de las pantallas con Navbar (no se muestra en el reproductor). */
export function Footer() {
    const { status, serverInfo } = useConnection();

    const serverLabel =
        serverInfo?.name
            ? `${serverInfo.name}${serverInfo.version ? ` · Jellyfin ${serverInfo.version}` : ''}`
            : null;

    return (
        <footer className="mt-auto border-t border-white/10 bg-[#080a0d] px-4 py-10 text-sm text-white/50 sm:px-8 md:px-12 lg:px-16">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <nav aria-label="Enlaces del pie de página">
                    <ul className="flex flex-wrap gap-x-6 gap-y-2">
                        {links.map((link) => (
                            <li key={link.href}>
                                <Link
                                    to={link.href}
                                    className="transition-colors hover:text-white focus-visible:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
                                >
                                    {link.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                {serverLabel && (
                    <p className="flex items-center gap-2">
                        <span
                            aria-hidden="true"
                            className={`h-2 w-2 rounded-full ${status === 'online' ? 'bg-emerald-400' : 'bg-amber-400'}`}
                        />
                        <span>
                            {status === 'online' ? 'Conectado a ' : 'Sin conexión con '}
                            <span className="text-white/70">{serverLabel}</span>
                        </span>
                    </p>
                )}
            </div>

            <p className="mt-6 text-xs text-white/35">
                {APP_NAME} {APP_VERSION} · Cliente web personal para Jellyfin. Jellyfin es un
                proyecto de software libre; este cliente no está afiliado al proyecto oficial.
            </p>
        </footer>
    );
}
