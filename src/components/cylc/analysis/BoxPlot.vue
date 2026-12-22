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
  <Teleport
    v-if="sortInputTeleportTarget"
    :to="sortInputTeleportTarget"
  >
    <div class="d-flex flex-grow-1 col-gap-1">
      <v-select
        data-cy="box-plot-sort-select"
        :items="sortChoices"
        v-model="sortBy"
        label="Sort by"
        style="max-width: 250px;"
      />
      <v-btn
        @click="sortDesc = !sortDesc"
        icon
        variant="text"
        size="small"
        data-cy="box-plot-sort"
      >
        <v-icon :icon="sortDesc ? $options.icons.sortDesc : $options.icons.sortAsc" />
        <v-tooltip>Sort ascending/descending</v-tooltip>
      </v-btn>
    </div>
  </Teleport>
  <div
    ref="chart"
    data-cy="box-plot-chart"
    :style="{
      height: `${100 + series[0].data.length * 50}px`,
      width: '100%',
    }"
    class="flex-grow-1"
  />
  <v-pagination
    v-model="page"
    :length="numPages"
    :total-visible="7"
    density="comfortable"
  />
</template>
<script>
import { markRaw } from 'vue'
import * as echarts from 'echarts/core'
import { BoxplotChart, ScatterChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  ToolboxComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import {
  mdiSortReverseVariant,
  mdiSortVariant,
} from '@mdi/js'
import { upperFirst } from 'lodash'
import {
  formatRSS,
  formatUnits,
  getStatisticField,
  getTimingOption,
  formatChartLabels,
  compare,
  QUARTILE_INDEX,
} from '@/utils/tasks'
import { useReducedAnimation } from '@/composables/localStorage'
import {
  initialOptions,
  updateInitialOptionsEvent,
  useInitialOptions,
} from '@/utils/initialOptions'
echarts.use([
  BoxplotChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  ToolboxComponent,
  CanvasRenderer,
])
export default {
  name: 'BoxPlot',
  components: {},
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
    itemsPerPage: {
      type: Number,
      default: 20,
    },
    animate: {
      type: Boolean,
      default: true,
    },
    /** ID of element to teleport the sorting input (or don't render if null) */
    sortInputTeleportTarget: {
      type: HTMLElement,
      default: null,
    },
  },
  setup (props, { emit }) {
    /**
     * The 'sort by' state.
     * @type {import('vue').Ref<string>}
     */
    const sortBy = useInitialOptions('sortBy', { props, emit }, 'name')
    /**
     * The page number state.
     * @type {import('vue').Ref<number>}
     */
    const page = useInitialOptions('page', { props, emit }, 1)
    /**
     * The sort descending/ascending state.
     * @type {import('vue').Ref<boolean>}
     */
    const sortDesc = useInitialOptions('sortDesc', { props, emit }, false)
    const reducedAnimation = useReducedAnimation()
    return {
      sortBy,
      page,
      sortDesc,
      reducedAnimation,
    }
  },
  data () {
    return {
      chart: null,
    }
  },
  mounted () {
    this.$nextTick(() => {
      this.initChart()
    })
    this.resizeObserver = new ResizeObserver(() => {
      this.chart?.resize()
      this.updateChart()
    })
    this.resizeObserver.observe(this.$refs.chart)
    window.addEventListener('resize', this.handleResize)
  },
  beforeUnmount () {
    this.resizeObserver?.disconnect()
    window.removeEventListener('resize', this.handleResize)
    this.chart?.dispose()
  },
  watch: {
    series: {
      handler: 'updateChart',
      deep: true,
    },
    chartOptions: 'updateChart',
    numPages () {
      // Clamp page number
      this.page = Math.min(this.numPages, this.page)
    },
    timingOption: {
      handler () {
        // Keep the same statistic for the new metric,
        // e.g. 'medianRunTime' -> 'medianCpuTime'
        if (this.sortChoices.some(({ value }) => value === this.sortBy)) {
          return
        }
        const statistic = this.sortBy?.match(/^(mean|median|min|max|stdDev)[A-Z]/)?.[1]
        this.sortBy = statistic
          ? statistic + upperFirst(getTimingOption(this.timingOption))
          : 'name'
      },
      immediate: true,
    },
  },
  computed: {
    /**
     * The tasks on the current page, in sorted order.
     *
     * Shared by the box plot series and the memory allocated markers so
     * that the markers are always drawn against the right tasks.
     * @type {Object[]}
     */
    currentTasks () {
      const sortedTasks = this.tasks.toSorted(
        (a, b) => compare(a, b, this.sortBy, this.sortDesc)
      )
      const startIndex = Math.max(0, this.itemsPerPage * (this.page - 1))
      return sortedTasks.slice(startIndex, startIndex + this.itemsPerPage)
    },
    /**
     * Memory allocated markers (only shown for max RSS).
     * @type {Array<[number, string]>}
     */
    memAllocData () {
      if (this.timingOption !== 'maxRss') {
        return []
      }
      return this.currentTasks
        .filter((task) => task.memAlloc > 0)
        .map((task) => [task.memAlloc, task.name])
    },
    chartOptions () {
      return {
        animation: !this.reducedAnimation && this.animate,
        tooltip: {
          trigger: 'item',
          className: 'c-box-plot-tooltip',
          formatter: (params) => this.tooltipFormatter(params),
        },
        grid: {
          left: '0%',
          right: '5%',
          top: '3%',
          bottom: '12%',
          containLabel: true,
        },
        toolbox: {
          feature: {
            saveAsImage: { title: 'Download' },
          },
        },
        xAxis: {
          type: 'value',
          name: formatChartLabels(this.timingOption),
          nameLocation: 'middle',
          nameGap: 30,
          scale: true,
          // Start from zero when showing memory allocated, for context
          min: this.memAllocData.length ? 0 : undefined,
          axisLabel: {
            formatter: (value) => formatUnits(value, this.timingOption, { allowZeros: true }),
          },
        },
        yAxis: {
          type: 'category',
          data: this.series[0].data.map(d => d.x),
          axisLabel: {
            interval: 0,
            overflow: 'truncate',
            width: 150,
          },
        },
        series: [
          {
            name: 'boxPlot',
            type: 'boxplot',
            data: this.series[0].data.map(d => d.y),
            itemStyle: {
              color: '#6AA4F1',
              borderColor: '#6DD5C2',
            },
          },
          {
            // Vertical red line marking the memory allocated
            name: 'memAlloc',
            type: 'scatter',
            data: this.memAllocData,
            symbol: 'rect',
            symbolSize: [3, 30],
            itemStyle: {
              color: '#E53935',
            },
            z: 10,
          },
        ],
      }
    },
    series () {
      const quartilesKey = getStatisticField('quartiles', this.timingOption)
      const data = this.currentTasks.map((task) => {
        const quartiles = task[quartilesKey] ?? []
        return {
          x: task.name,
          y: [
            quartiles[QUARTILE_INDEX.min],
            quartiles[QUARTILE_INDEX.q1],
            quartiles[QUARTILE_INDEX.median],
            quartiles[QUARTILE_INDEX.q3],
            quartiles[QUARTILE_INDEX.max],
          ],
        }
      })
      return [{ data }]
    },
    numPages () {
      return Math.ceil(this.tasks.length / this.itemsPerPage) || 1
    },
    sortChoices () {
      // The metric is already shown in the timing option dropdown, so
      // don't repeat it here (avoids e.g. "Min Max RSS")
      const metric = upperFirst(getTimingOption(this.timingOption))
      return [
        { title: 'Task name', value: 'name' },
        { title: 'Platform', value: 'platform' },
        { title: 'Count', value: 'count' },
        { title: 'Mean', value: `mean${metric}` },
        { title: 'Median', value: `median${metric}` },
        { title: 'Min', value: `min${metric}` },
        { title: 'Max', value: `max${metric}` },
        { title: 'Std Dev', value: `stdDev${metric}` },
      ]
    },
  },
  methods: {
    initChart () {
      this.chart = markRaw(echarts.init(this.$refs.chart))
      this.updateChart()
    },
    updateChart () {
      if (!this.chart) return
      this.chart.setOption(this.chartOptions, true)
    },
    handleResize () {
      this.chart?.resize()
    },
    /**
     * Format the tooltip for a box plot item or memory allocated marker.
     *
     * @param {Object} params - ECharts tooltip formatter params.
     * @returns {string} HTML
     */
    tooltipFormatter (params) {
      if (params.seriesName === 'memAlloc') {
        return `<div class="pa-2">Memory Allocated: ${formatRSS(params.value[0])}</div>`
      }
      // ECharts prepends the category index to the box plot values
      const [min, q1, med, q3, max] = params.value.slice(1)
        .map((value) => formatUnits(value, this.timingOption, { allowZeros: true }))
      const memAlloc = this.timingOption === 'maxRss'
        ? formatRSS(this.currentTasks[params.dataIndex]?.memAlloc || null)
        : null
      return `
        <div class="pa-2">
          <div>Minimum: ${min}</div>
          <div>Q1: ${q1}</div>
          <div>Median: ${med}</div>
          <div>Q3: ${q3}</div>
          <div>Maximum: ${max}</div>
          ${memAlloc ? `<div>Memory Allocated: ${memAlloc}</div>` : ''}
        </div>
      `
    },
  },
  icons: {
    sortAsc: mdiSortVariant,
    sortDesc: mdiSortReverseVariant,
  },
}
</script>
<style>
.echarts-text {
  font-size: 0.9rem;
}
</style>
