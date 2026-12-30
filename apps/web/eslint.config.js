import react from '@compta/eslint-config/react';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([globalIgnores(['src/paraglide']), ...react]);
