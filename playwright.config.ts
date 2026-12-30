import { defineConfig, devices } from '@playwright/test';

// End-to-End-Tests gegen die gebaute App (vorher `npm run build`). Backend und Frontend laufen zusammen
// auf einem eigenen Port, die Datenbank liegt nur im Arbeitsspeicher und ist bei jedem Lauf frisch.
const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  // Alle Tests teilen sich eine Datenbank, deshalb nacheinander
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome', // nutzt den installierten Chrome, kein zusätzlicher Download
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', testIgnore: 'handy.spec.ts', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'handy', testMatch: 'handy.spec.ts', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  webServer: {
    command: 'npm start',
    url: `http://localhost:${PORT}/api/health`,
    env: { PORT: String(PORT), DATABASE_URL: 'memory' },
  },
});
