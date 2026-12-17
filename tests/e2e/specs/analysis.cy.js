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

import { analysisTaskQuery } from '@/services/mock/json/index.cjs'

/** A delay for state to be saved before refreshing page, otherwise can flakily fail */
const stateSaveDelay = 150

const sortedTasks = analysisTaskQuery.data.tasks.map(({ name }) => name).sort()

Cypress.Commands.add('getDropdownMenu', { prevSubject: true }, (subject) => {
  const input = subject.is('input')
    ? cy.wrap(subject)
    : cy.wrap(subject).find('input[role=combobox]')
  return input.invoke('attr', 'aria-controls')
    .then((dropdownID) => cy.get(`#${dropdownID}`))
})

/**
 * Get the (first) BoxPlot component instance.
 *
 * ECharts draws onto a <canvas>, so we inspect the chart via its instance
 * rather than the DOM. (Relies on Vue dev mode, as used by the e2e server.)
 */
function getBoxPlot () {
  return cy.get('[data-cy=box-plot-chart]')
    .should('be.visible')
    .then(($el) => $el[0].__vueParentComponent.proxy)
}

/**
 * Show the box plot tooltip for the given data index.
 * @param {number} dataIndex
 */
function showBoxPlotTooltip (dataIndex) {
  getBoxPlot()
    .its('chart')
    .should('exist')
    .invoke('dispatchAction', { type: 'showTip', seriesIndex: 0, dataIndex })
}

