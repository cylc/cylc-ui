/**
 * Copyright (C) Earth Sciences New Zealand & British Crown (Met Office) & Contributors.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import react from '@vitejs/plugin-react'
import eslint from 'vite-plugin-eslint'
import IstanbulPlugin from 'vite-plugin-istanbul'
import dns from 'dns'
import path from 'path'
import pkg from './package.json' with { type: 'json' }

// Workaround https://github.com/cypress-io/cypress/issues/25397
dns.setDefaultResultOrder('ipv4first')

/**
 * Tests that must be isolated due to `vi.stubGlobal` or `vi.mock` etc.
 * See https://vitest.dev/guide/recipes/disable-isolation#when-isolation-matters
 */
const isolatedTests = {
  name: 'isolated',
  include: [
    './tests/unit/services/user.service.spec.*',
    './tests/unit/services/workflow.service.spec.js',
    './tests/unit/utils/urls.spec.*',
    './tests/unit/components/cylc/connectionStatus.vue.spec.*',
  ],
  isolate: true,
}

export default defineConfig(({ command, mode }) => {
  const plugins = [
    vue(),
    vuetify(),
    eslint({
      failOnError: mode === 'production',
    }),
    // GraphiQL is a React app:
    react(),
  ]

  if (mode !== 'production' && process.env.COVERAGE) {
    plugins.push(
      IstanbulPlugin({
        forceBuildInstrument: true,
      })
    )
  }

  /** Proxy target for the JSON server that provides mock data to stand in for the UIServer in dev mode */
  const devProxyTarget = 'http://localhost:3000/'

  return {
    // When building for production, use a relative base path.
    // Whereas the dev server should emulate the UIServer by using the '/cylc/' base path.
    base: command === 'build' ? '' : '/cylc/',
    resolve: {
      alias: {
        '@': path.resolve('./src'),
        $tests: path.resolve('./tests'),
        lodash: 'lodash-es',
        // GraphiQL is a React app (use Preact as it's smaller):
        react: 'preact/compat',
        'react-dom': 'preact/compat',
      },
    },
    plugins,
    optimizeDeps: {
      entries: ['./src/**/*.{vue,js,jsx,ts,tsx}'],
      /* Vuetify components are dynamically imported by vite-plugin-vuetify,
      so Vite only knows which components are being used upon navigation, causing
      it to optimize them on the fly instead of pre-bundling. This can cause a
      page reload which breaks some Cypress tests, so we exclude Vuetify from
      optimization in that case. */
      exclude: ['vuetify'],
    },
    server: {
      proxy: {
        '^/cylc/(userprofile|version|graphql)': {
          target: devProxyTarget,
          changeOrigin: true,
        },
        '^/cylc/subscriptions': {
          target: devProxyTarget,
          changeOrigin: true,
          ws: true,
        },
      },
      watch: {
        ignored: [
          path.resolve('./coverage'),
          path.resolve('./**/.nfs*'),
        ],
      },
      warmup: {
        clientFiles: [
          './src/main.js',
          './src/App.vue',
          './src/views/Dashboard.vue',
          './src/views/Workspace.vue',
        ],
      },
    },
    build: {
      sourcemap: mode !== 'production',
      target: 'baseline-widely-available',
      rolldownOptions: {
        output: {
          // Disable code splitting if desired by the developer
          // (can speed up build when using a slow disk, e.g. network drive):
          codeSplitting: !process.env.DISABLE_CODE_SPLITTING,
        },
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern-compiler',
        },
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      // Allow vue devtools to work when running vite build:
      __VUE_PROD_DEVTOOLS__: mode !== 'production',
    },
    /**
     * Unit test specific config
     * @type {import('vitest/config').TestUserConfig}
     */
    test: {
      environment: 'happy-dom',
      pool: 'threads', // slightly faster than default forks
      globals: true, // auto-import `describe`, `it`, `beforeEach` etc.
      setupFiles: ['./tests/unit/setup.js'],
      restoreMocks: true,
      unstubGlobals: true,
      server: {
        deps: {
          // inline vuetify to prevent 'TypeError: Unknown file extension ".css"
          inline: ['vuetify'],
        },
      },
      projects: [
        {
          test: {
            name: 'default',
            include: ['./tests/unit/**/*.spec.{js,ts}'],
            // Disable isolation to speed up tests (be careful to avoid pollution of shared state):
            isolate: false,
            exclude: isolatedTests.include,
          },
        },
        { test: isolatedTests },
      ],
      coverage: {
        provider: 'istanbul',
        include: [
          'src/**/*.{js,mjs,jsx,ts,tsx,vue}',
        ],
        exclude: [
          'src/services/mock/**',
        ],
      },
    },
  }
})
