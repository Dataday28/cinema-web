import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { MediaDetailsProvider } from './context/MediaDetailsContext.tsx'
import { AuthProvider } from './context/AuthContext.tsx'
import { PlaybackProvider } from './context/PlaybackContext.tsx'
import { PreviewSettingsProvider } from './context/PreviewSettingsContext.tsx'
import { NavigationModeProvider } from './context/NavigationModeContext.tsx'
import { ToastProvider } from './context/ToastProvider.tsx'
import { FavoritesProvider } from './context/FavoritesProvider.tsx'
import { ConnectionProvider } from './context/ConnectionProvider.tsx'
import { ErrorBoundary } from './components/feedback/ErrorBoundary.tsx'
import { TvModeProvider } from './context/TvModeProvider.tsx'
import { initPwa } from './pwa/pwa.ts'

// PWA (V11.2): antes de renderizar, para no perder el aviso de instalación.
initPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fullScreen>
    <TvModeProvider>
    <BrowserRouter>
      <ToastProvider>
        <ConnectionProvider>
          <AuthProvider>
            <FavoritesProvider>
              <MediaDetailsProvider>
                <PlaybackProvider>
                  <NavigationModeProvider>
                    <PreviewSettingsProvider>
                      <App />
                    </PreviewSettingsProvider>
                  </NavigationModeProvider>
                </PlaybackProvider>
              </MediaDetailsProvider>
            </FavoritesProvider>
          </AuthProvider>
        </ConnectionProvider>
      </ToastProvider>
    </BrowserRouter>
    </TvModeProvider>
    </ErrorBoundary>
  </StrictMode>,
)
