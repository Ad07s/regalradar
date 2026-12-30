import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests nutzen eine feste Uhr in deutscher Zeit
    env: { TZ: 'Europe/Berlin' },
    testTimeout: 20_000,
  },
});
