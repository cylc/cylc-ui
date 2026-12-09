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

import { createStore } from 'vuex'
import { createVuetify } from 'vuetify'
import { merge } from 'lodash'
import storeOptions from '@/store/options'
import { vuetifyOptions } from '@/plugins/vuetify'
import BoxPlot from '@/components/cylc/analysis/BoxPlot.vue'

const task1 = {
  name: 'a_test_task',
  platform: 'localhost',
  count: 5,
  totalTimeQuartiles: [68, 78, 97, 101, 110],
  meanTotalTime: 90,
  stdDevTotalTime: 15,
  runTimeQuartiles: [66, 77, 95, 99, 108],
  meanRunTime: 89,
  stdDevRunTime: 15,
  queueTimeQuartiles: [1, 2, 2, 2, 2],
  meanQueueTime: 1,
  stdDevQueueTime: 0,
}

const task2 = {
  name: 'another_test_task',
  platform: 'xcf',
  count: 1,
  totalTimeQuartiles: [60, 80, 105, 135, 145],
  meanTotalTime: 135,
  stdDevTotalTime: 0.5,
  runTimeQuartiles: [60, 80, 105, 135, 145],
  meanRunTime: 105,
  stdDevRunTime: 0.5,
  queueTimeQuartiles: [60, 80, 105, 135, 145],
  meanQueueTime: 30,
  stdDevQueueTime: 0.5,
}

const mountOpts = {
  global: {
    plugins: [
      createStore(storeOptions),
      createVuetify(vuetifyOptions),
    ],
  },
  props: {
    timingOption: 'total',
    animate: false,
  },
}

describe('BoxPlot', () => {
  it('renders', () => {
    // see: https://on.cypress.io/mounting-vue
    cy.mount(BoxPlot, merge({}, mountOpts, {
      props: {
        tasks: [task1, task2],
      },
    }))
    // Make sure the chart is shown
    cy.get('canvas')
      .should('be.visible')
  })

  it('paginates', () => {
    // see: https://on.cypress.io/mounting-vue
    const tasks = Array.from(Array(7).keys(), (i) => ({
      ...task1,
      name: `task_${i}`,
    }))
    cy.mount(BoxPlot, merge({}, mountOpts, {
      props: {
        tasks,
        itemsPerPage: 4,
      },
    }))
    cy.get('[data-testid=v-pagination-item]')
      .should('have.length', 2)
    cy.get('[data-testid=v-pagination-next]')
      .click()
    // After pagination, there should be 3 tasks displayed
    // The component calculates height based on number of tasks, so we can check that
    cy.get('[style*="height: 250px"]') // 100 + 3 * 50
  })
  it('shows tooltip', () => {
    // see: https://on.cypress.io/mounting-vue
    cy.mount(BoxPlot, merge({}, mountOpts, {
      props: {
        tasks: [task1, task2],
      },
    })).as('component')
    cy.get('canvas')
      .should('be.visible')
    // ECharts draws onto a canvas, so trigger the tooltip programmatically
    cy.get('@component').its('wrapper.vm.chart')
      .should('exist')
      .invoke('dispatchAction', { type: 'showTip', seriesIndex: 0, dataIndex: 0 })
    cy.get('.c-box-plot-tooltip')
      .should('be.visible')
      .should('contain', 'Minimum: 00:01:08')
      .should('contain', 'Median: 00:01:37')
      .should('contain', 'Maximum: 00:01:50')
      .should('not.contain', 'Memory Allocated')
  })

  it('shows memory allocated for max RSS', () => {
    const memAlloc = 1073741824 // 1 GiB
    cy.mount(BoxPlot, merge({}, mountOpts, {
      props: {
        tasks: [
          { ...task1, maxRssQuartiles: [1e8, 2e8, 3e8, 4e8, 5e8], memAlloc },
          { ...task2, maxRssQuartiles: [1e8, 2e8, 3e8, 4e8, 5e8], memAlloc: 0 },
        ],
        timingOption: 'maxRss',
      },
    })).as('component')
    cy.get('canvas')
      .should('be.visible')
    // Only tasks with a memory allocation get a marker
    cy.get('@component').its('wrapper.vm.memAllocData')
      .should('deep.equal', [[memAlloc, task1.name]])
    cy.get('@component').its('wrapper.vm.chart')
      .should('exist')
      .invoke('dispatchAction', { type: 'showTip', seriesIndex: 0, dataIndex: 0 })
    cy.get('.c-box-plot-tooltip')
      .should('be.visible')
      .should('contain', 'Median: 286 MiB')
      .should('contain', 'Memory Allocated: 1.00 GiB')
  })

  it('keeps sorting by the same statistic when the metric changes', () => {
    cy.mount(BoxPlot, merge({}, mountOpts, {
      props: {
        tasks: [task1, task2],
        initialOptions: { sortBy: 'medianTotalTime' },
      },
    })).as('component')
    cy.get('@component').its('wrapper.vm.sortBy')
      .should('equal', 'medianTotalTime')
    cy.get('@component').then(({ wrapper }) => {
      wrapper.setProps({ timingOption: 'cpuTime' })
    })
    cy.get('@component').its('wrapper.vm.sortBy')
      .should('equal', 'medianCpuTime')
    cy.get('@component').then(({ wrapper }) => {
      wrapper.setProps({ timingOption: 'maxRss' })
    })
    cy.get('@component').its('wrapper.vm.sortBy')
      .should('equal', 'medianMaxRss')
  })

  it('corrects a sort field for a different metric on mount', () => {
    cy.mount(BoxPlot, merge({}, mountOpts, {
      props: {
        tasks: [task1, task2],
        timingOption: 'run',
        initialOptions: { sortBy: 'stdDevTotalTime' },
      },
    })).as('component')
    cy.get('@component').its('wrapper.vm.sortBy')
      .should('equal', 'stdDevRunTime')
  })
})
