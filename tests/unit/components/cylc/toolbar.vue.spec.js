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

import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { expect } from 'vitest'
import { createVuetify } from 'vuetify'
import { createStore } from 'vuex'
import storeOptions from '@/store/options'
import Toolbar from '@/components/cylc/Toolbar.vue'
import WorkflowState, { WorkflowStateNames } from '@/model/WorkflowState.model'
import CommandMenuPlugin from '@/components/cylc/commandMenu/plugin'
import sinon from 'sinon'
import { WorkflowService } from '@/services/workflow.service'
import { __drawer as drawerState } from '@/utils/drawer.js'
import { vuetifyOptions } from '@/plugins/vuetify'
import { mdiMenuClose, mdiMenuOpen } from '@mdi/js'
import { mockRoute, mockRouter, mockUser } from '$tests/util'
import { difference, without } from 'lodash-es'
import { User } from '@/model/User.model'

const vuetify = createVuetify(vuetifyOptions)

describe('Toolbar component', () => {
  mockRouter()
  const user = new User({ permissions: ['play', 'pause', 'resume', 'stop'], username: 'cylc', owner: 'owner' })
  const workflowName = 'test'
  let store, workflowService
  const workflowNode = {
    id: `~${user.owner}/${workflowName}`,
    name: workflowName,
    status: WorkflowState.RUNNING.name,
  }

  const mountFunc = () => mount(Toolbar, {
    global: {
      plugins: [store, vuetify, CommandMenuPlugin],
      mocks: { $workflowService: workflowService },
      provide: { workflowService },
    },
  })

  beforeEach(() => {
    mockRoute({ params: { workflowName } })
    mockUser(user)
    store = createStore(storeOptions)
    drawerState.value = false
    workflowService = sinon.createStubInstance(WorkflowService)
    store.commit('workflows/UPDATE', workflowNode)
  })

  it('shows backburger icon when drawer is open and list icon when closed', async () => {
    const wrapper = mountFunc()
    // Drawer closed: '≡>' icon
    drawerState.value = false
    await nextTick()
    const btn = wrapper.find('#toggle-drawer')
    expect(btn.find('svg path').attributes('d')).to.equal(mdiMenuClose)
    // Drawer open: '≡<' icon
    drawerState.value = true
    await nextTick()
    expect(btn.find('svg path').attributes('d')).to.equal(mdiMenuOpen)
  })

  it('toggles drawer on button click', async () => {
    const wrapper = mountFunc()
    expect(drawerState.value).to.equal(false)
    await wrapper.find('#toggle-drawer').trigger('click')
    expect(drawerState.value).to.equal(true)
    await wrapper.find('#toggle-drawer').trigger('click')
    expect(drawerState.value).to.equal(false)
  })

  it.each([
    {
      route: {
        params: { workflowName: 'A' },
        meta: { title: 'B' },
      },
      expected: 'A',
    },
    {
      route: {
        meta: { title: 'B' },
      },
      expected: 'B',
    },
  ])('displays title $expected from the route', async ({ route, expected }) => {
    mockRoute(route)
    const wrapper = mountFunc()
    await nextTick()
    expect(wrapper.find('.c-toolbar-title').text()).toEqual(expected)
  })

  describe('Workflow controls', () => {
    /** @param {import('@vue/test-utils').DOMWrapper} element */
    function isEnabled (element) {
      // NB if disabled attr is present, its value is an empty string:
      return element.exists() && [undefined, false].includes(element.attributes('disabled'))
    }

    describe('Enabled based on workflow state', () => {
      it.each([
        { status: WorkflowState.RUNNING.name, play: false, pauseResume: true, stop: true, stopDropdown: true },
        { status: WorkflowState.PAUSED.name, play: false, pauseResume: true, stop: true, stopDropdown: true },
        { status: WorkflowState.STOPPING.name, play: false, pauseResume: false, stop: false, stopDropdown: true },
        { status: WorkflowState.STOPPED.name, play: true, pauseResume: false, stop: false, stopDropdown: false },
      ])('%o', async ({ status, play, pauseResume, stop, stopDropdown }) => {
        const wrapper = mountFunc()
        store.commit('workflows/UPDATE', { ...workflowNode, status })
        await nextTick()
        expect(isEnabled(wrapper.find('#workflow-play-button'))).toBe(play)
        expect(isEnabled(wrapper.find('#workflow-play-pause-button'))).toBe(pauseResume)
        expect(isEnabled(wrapper.find('#workflow-stop-button'))).toBe(stop)
        expect(isEnabled(wrapper.find('#workflow-stop-dropdown-button'))).toBe(stopDropdown)
      })
    })

    describe('Permissions', () => {
      describe.each(WorkflowStateNames)('State: %s', (status) => {
        it.each([
          { commands: ['play'], selector: '#workflow-play-button' },
          { commands: ['pause', 'resume'], selector: '#workflow-play-pause-button' },
          { commands: ['stop'], selector: '#workflow-stop-button' },
          { commands: ['stop'], selector: '#workflow-stop-dropdown-button' },
        ])('disables $selector', async ({ commands, selector }) => {
          mockUser({ ...user, permissions: difference(user.permissions, commands) })
          const wrapper = mountFunc()
          store.commit('workflows/UPDATE', { ...workflowNode, status })
          await nextTick()
          expect(isEnabled(wrapper.find(selector))).toBe(false)
        })
      })
    })
  })
})
