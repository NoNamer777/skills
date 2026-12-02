import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        coverage: {
            enabled: true,
            include: ['scripts/**/*.ts'],
            provider: 'v8',
            reporter: ['text-summary', 'html'],
            reportOnFailure: true,
        },
        include: ['scripts/**/*.spec.ts'],
        sequence: {
            shuffle: true,
        },
    },
});
