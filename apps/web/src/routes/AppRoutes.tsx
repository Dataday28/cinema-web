import {
    Navigate,
    Outlet,
    Route,
    Routes,
    useLocation,
    useParams,
} from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { useAuth } from '../context/AuthContext';
import { usePlayback } from '../context/PlaybackContext';
import { Home } from '../pages/home/Home';
import { Suspense } from 'react';
import { PlayerStatusScreen } from '../components/player/PlayerStatusScreen';
import { LoadingState } from '../components/feedback/LoadingState';
import { getActiveServerAddress } from '../services/jellyfin/serverStore';
import { lazyPage } from './lazyPage';

/*
 * Carga por páginas (V8.4): al abrir la app solo se descarga Inicio. El
 * reproductor (con hls.js, lo más pesado) se descarga al reproducir algo
 * (V7.4) y el resto de páginas al visitarlas por primera vez.
 */
const Watch = lazyPage(() => import('../pages/watch/Watch').then((module) => module.Watch));
const Login = lazyPage(() => import('../pages/login/Login').then((module) => module.Login));
const SelectServer = lazyPage(() =>
    import('../pages/server/SelectServer').then((module) => module.SelectServer)
);
const Movies = lazyPage(() => import('../pages/movies/Movies').then((module) => module.Movies));
const Series = lazyPage(() => import('../pages/series/Series').then((module) => module.Series));
const MyList = lazyPage(() => import('../pages/my-list/MyList').then((module) => module.MyList));
const Search = lazyPage(() => import('../pages/search/Search').then((module) => module.Search));
const Settings = lazyPage(() => import('../pages/settings/Settings').then((module) => module.default));

/** Rutas fuera de AppLayout (servidor y login): carga a pantalla completa. */
function FullScreenSuspense() {
    return (
        <Suspense fallback={<LoadingState fullScreen />}>
            <Outlet />
        </Suspense>
    );
}

const SERVER_PATH = '/servidor';

interface LoginRedirectState {
    from?: string;
}

function RequireAuthentication() {
    const { isAuthenticated, sessionExpired } = useAuth();
    const location = useLocation();

    if (isAuthenticated) {
        return <Outlet />;
    }

    // Si la sesión caducó, volver a esta página tras iniciar sesión.
    const state: LoginRedirectState | undefined = sessionExpired
        ? { from: `${location.pathname}${location.search}` }
        : undefined;

    return <Navigate to="/login" replace state={state} />;
}

function RedirectAuthenticatedUsers() {
    const { isAuthenticated } = useAuth();
    const location = useLocation();

    const from = (location.state as LoginRedirectState | null)?.from;

    // Solo rutas internas (evita redirecciones abiertas).
    const target =
        from && from.startsWith('/') && !from.startsWith('//')
            ? from
            : '/';

    return isAuthenticated
        ? <Navigate to={target} replace />
        : <Outlet />;
}

function WatchRoute() {
    const { itemId } = useParams();
    const { closePlayer } = usePlayback();

    // resetKey (no `key`): un `key` remontaría Watch al pasar de episodio y
    // saldría de pantalla completa (V4.3).
    return itemId
        ? (
            <ErrorBoundary fullScreen resetKey={itemId}>
                <Suspense
                    fallback={
                        <PlayerStatusScreen
                            variant="loading"
                            message="Cargando reproductor…"
                            onBack={closePlayer}
                        />
                    }
                >
                    <Watch itemId={itemId} onClose={closePlayer} />
                </Suspense>
            </ErrorBoundary>
        )
        : <Navigate to="/" replace />;
}

/**
 * Sin servidor configurado (primera vez o tras olvidarlo), todo lleva a la
 * página de selección. El servidor solo cambia con recarga completa, así que
 * basta con leerlo al renderizar.
 */
function RequireServer() {
    return getActiveServerAddress()
        ? <Outlet />
        : <Navigate to={SERVER_PATH} replace />;
}

export function AppRoutes() {
    return (
        <Routes>
            {/* Siempre accesible: primera configuración y "Cambiar servidor". */}
            <Route element={<FullScreenSuspense />}>
                <Route path={SERVER_PATH} element={<SelectServer />} />
            </Route>

            <Route element={<RequireServer />}>
                <Route element={<RedirectAuthenticatedUsers />}>
                    <Route element={<FullScreenSuspense />}>
                        <Route path="/login" element={<Login />} />
                    </Route>
                </Route>

                <Route element={<RequireAuthentication />}>
                    {/* Un solo AppLayout: Navbar y Footer no se remontan al cambiar de sección. */}
                    <Route element={<AppLayout />}>
                        <Route index element={<Home />} />
                        <Route path="/peliculas" element={<Movies />} />
                        <Route path="/series" element={<Series />} />
                        <Route path="/mi-lista" element={<MyList />} />
                        <Route path="/buscar" element={<Search />} />
                        <Route path="/settings" element={<Settings />} />
                    </Route>

                    {/* El reproductor va fuera de AppLayout: sin Navbar ni modal de detalles encima. */}
                    <Route path="watch/:itemId" element={<WatchRoute />} />
                </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
