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

import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'
import { VAutocomplete } from 'vuetify/components/VAutocomplete'
import { VCombobox } from 'vuetify/components/VCombobox'
import { VSelect } from 'vuetify/components/VSelect'
import { VTextarea } from 'vuetify/components/VTextarea'
import { VTextField } from 'vuetify/components/VTextField'
import { VCardActions } from 'vuetify/components/VCard'
import { VEmptyState } from 'vuetify/components/VEmptyState'
import colors from 'vuetify/util/colors'
import { mdiClose } from '@mdi/js'

export const inputComponents = [
  VAutocomplete,
  VCombobox,
  VSelect,
  VTextarea,
  VTextField,
].map(({ name }) => name)

const inputDefaults = Object.fromEntries(
  inputComponents.map((name) => [
    name,
    {
      density: 'compact',
      variant: 'outlined',
      clearIcon: mdiClose,
      hideDetails: 'auto',
    },
  ])
)

/**
 * @type {import('vuetify').VuetifyOptions}
 */
export const vuetifyOptions = {
  theme: {
    defaultTheme: 'light',
    themes: {
      light: {
        dark: false,
        colors: {
          primary: colors.lightBlue.accent4,
          'primary-darken-1': colors.lightBlue.darken4,
          secondary: colors.teal.accent4,
          'secondary-darken-1': colors.teal.darken3,
        },
      },
    },
  },
  display: {
    // Be able to fit 2 UI windows with the sidebar visible side by side on a portrait 1440p monitor:
    mobileBreakpoint: 715,
  },
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: {
      mdi,
    },
  },
  aliases: {
    VSelectActions: VCardActions,
    VFilterEmptyState: VEmptyState,
  },
  defaults: {
    VTooltip: {
      activator: 'parent',
      location: 'bottom',
      maxWidth: 600,
    },
    VList: {
      slim: true,
    },
    VSelectActions: {
      class: 'mt-n2',
    },
    VFilterEmptyState: {
      title: 'No results',
      text: 'Try adjusting your filters above',
      class: 'text-medium-emphasis',
    },
    ...inputDefaults,
  },
}

/**
 * Scale icon size to button size.
 * https://github.com/vuetifyjs/vuetify/issues/16288
 *
 * @param {string|number} btnSize - button size
 * @returns {string=} font size
 */
export function btnIconFontSize (btnSize) {
  const size = parseInt(btnSize)
  if (Number.isNaN(size)) {
    // do nothing for named sizes ('small', 'large', etc.)
    return undefined
  }
  // Round to even px then convert to rem
  return `${2 * Math.round(0.2 * size) / 16}rem`
}

export function btnSizeProps (size) {
  return {
    size,
    style: {
      fontSize: btnIconFontSize(size),
    },
  }
}
