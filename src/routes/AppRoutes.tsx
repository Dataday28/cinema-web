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
import { Login } from '../pages/login/Login';
import { lazy, Suspense } from 'react';
import { PlayerStatusScreen } from '../components/player/PlayerStatusScreen';

/*
 * El reproductor (y hls.js, lo más pesado del bundle) se descarga solo al
 * reproducir algo, no al abrir la app (V7.4).
 */
const Watch = lazy(() =>
    import('../pages/watch/Watch').then((module) => ({ default: module.Watch }))
);
import { Movies } from '../pages/movies/Movies';
import { Series } from '../pages/series/Series';
import { MyList } from '../pages/my-list/MyList';
import { Search } from '../pages/search/Search';
import Settings from '../pages/settings/Settings';
import { SelectServer } from '../pages/server/SelectServer';
import { getActiveServerAddress } from '../services/jellyfin/serverStore';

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
            <Route path={SERVER_PATH} element={<SelectServer />} />

            <Route element={<RequireServer />}>
                <Route element={<RedirectAuthenticatedUsers />}>
                    <Route path="/login" element={<Login />} />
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
