/*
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

import { config } from '@vue/test-utils'
import { omit, pick } from 'lodash-es'
import { routeLocationKey, routerKey } from 'vue-router'

/**
 * Create a promise that can be manually resolved.
 *
 * Usage:
 *   const deferred = new Deferred()
 *   deferred.promise.then(doSomething)
 *   deferred.resolve()
 *   deferred.reset()
 *   deferred.promise.then(doSomethingElse)
 */
export class Deferred {
  constructor () {
    this.reset()
  }

  reset () {
    this.promise = new Promise(resolve => {
      this.resolve = resolve
    })
  }
}

/**
 * Convert filteredOutNodesCache to a simpler object for easier comparison.
 *
 * Used by Tree view & GScan tests.
 *
 * @param {Map} filteredOutNodesCache
 * @returns {Object}
 */
export function getIDMap (filteredOutNodesCache) {
  return Object.fromEntries(
    Array.from(filteredOutNodesCache.entries(), ([node, val]) => [node.id, val])
  )
}

/**
 * Provide a mock route to use in tests.
 *
 * NOTE: this applies for the rest of the test suite/file, but can be overridden by subsequent calls.
 */
export function mockRoute (route = { params: { workflowName: 'test' } }) {
  config.global.provide[routeLocationKey] = route
}

/**
 * Provide a mock router object for components that use useRouter().
 *
 * NOTE: this applies for the rest of the test suite/file, but can be overridden by subsequent calls.
 */
export function mockRouter (router) {
  config.global.provide[routerKey] = router
}

/**
 * Provide a mock workflow service to use in tests, with default empty schema.
 */
export function mockWorkflowService (overrides = {}) {
  const mockSchema = {
    mutations: [],
    types: [],
    queries: [],
    ...pick(overrides, ['mutations', 'types', 'queries']),
  }
  config.global.provide.workflowService = {
    getGraphQLSchema: async () => mockSchema,
    loadedGraphQLSchema: mockSchema,
    ...omit(overrides, ['mutations', 'types', 'queries']),
  }
}

/**
 * Enable any browser permissions needed for Cypress E2E & Component testing.
 * Call this in the support file.
 */
export function enableBrowserPermissions () {
  if (Cypress.browser.family === 'chromium') {
    Cypress.automation('remote:debugger:protocol', {
      command: 'Browser.grantPermissions',
      params: {
        permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
        origin: window.location.origin,
      },
    })
  }
}
