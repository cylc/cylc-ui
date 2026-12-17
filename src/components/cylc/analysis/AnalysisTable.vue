<!--
Copyright (C) Earth Sciences New Zealand & British Crown (Met Office) & Contributors.

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
-->

<template>
  <v-row
    no-gutters
    class="c-table flex-grow-1 position-relative"
  >
    <v-col
      cols="12"
      class="mh-100 position-relative"
    >
      <v-container
        fluid
        class="pa-0"
      >
        <v-data-table
          :headers="shownHeaders"
          :items="tasks"
          v-model:sort-by="sortBy"
          density="compact"
          v-model:page="page"
          v-model:items-per-page="itemsPerPage"
        >
          <!-- Use custom format for values in columns that have a specified formatter: -->
          <!-- Used to make durations human readable -->
          <!-- Durations of 0 will be undefined unless allowZeros is true -->
          <template
            v-for="header in shownHeaders"
            v-slot:[`item.${header.key}`]="{ item }"
          >
            {{ formatCell(item, header) }}
          </template>
          <template v-slot:bottom>
            <v-data-table-footer :itemsPerPageOptions="$options.itemsPerPageOptions" />
          </template>
        </v-data-table>
      </v-container>
    </v-col>
  </v-row>
</template>

<script>
import {
  formatUnits,
  getStatisticField,
  formatChartLabels,
  QUARTILE_INDEX,
} from '@/utils/tasks'
import {
  initialOptions,
  updateInitialOptionsEvent,
  useInitialOptions,
} from '@/utils/initialOptions'

export default {
  name: 'AnalysisTableComponent',

  emits: [updateInitialOptionsEvent],

  props: {
    tasks: {
      type: Array,
      required: true,
    },
    timingOption: {
      type: String,
      required: true,
    },
    initialOptions,
  },

  setup (props, { emit }) {
    /**
     * The number of tasks displayed per page.
     * @type {import('vue').Ref<number>}
     */
    const itemsPerPage = useInitialOptions('tasksFilter', { props, emit }, 50)

    /**
     * The 'sort by' state.
     * @type {import('vue').Ref<array>}
     */
    const sortBy = useInitialOptions('sortBy', { props, emit }, [{ key: 'name', order: 'asc' }])

    /**
     * The page number state.
     * @type {import('vue').Ref<number>}
     */
    const page = useInitialOptions('page', { props, emit }, 1)

    return {
      itemsPerPage,
      sortBy,
      page,
    }
  },

  data () {
    return {
      headers: [
        {
          title: 'Task',
          key: 'name',
        },
        {
          title: 'Platform',
          key: 'platform',
        },
        {
          title: 'Count',
          key: 'count',
        },
      ],
    }
  },

  computed: {
    shownHeaders () {
      const timingOption = this.timingOption
      const label = formatChartLabels(timingOption)
      const quartiles = getStatisticField('quartiles', timingOption)
      const common = {
        formatter: formatUnits,
        allowZeros: true,
      }
      const timingHeaders = []
      // Check if there are any stats to show
      const stats = this.tasks.some((task) => task.count > 1)
      if (stats) {
        // The metric is already shown in the timing option dropdown, so
        // don't repeat it in the headers (avoids e.g. "Min Max RSS")
        timingHeaders.push(
          { title: 'Mean', key: getStatisticField('mean', timingOption), ...common },
          { title: 'Min', key: `${quartiles}.${QUARTILE_INDEX.min}`, ...common },
          { title: 'Q1', key: `${quartiles}.${QUARTILE_INDEX.q1}`, ...common },
          { title: 'Median', key: `${quartiles}.${QUARTILE_INDEX.median}`, ...common },
          { title: 'Q3', key: `${quartiles}.${QUARTILE_INDEX.q3}`, ...common },
          { title: 'Max', key: `${quartiles}.${QUARTILE_INDEX.max}`, ...common },
          { title: 'Std Dev', key: getStatisticField('stdDev', timingOption), ...common },
        )
      } else {
        timingHeaders.push(
          { title: label, key: getStatisticField('mean', timingOption), ...common },
        )
      }
      return this.headers.concat(timingHeaders)
    },
  },

  methods: {
    formatCell (item, header) {
      const arrayMatch = header.key.match(/^(.+)\.(\d+)$/)
      const key = arrayMatch?.[1] ?? header.key
      let value = item[key]
      if (arrayMatch) {
        const index = arrayMatch[2]
        value = value?.[index]
      }
      if (header.formatter) {
        return header.formatter(value, this.timingOption, { allowZeros: header.allowZeros })
      }
      return value
    },
  },

  itemsPerPageOptions: [
    { value: 10, title: '10' },
    { value: 20, title: '20' },
    { value: 50, title: '50' },
    { value: 100, title: '100' },
    { value: 200, title: '200' },
    { value: -1, title: 'All' },
  ],
}
</script>
