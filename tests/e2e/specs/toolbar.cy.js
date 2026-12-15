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

import { mutationStatus } from '@/utils/aotf'
import { Deferred } from '$tests/util'

describe('App toolbar', () => {
  it('displays workflow controls for existing workflows and hidden otherwise', () => {
    // Start at the dashboard
    cy.visit('/#/')
    cy.get('#core-app-bar').should('exist')
    // The toolbar workflow controls are not visible on the dashboard
    cy.get('.c-workflow-controls').should('not.exist')
    // User avatar visible
    cy.get('#core-app-bar [data-cy=user-avatar-btn]').as('avatar')
      .should('be.visible')

    // Navigate to an existing workflow
    cy.visit('/#/workspace/one')
    cy.get('#core-app-bar').should('be.visible')
    cy.get('.c-workflow-controls').should('be.visible')
    cy.get('@avatar').should('be.visible')

    // Navigate to a non-existent workflow
    cy.visit('/#/workspace/non-exist')
    cy.get('#core-app-bar').should('be.visible')
    cy.get('.c-workflow-controls').should('not.exist')
    cy.get('@avatar').should('be.visible')
  })

  it('Does NOT display nav button when using a standalone view', () => {
    cy.visit('/#/gantt/one')
    // forces cypress to wait for the toolbar to load
    cy.get('#core-app-bar [data-cy=user-avatar-btn]').should('be.visible')
    cy.get('#core-app-bar #toggle-drawer').should('not.exist')
  })
})

describe('Authenticated user', () => {
  beforeEach(() => {
    cy.intercept('/cylc/userprofile', {
      body: {
        username: 'user',
        name: 'user',
        initials: 'U',
        owner: 'user',
        permissions: [
          'read',
          'write',
        ],
        mode: 'single user',
      },
    }).as('test-data-server-owner-input')
    cy.visit('/#/workspace/one')
  })

  it('Contains an avatar displaying user initials', () => {
    cy.wait('@test-data-server-owner-input')
      .get('#core-app-bar')
      .get('.v-avatar')
      .should('have.text', 'U')
  })
})

describe('Stop button/dropdown', () => {
  function captureStopMutation (defer = true) {
    const mutations = []
    const deferred = defer ? new Deferred() : undefined
    cy.window().its('app.$workflowService').then((service) => {
      // mock the workflow service's mutate method to catch high-level calls
      service.mutate = async (name, id, args) => {
        switch (name) {
          case 'stop':
            mutations.push(args.mode)
            if (deferred) await deferred.promise
            return [mutationStatus.SUCCEEDED, '']
          default:
            throw new Error('This mutation is not mocked by the tests')
        }
      }
    })
    return { mutations, deferred }
  }

  beforeEach(() => {
    cy.visit('/#/workspace/one')
  })

  it('shows loading spinner and disables as appropriate', () => {
    const { mutations, deferred } = captureStopMutation()
    cy.get('#workflow-stop-button:not([aria-busy])')
      .click()
      .should('have.attr', 'aria-busy') // loading spinner
      .then(() => {
        expect(mutations).to.have.length(1)
      })
    // Can still open dropdown while awaiting stop result
    cy.get('#workflow-stop-dropdown-button:not([aria-busy])')
      .click()
      .get('[data-cy=stop-mode-menu]')
      .find('[data-cy=default-stop-mode-chip]')
      .click()
      .get('[data-cy=stop-mode-menu]')
      .should('not.exist')
      .then(() => {
        expect(mutations).to.have.length(2)
      })
      .get('#workflow-stop-button[aria-busy]')
      .then(() => {
        deferred.resolve()
        deferred.reset()
      })
      .get('#workflow-stop-button:not([aria-busy])')
    // Clicking a mode from the dropdown also causes main stop button to have loading spinner
    cy.get('#workflow-stop-dropdown-button')
      .click()
      .get('[data-cy=stop-mode-menu] [role=listitem]:first')
      .click()
      .get('#workflow-stop-button[aria-busy]')
  })

  it('has multiple stop modes in dropdown and links to dialog', () => {
    const { mutations } = captureStopMutation(false)
    cy.get('#workflow-stop-dropdown-button')
      .click()
      .get('[data-cy=stop-mode-menu]')
      .contains('Now')
      .click()
      .then(() => {
        expect(mutations).to.deep.equal(['Now'])
      })
    cy.get('#workflow-stop-dropdown-button')
      .click()
      .get('[data-cy=stop-mode-menu]')
      .find('[data-cy=open-stop-dialog-btn]')
      .click()
      .get('[role=dialog] .c-mutation')
  })
})

describe('N-window selector', () => {
  /** Capture mutations. */
  function captureGraphWinMutation () {
    const mutations = []
    const deferred = new Deferred()
    cy.window().its('app.$workflowService').then((service) => {
      // mock the workflow service's mutate method to catch high-level calls
      service.mutate = async (name, id, args) => {
        switch (name) {
          case 'setGraphWindowExtent':
            mutations.push(args.nEdgeDistance)
            await deferred.promise
            return [mutationStatus.SUCCEEDED, '']
          default:
            throw new Error('This mutation is not mocked by the tests')
        }
      }
    })
    return { mutations, deferred }
  }

  it('Is enabled for workflows that are not stopped', () => {
    // Disabled for stopped workflow:
    cy.visit('/#/workspace/multi/level/run1')
      .get('#core-app-bar')
      .find('[data-cy=n-win-selector]')
      .should('have.attr', 'disabled')
    // Enabled for running workflow:
    cy.visit('/#/workspace/one')
      .get('[data-cy=n-win-selector]')
      .click()
      .get('[data-cy=n-win-popup]')
      .find('input')
      .invoke('val')
      .should('eq', '1')
  })

  it('Sets the n-window', () => {
    cy.visit('/#/workspace/one')
    const { mutations, deferred } = captureGraphWinMutation()
    cy.get('[data-cy=n-win-selector]')
      .click()
      .get('[data-cy=n-win-popup]')
      .find('.v-field[role=combobox]')
      .click()
      .invoke('attr', 'aria-controls').then((dropdownID) => {
        cy.get(`#${dropdownID}`)
          .contains('3')
          .click()
          .then(() => {
            expect(mutations).to.deep.equal([3])
            // Should show loading spinner while waiting for response
            cy.get('[data-cy=n-win-popup] .v-progress-circular').as('loadingSpinner')
              .should('be.visible').then(() => {
                // Allow the "response" to complete
                deferred.resolve()
                cy.get('@loadingSpinner')
                  .should('not.exist')
                // Note we cannot mock websockets in Cypress so we cannot test the actual update of the n-window in the GraphQL subscription
              })
          })
      })
  })
})