describe('Analysis view', () => {
  const numTasks = sortedTasks.length

  beforeEach(() => {
    cy.visit('/#/analysis/one')
  })

  describe('Table view', () => {
    it('Should display the mocked workflow', () => {
      cy.get('.c-analysis table  > tbody > tr')
        .should('have.length', numTasks)
        .should('be.visible')
    })

    describe('Filters', () => {
      it('Should display total times and not filter by default', () => {
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
          .should('be.visible')
        cy.get('#c-analysis-filter-task-name')
          .should('be.empty')
        cy.get('[data-cy=analysis-filter-task-platforms] input[role=combobox]')
          .should('have.value', 'All')
        cy.get('[data-cy=analysis-filter-task-timings] input[role=combobox]')
          .should('have.value', 'Total times')
      })

      it('Should filter by task name', () => {
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
          .should('be.visible')
        cy.get('.c-analysis table td')
          .contains('eventually')
          .should('be.visible')
        cy.get('#c-analysis-filter-task-name')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('waiting')
          .click()
        cy.get('.c-analysis table td')
          .contains('waiting')
          .should('be.visible')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', 1)
          .should('be.visible')
      })

      it('Should filter by task platform', () => {
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
          .should('be.visible')
        cy.get('.c-analysis table td')
          .contains('platform_1')
          .should('be.visible')
        cy.get('[data-cy=analysis-filter-task-platforms]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('platform_2')
          .click()
        cy.get('.c-analysis table td')
          .contains('eventually')
          .should('be.visible')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', 1)
          .should('be.visible')
      })

      it('Should display the correct timings', () => {
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
        cy.get('.c-analysis table td')
          .contains('00:00:30')
        // Show run times
        cy.get('[data-cy=analysis-filter-task-timings]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('Run')
          .click()
        cy.get('.c-analysis table td')
          .contains('00:00:21')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
        // Show queue times
        cy.get('[data-cy=analysis-filter-task-timings]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('Queue')
          .click()
        cy.get('.c-analysis table td')
          .contains('00:00:12')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
      })

      it('Should filter by task name, platform and timings', () => {
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
          .should('be.visible')
        cy.get('.c-analysis table td')
          .contains('30')
          .should('be.visible')
        // Show only task on platform_1
        cy.get('[data-cy=analysis-filter-task-platforms]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('platform_1')
          .click()
        cy.get('.c-analysis table td')
          .contains('waiting')
          .should('be.visible')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', 2)
          .should('be.visible')
        // Show run times
        cy.get('[data-cy=analysis-filter-task-timings]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('Run')
          .click()
        cy.get('.c-analysis table td')
          .contains('00:00:21')
          .should('be.visible')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', 2)
          .should('be.visible')
        // Show task names containing 'wait'
        cy.get('#c-analysis-filter-task-name')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('waiting')
          .click()
        cy.get('.c-analysis table td')
          .contains('waiting')
          .should('be.visible')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', 1)
          .should('be.visible')
        // Show queue times
        cy.get('[data-cy=analysis-filter-task-timings]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('Queue')
          .click()
        cy.get('.c-analysis table td')
          .contains('00:00:12')
          .should('be.visible')
        cy.get('.c-analysis table > tbody > tr')
          .should('have.length', 1)
          .should('be.visible')
      })
      it('Should show Max RSS', () => {
        cy.get('[data-cy=analysis-filter-task-timings]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('Max RSS')
          .click()
        cy
          .get('td')
          .contains('MiB')
          .should('be.visible')
        cy
          .get('.c-analysis table > tbody > tr')
          .should('have.length', numTasks)
          .should('be.visible')
        cy
          .get('[data-cy=total-cpu-time]')
          .should('not.exist')
      })
      it('Should show CPU Time', () => {
        cy.get('[data-cy=analysis-filter-task-timings]')
          .click()
          .getDropdownMenu()
          .find('.v-list-item')
          .contains('CPU Time')
          .click()
        cy
          .get('td')
          .contains('00:00:10')
          .should('be.visible')
        cy
          .get('[data-cy=total-cpu-time]')
          .should('be.visible')
          .contains('Total CPU Time: 00:10:00')
      })
    })
  })
  describe('Box & whiskers view', () => {
    beforeEach(() => {
      cy.get('.c-analysis [data-cy=box-plot-toggle]')
        .click()
        .get('canvas')
        .should('be.visible')
    })

    it('switches view', () => {
      // Check for y-axis labels - should be one for each task
      cy.get('canvas')
        .should('be.visible')
      cy.get('.c-analysis .c-table')
        .should('not.exist')
      // Switch back to table
      cy.get('.c-analysis [data-cy=table-toggle]')
        .click()
        .get('.c-analysis .c-table')
        .should('be.visible')
        .get('canvas')
        .should('not.exist')
    })
    it('Should show Max RSS', () => {
      cy.get('[data-cy=analysis-filter-task-timings]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('Max RSS')
        .click()
      getBoxPlot().should((vm) => {
        const option = vm.chart.getOption()
        expect(option.yAxis[0].data).to.have.length(numTasks)
        expect(option.xAxis[0].name).to.equal('Max RSS')
        expect(option.xAxis[0].axisLabel.formatter(20e6)).to.contain('MiB')
      })
    })
    it('Should show CPU Time', () => {
      cy.get('[data-cy=analysis-filter-task-timings]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('CPU Time')
        .click()
      getBoxPlot().should((vm) => {
        const option = vm.chart.getOption()
        expect(option.yAxis[0].data).to.have.length(numTasks)
        expect(option.xAxis[0].name).to.equal('CPU Time')
        // CPU time is in milliseconds
        expect(option.xAxis[0].axisLabel.formatter(10000)).to.equal('00:00:10')
      })
    })

    it('refreshes without getting bogus error', () => {
      cy.get('[data-cy=analysis-refresh-btn]')
        .click()
        .get('[data-cy=alert-snack')
        .should('not.exist')
      cy.get('canvas')
        .should('be.visible')
      // Need wait to prevent flaky ApolloError in Firefox when moving on to next test
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(1e3)
    })

    it('sorts the chart entries', () => {
      getBoxPlot().should((vm) => {
        expect(vm.chart.getOption().yAxis[0].data).to.deep.equal(sortedTasks)
      })
      cy.get('[data-cy=box-plot-sort]')
        .click()
      getBoxPlot().should((vm) => {
        expect(vm.chart.getOption().yAxis[0].data).to.deep.equal(sortedTasks.toReversed())
      })
    })
  })

  describe('Time series visualisation', () => {
    beforeEach(() => {
      cy.get('.c-analysis [data-cy=time-series-toggle]')
        .click()
        .get('#mainTimeSeries canvas')
        .should('be.visible')
      // There should be three tasks in the drop down list when loaded
      // Plus 2 entries for Select and Deselect all
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .its('length')
        .should('eq', 3, { timeout: 10000 })
    })

    it('Should switch view', () => {
      // Check the chart is visible and the table is not
      cy.get('#mainTimeSeries canvas')
        .should('be.visible')
        .get('.c-analysis .c-table')
        .should('not.exist')
      // Switch back to table
      cy.get('.c-analysis [data-cy=table-toggle]')
        .click()
        .get('.c-analysis .c-table')
        .should('be.visible')
        .get('#mainTimeSeries canvas')
        .should('not.exist')
    })

    it('Should show empty-state prompt when no tasks are selected', () => {
      // With no tasks selected the empty-state overlay should be visible
      cy.get('[data-cy=time-series-empty-state]')
        .should('be.visible')
        .contains('No tasks selected')
      // Clicking the prompt button should focus the task select input
      cy.get('[data-cy=time-series-empty-state-btn]')
        .click()
        .get('[data-cy=time-series-task-select] input')
        .should('be.focused')
      // Selecting a task should hide the empty-state overlay
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('waiting')
        .click()
      cy.get('[data-cy=time-series-empty-state]')
        .should('not.exist')
    })

    it('Should select tasks from the autocomplete drop down list', () => {
      // Add waiting task
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('waiting')
        .click()
      // Add eventually_succeeded task
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('eventually')
        .click()
      // Remove selected tasks
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu().as('dropdown')
        .find('.v-list-item')
        .contains('waiting')
        .click()
        .get('@dropdown').find('.v-list-item')
        .contains('eventually')
        .click()
    })

    it('Should search for and add/remove tasks', () => {
      // Before searching, the options to add/remove all tasks should exist
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu().as('dropdown')
        .find('.v-list-item')
        .contains('succeeded')
        .get('@dropdown').find('.v-card-actions')
        .contains('Select all')
        .should('exist')
        .get('@dropdown').find('.v-card-actions')
        .contains('Deselect all')
        .should('exist')
      // Select all tasks that contain succeeded
      cy.get('[data-cy=time-series-task-select]')
        .type('succeeded')
        .get('.v-card-actions')
        .contains('Select all')
        .click()
      // Check the correct tasks have been added
      cy.get('[data-cy=time-series-task-select]')
        .find('.v-chip')
        .its('length')
        .should('eq', 2)
        .get('[data-cy=time-series-task-select]')
        .find('.v-chip')
        .contains(/^succeeded$/)
        .get('[data-cy=time-series-task-select]')
        .find('.v-chip')
        .contains('eventually_succeeded')
      // Remove all tasks that contain eventually
      cy.get('[data-cy=time-series-task-select]')
        .find('input[role=combobox]')
        .clear()
        .type('eventually')
        .get('.v-card-actions')
        .contains('Deselect all')
        .click()
      // Check only succeeded task is selected
      cy.get('[data-cy=time-series-task-select]')
        .find('.v-chip')
        .contains(/^succeeded$/)
        .get('[data-cy=time-series-task-select]')
        .find('.v-chip')
        .contains('eventually_succeeded')
        .should('not.exist')
    })

    it('Should show origin, when selected', () => {
      // Add waiting task
      cy.get('[data-cy=time-series-task-select]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('waiting')
        .click()
      // Click on Show origin checkbox
      cy.get('.v-selection-control > .v-label')
        .click()
    })
  })
})

describe('Filters and Options save state', () => {
  const numTasks = sortedTasks.length
  describe('Options save state', () => {
    beforeEach(() => {
      localStorage.defaultView = 'Analysis'
      cy.visit('/#/workspace/one')
    })

    it('remembers table and box & whiskers toggle option', () => {
      cy.get('.c-analysis [data-cy=box-plot-toggle]')
        .click()
        .get('canvas')
        .should('be.visible')
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(stateSaveDelay)
      cy.reload()
      cy.get('canvas')
        .should('be.visible')
    })

    it('remembers task name, platform and timings', () => {
      // Check default options
      cy.get('.c-analysis table > tbody > tr')
        .should('have.length', numTasks)
        .should('be.visible')

      // Set platform filter options
      cy.get('[data-cy=analysis-filter-task-platforms]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('platform_1')
        .click()

      // Set queue task name filter options
      cy.get('#c-analysis-filter-task-name')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('waiting')
        .click()

      // Set task times filter options
      cy.get('[data-cy=analysis-filter-task-timings]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('Queue')
        .click()

      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(stateSaveDelay)
      cy.reload()

      // Check number of tasks
      cy.get('.v-data-table__tr')
        .should('have.length', 1)
        .contains('waiting')
        .should('be.visible')
    })

    it('remembers table sorting & page options', () => {
      const sortedClass = 'v-data-table__th--sorted'
      cy.get('.c-table th')
        .contains('Platform')
        .closest('th').as('platformCol')
        .should('not.have.class', sortedClass)
        .click()
        .should('have.class', sortedClass)
      cy.get('.c-table .v-data-table-footer__items-per-page .v-select').as('itemsPerPage')
        .find('input[role=combobox]').as('itemsPerPageInput')
        .should('not.have.value', 'All')
        .get('@itemsPerPage')
        .click()
        .get('[role="listbox"] .v-list-item')
        .contains('All')
        .click()
        // Wait for menu to close
        .should('not.exist')
        .get('@itemsPerPageInput')
        .should('have.value', 'All')
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(stateSaveDelay)
      cy.reload()
      cy.get('@platformCol')
        .should('have.class', sortedClass)
      cy.get('@itemsPerPageInput')
        .should('have.value', 'All')
    })

    it('remembers box and whisker sorting options', () => {
      cy.get('.c-analysis [data-cy=box-plot-toggle]')
        .click()
      cy.get('[data-cy="box-plot-sort-select"]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('Count')
        .click()
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(stateSaveDelay)
      cy.reload()
      cy.get('[data-cy=box-plot-sort-select]')
        .contains('Count')
        .should('be.visible')
    })

    it('shows sorting controls in correct tab', () => {
      // add second analysis view
      cy.get('[data-cy=add-view-btn]').click()
      cy.get('#toolbar-add-Analysis-view').click()
        // wait for menu to close
        .should('not.be.exist')

      cy.get('.c-analysis [data-cy=box-plot-toggle]:last')
        .click()
        .get('[data-cy="box-plot-sort-select"]')
        .should('be.visible')
    })
    it('displays correct tooltip content for box plot', () => {
      cy.get('.c-analysis [data-cy=box-plot-toggle]').click()
      showBoxPlotTooltip(0)

      // Check tooltip content
      cy.get('.c-box-plot-tooltip')
        .should('be.visible')
        .should('contain', 'Maximum: 00:00:33')
        .should('contain', 'Median')
        .should('contain', 'Minimum')
        .should('not.contain', 'Memory Allocated')

      // Memory allocated is only shown for max RSS
      cy.get('[data-cy=analysis-filter-task-timings]')
        .click()
        .getDropdownMenu()
        .find('.v-list-item')
        .contains('Max RSS')
        .click()
      getBoxPlot().its('memAllocData').should('have.length', 3)
      showBoxPlotTooltip(0)
      cy.get('.c-box-plot-tooltip')
        .should('be.visible')
        .should('contain', 'Memory Allocated: 1.00 GiB')
    })
  })
})
