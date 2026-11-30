import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // Contextos antiguos: exportan Provider + hook (useX) en el mismo archivo.
    // Solo afecta a Fast Refresh en desarrollo (recarga completa al editarlos).
    // Los contextos nuevos usan el patrón separado (toastContext.ts +
    // ToastProvider.tsx + hooks/useToast.ts) y no necesitan esta excepción.
    files: ['src/context/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': ['error', {
        allowConstantExport: true,
        allowExportNames: [
          'useAuth',
          'useMediaDetails',
          'usePlayback',
          'useNavigationMode',
          'usePreviewSettings',
          'DEFAULT_PREVIEW_SETTINGS',
        ],
      }],
    },
  },
])
