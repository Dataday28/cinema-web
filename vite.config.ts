import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss()
  ],
  build: {
    // El único chunk mayor de 500 kB es el del reproductor (~630 kB, casi todo
    // hls.js), que ya se descarga solo al reproducir. El aviso sigue saltando
    // si cualquier otro chunk crece por encima de 700 kB.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // Librerías en chunks propios (V8.4): cambian poco, así el navegador
        // las conserva en caché entre versiones de la app. hls.js no se
        // agrupa: solo lo usa el reproductor (chunk diferido).
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
            },
            {
              name: 'jellyfin-vendor',
              test: /node_modules[\\/](@jellyfin[\\/]sdk|axios)[\\/]/,
            },
          ],
        },
      },
    },
  },
})
