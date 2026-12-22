import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        coverage: {
            enabled: true,
            include: ['scripts/**/*.ts', 'skills/**/*.ts'],
            provider: 'v8',
            reporter: ['text-summary', 'html'],
            reportOnFailure: true,
        },
        include: ['scripts/**/*.spec.ts'],
        // GitHub Actions sets GITHUB_ACTIONS, which adds annotations of failed tests on the pull request.
        reporters: ['dot', ...(process.env['GITHUB_ACTIONS'] === 'true' ? ['github-actions'] : [])],
        sequence: {
            shuffle: true,
        },
    },
});
