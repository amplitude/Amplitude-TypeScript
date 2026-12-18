/* eslint-disable no-restricted-globals */
import {
  BrowserClient,
  BrowserConfig,
  createServerConfig,
  EnrichmentPlugin,
  NetworkRequestEvent,
  networkObserver,
  NetworkEventCallback,
  NetworkTrackingOptions,
  ILogger,
  isReactNative,
  AMPLITUDE_SERVER_URL,
  AMPLITUDE_BATCH_SERVER_URL,
  EU_AMPLITUDE_SERVER_URL,
  EU_AMPLITUDE_BATCH_SERVER_URL,
} from '@amplitude/analytics-core';
import * as constants from './constants';
import { Observable, Unsubscribable } from '@amplitude/analytics-core';
import { trackNetworkEvents } from './track-network-event';

export type BrowserEnrichmentPlugin = EnrichmentPlugin<BrowserClient, BrowserConfig>;

export enum ObservablesEnum {
  NetworkObservable = 'networkObservable',
}

// Base TimestampedEvent type
type BaseTimestampedEvent<T> = {
  event: T;
  timestamp: number;
  type: 'rage' | 'click' | 'change' | 'error' | 'navigate' | 'mutation' | 'network';
};

// Specific types for events with targetElementProperties
export type ElementBasedEvent = MouseEvent | Event;
export type ElementBasedTimestampedEvent<T> = BaseTimestampedEvent<T> & {
  event: MouseEvent | Event;
  type: 'click' | 'change';
  closestTrackedAncestor: Element;
  targetElementProperties: Record<string, any>;
};

// Union type for all possible TimestampedEvents
export type TimestampedEvent<T> = BaseTimestampedEvent<T> | ElementBasedTimestampedEvent<T>;

export interface AllWindowObservables {
  [ObservablesEnum.NetworkObservable]: Observable<TimestampedEvent<NetworkRequestEvent>>;
}

let subscription: Unsubscribable;

export const networkCapturePlugin = (options: NetworkTrackingOptions = {}): BrowserEnrichmentPlugin => {
  const name = constants.PLUGIN_NAME;
  const type = 'enrichment';
  let logger: ILogger;

  const addAdditionalEventProperties = <T>(
    event: T,
    type: TimestampedEvent<T>['type'],
  ): TimestampedEvent<T> | ElementBasedTimestampedEvent<T> => {
    const baseEvent: BaseTimestampedEvent<T> | ElementBasedTimestampedEvent<T> = {
      event,
      timestamp: Date.now(),
      type,
    };

    return baseEvent;
  };

  // Create observables on events on the window
  const createObservables = (): AllWindowObservables => {
    const networkObservable = new Observable<TimestampedEvent<NetworkRequestEvent>>((observer) => {
      const callback = new NetworkEventCallback((event) => {
        const eventWithProperties = addAdditionalEventProperties(event, 'network');
        observer.next(eventWithProperties);
      });
      networkObserver.subscribe(callback, logger);
      return () => {
        networkObserver.unsubscribe(callback);
      };
    });

    return {
      [ObservablesEnum.NetworkObservable]: networkObservable,
    };
  };

  let browserConfig: BrowserConfig;

  const setup: BrowserEnrichmentPlugin['setup'] = async (config, amplitude) => {
    // Browser needs `document`; React Native uses the global fetch/XHR observer instead.
    /* istanbul ignore next */
    if (typeof document === 'undefined' && !isReactNative()) {
      return;
    }

    // Create observables for events on the window
    const allObservables = createObservables();

    /* istanbul ignore next */
    logger = config?.loggerProvider;

    subscription = trackNetworkEvents({
      allObservables,
      networkTrackingOptions: options,
      amplitude,
      loggerProvider: logger,
    });

    /* istanbul ignore next */
    logger?.log(`${name} has been successfully added.`);

    browserConfig = config;
  };

  const execute: BrowserEnrichmentPlugin['execute'] = async (event) => {
    const eventProps = event.event_properties || {};
    const url: unknown = eventProps['[Amplitude] URL'];
    const eventType = event.event_type;
    const { serverUrl } = createServerConfig(
      browserConfig.serverUrl,
      browserConfig.serverZone,
      browserConfig.useBatch,
    );
    if (
      eventType === constants.AMPLITUDE_NETWORK_REQUEST_EVENT &&
      typeof url === 'string' &&
      [
        AMPLITUDE_SERVER_URL,
        AMPLITUDE_BATCH_SERVER_URL,
        EU_AMPLITUDE_SERVER_URL,
        EU_AMPLITUDE_BATCH_SERVER_URL,
        serverUrl,
      ].includes(url)
    ) {
      return null;
    }
    
    return event;
  };

  const teardown = async () => {
    subscription.unsubscribe();
  };

  return {
    name,
    type,
    setup,
    execute,
    teardown,
  };
};
