// Konfigurasi Vitest untuk unit testing, integration testing, dan code coverage.
const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup/test-setup.js'],
    include: ['tests/**/*.test.js'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: './coverage',
      // Yang dihitung hanya kode backend (logika aplikasi).
      include: ['app.js', 'config/**/*.js', 'controllers/**/*.js', 'middlewares/**/*.js', 'models/**/*.js', 'routes/**/*.js', 'services/**/*.js', 'utils/**/*.js'],
      // Tidak dihitung: file test, data awal, JavaScript browser, template tampilan, log.
      exclude: ['tests/**', 'seeders/**', 'public/**', 'views/**', 'logs/**', 'coverage/**', 'node_modules/**', 'vitest.config.js'],
    },
  },
});
