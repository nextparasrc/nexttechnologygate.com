import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Server tests share module-level state (runtime singleton, COMMERCE);
    // run files in isolation.
    isolate: true,
  },
});
