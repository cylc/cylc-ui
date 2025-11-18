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

import { createClient } from 'graphql-ws'
import {
  ApolloClient,
  ApolloLink,
  HttpLink,
  InMemoryCache,
} from '@apollo/client'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { getMainDefinition } from '@apollo/client/utilities'
import { SetContextLink } from '@apollo/client/link/context'
import { store } from '@/store/index'
import { createUrl, getXSRFHeaders } from '@/utils/urls'
import { uniqueId } from 'lodash-es'
import { disableFragmentWarnings } from 'graphql-tag'

// graphql-tag warns about fragments with the same name, as if they end up in the same GraphQL document, it will cause an error.
// However, we have logic to merge subscription documents that means we shouldn't have two fragments with the same name in the same document.
// See https://github.com/cylc/cylc-ui/issues/1757
disableFragmentWarnings()

/**
 * Create the HTTP and WebSocket URLs for an ApolloClient.
 *
 * @return {{wsUrl: string, httpUrl: string}}
 * @private
 */
export function createGraphQLUrls () {
  const httpUrl = createUrl('graphql')
  const wsUrl = createUrl('subscriptions', { websockets: true })
  return {
    httpUrl,
    wsUrl,
  }
}

export const maxSocketRetryAttempts = 6

/**
 * Create a subscription client.
 *
 * @private
 * @param {string} url - WebSocket subscription URL
 * @return {import('graphql-ws').Client} a subscription client
 */
export function createSubscriptionClient (url) {
  let retryAttempts = 0
  return createClient({
    url,
    lazy: false,
    retryAttempts: maxSocketRetryAttempts,
    shouldRetry: (errOrCloseEvent) => true,
    on: {
      connecting (isRetry) {
        if (isRetry) retryAttempts++
        else store.commit('SET_OFFLINE', -1)
      },
      connected (socket, payload, wasRetry) {
        store.commit('SET_OFFLINE', false)
        retryAttempts = 0
      },
      closed (event) {
        if (retryAttempts >= maxSocketRetryAttempts) {
          store.commit('SET_OFFLINE', true)
        } else if (!store.state.offline) {
          store.commit('SET_OFFLINE', -1)
        }
      },
      error (error) {
        console.error(error)
        if (!store.state.offline) {
          store.commit('SET_OFFLINE', true)
        }
      },
    },
    generateID: (payload) => uniqueId(payload.operationName),
  })
}

/**
 * Create an ApolloClient using the given URI's.
 *
 * If a `queryUri` is provided, it will be used for handling Query operations.
 *
 * If a `subscriptionUri` is provided, it will be used for handling Subscription operations.
 *
 * If no `subscriptionUri` is provided, any Subscription operation will fail, as we will be
 * using an empty link (a simple instance of `ApolloLink`).
 *
 * The link object is actually a split function (from the `apollo-link` module). This function
 * works similarly to a ternary operator. Based on the operation, it will return a Query or
 * a Subscription link.
 *
 * @public
 * @param {string} httpUrl
 * @param {?import('graphql-ws').Client} subscriptionClient
 * @returns {ApolloClient} an ApolloClient
 */
export function createApolloClient (httpUrl, subscriptionClient) {
  const httpLink = new HttpLink({
    uri: httpUrl,
  })

  const wsLink = subscriptionClient !== null
    ? new GraphQLWsLink(subscriptionClient)
    : new ApolloLink() // return an empty link, useful for testing, offline mode, etc

  const link = ApolloLink.split(
    ({ query }) => {
      const definition = getMainDefinition(query)
      return definition.kind === 'OperationDefinition' && definition.operation === 'subscription'
    },
    wsLink,
    httpLink
  )

  const wsAuthLink = new SetContextLink(({ headers }) => {
    // add an X-XSRFToken header for hubless token based auth
    return {
      headers: {
        ...headers,
        ...getXSRFHeaders(),
      },
    }
  })

  return new ApolloClient({
    link: wsAuthLink.concat(link),
    cache: new InMemoryCache(),
    defaultOptions: {
      query: {
        fetchPolicy: 'no-cache',
        errorPolicy: 'all',
      },
      watchQuery: {
        fetchPolicy: 'no-cache',
        errorPolicy: 'all',
      },
    },
    devtools: {
      enabled: import.meta.env.MODE !== 'production',
    },
  })
}
