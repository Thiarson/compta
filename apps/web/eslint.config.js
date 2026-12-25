import react from '@compta/eslint-config/react';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['src/paraglide']),
  ...react,
  {
    files: ['src/components/ui/sidebar.tsx'],
    rules: {
      'react-refresh/only-export-components': ['warn', { allowExportNames: ['useSidebar'] }],
    },
  },
]);
