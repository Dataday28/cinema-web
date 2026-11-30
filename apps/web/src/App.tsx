import { AppRoutes } from './routes/AppRoutes';
import { TvRemoteHandler } from './components/tv/TvRemoteHandler';
import { TvSpatialNavigation } from './components/tv/TvSpatialNavigation';

function App() {
  return (
    <>
      <AppRoutes />
      {/* Atrás del mando y confirmación de salida (solo en modo TV). */}
      <TvRemoteHandler />
      {/* Flechas del mando en toda la página (solo en modo TV). */}
      <TvSpatialNavigation />
    </>
  );
}

export default App;
