import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// The Prettier config comes last, so it turns off the rules that conflict with Prettier after every config that could
// turn them on.
export default defineConfig(
    // ESLint doesn't read .gitignore, so it needs its own entry to skip the coverage report that Vitest writes.
    globalIgnores(['coverage/']),
    {
        files: ['**/*.ts'],
        extends: [js.configs.recommended, tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },
    prettier,
);
