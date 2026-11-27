import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../feedback/ErrorBoundary';
import { MediaDetails } from '../media-details/MediaDetails';
import Navbar from '../navigation/Navbar';
import { Footer } from './Footer';

export function AppLayout() {
    const location = useLocation();

    return (
        <div className="flex min-h-screen flex-col bg-black text-white">
            <Navbar />

            {/* Por página: un fallo deja el Navbar usable; se reinicia al navegar. */}
            <ErrorBoundary resetKey={location.pathname}>
                <Outlet />
            </ErrorBoundary>

            <Footer />

            {/* Un fallo del modal lo captura el ErrorBoundary global (main.tsx). */}
            <MediaDetails />
        </div>
    );
}
