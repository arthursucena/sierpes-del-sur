import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: [
      ...configDefaults.exclude,
      '**/.local-backups/**',
      '**/.avatar-frontend-backups/**',
      '**/.avatar-security-backups/**',
      'functions/lib/**',
    ],
  },
});
