import { AppRoutes } from './routes/AppRoutes';
import { TvRemoteHandler } from './components/tv/TvRemoteHandler';

function App() {
  return (
    <>
      <AppRoutes />
      {/* Atrás del mando y confirmación de salida (solo en modo TV). */}
      <TvRemoteHandler />
    </>
  );
}

export default App;
