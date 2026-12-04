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
    cy.mount(BoxPlot, merge(mountOpts, {
      props: {
        tasks: [task1, task2],
      },
    }))
    // Make sure the chart is shown
    cy.get('.vue-apexcharts')
      .should('be.visible')
      .contains('a_test_task')
      .get('.vue-apexcharts')
      .contains('another_test_task')
  })

  it('paginates', () => {
    // see: https://on.cypress.io/mounting-vue
    cy.mount(BoxPlot, merge(mountOpts, {
      props: {
        tasks: Array.from(Array(7).keys(), (i) => ({
          ...task1,
          name: `task_${i}`,
        })),
        itemsPerPage: 4,
      },
    }))
    cy.get('.apexcharts-yaxis title')
      .should('have.length', 4)
      .get('[data-testid=v-pagination-item]')
      .should('have.length', 2)
      .get('[data-testid=v-pagination-next]')
      .click()
      .get('.apexcharts-yaxis title')
      .should('have.length', 3)
  })
  it('shows tooltip', () => {
    // see: https://on.cypress.io/mounting-vue
    cy.mount(BoxPlot, merge(mountOpts, {
      props: {
        tasks: [task1, task2],
      },
    }))
    cy.get('.apexcharts-series path')
      .first()
      .trigger('mouseover')
      .trigger('mousemove')
    cy.get('.apexcharts-tooltip')
      .should('have.class', 'apexcharts-active')
      .should('be.visible')
      .should('contain', 'Minimum: 00:01:08')
      .should('contain', 'Median: 00:01:37')
      .should('contain', 'Maximum: 00:01:50')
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
