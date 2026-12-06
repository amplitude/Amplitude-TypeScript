import {
  DEFAULT_FORM_START_EVENT,
  DEFAULT_FORM_SUBMIT_EVENT,
  DEFAULT_FORM_ABANDONED_EVENT,
  FORM_ID,
  FORM_NAME,
  FORM_DESTINATION,
} from '../constants';
import { BrowserConfig } from '../config';
import {
  getGlobalScope,
  Event as AmplitudeEvent,
  EnrichmentPlugin,
  BrowserClient,
  FormInteractionsOptions,
} from '@amplitude/analytics-core';
import { getFormInteractionsConfig } from '../default-tracking';

type ElementOrWindow = Element | Pick<Window, 'addEventListener' | 'removeEventListener'>;

type EventType = 'change' | 'submit' | 'pagehide' | 'beforeunload';

interface EventListener {
  elementOrWindow: ElementOrWindow;
  type: EventType;
  handler: (event: Event) => void;
}

export const formInteractionTracking = (): EnrichmentPlugin => {
  let observer: MutationObserver | undefined;
  let eventListeners: EventListener[] = [];

  const addEventListener = (elementOrWindow: ElementOrWindow, type: EventType, handler: (event: Event) => void) => {
    elementOrWindow.addEventListener(type, handler);
    eventListeners.push({
      elementOrWindow,
      type,
      handler,
    });
  };

  const removeClickListeners = () => {
    eventListeners.forEach(({ elementOrWindow, type, handler }) => {
      /* istanbul ignore next */
      elementOrWindow?.removeEventListener(type, handler);
    });
    eventListeners = [];
  };

  let formInteractionsConfig: FormInteractionsOptions | undefined;

  const name = '@amplitude/plugin-form-interaction-tracking-browser';
  const type = 'enrichment';
  const setup = async (config: BrowserConfig, amplitude: BrowserClient) => {
    if (typeof document === 'undefined') {
      return;
    }

    formInteractionsConfig = getFormInteractionsConfig(config);

    const initializeFormTracking = () => {
      /* istanbul ignore if */
      if (!amplitude) {
        // TODO: Add required minimum version of @amplitude/analytics-browser
        config.loggerProvider.warn(
          'Form interaction tracking requires a later version of @amplitude/analytics-browser. Form interaction events are not tracked.',
        );
        return;
      }

      /* istanbul ignore if */
      if (typeof document === 'undefined') {
        return;
      }

      const addedFormNodes = new WeakSet<Node>();
      const addFormInteractionListener = (form: HTMLFormElement) => {
        if (addedFormNodes.has(form)) {
          return;
        }
        addedFormNodes.add(form);

        let hasFormChanged = false;
        let hasFormAbandoned = false;

        const trackFormAbandoned = () => {
          if (hasFormChanged && !hasFormAbandoned) {
            hasFormAbandoned = true;
            const formDestination = extractFormAction(form);
            amplitude.track(DEFAULT_FORM_ABANDONED_EVENT, {
              [FORM_ID]: stringOrUndefined(form.id),
              [FORM_NAME]: stringOrUndefined(form.name),
              [FORM_DESTINATION]: formDestination,
            });
          }
          // left the page indicating
          hasFormChanged = false;
        };

        const win = getGlobalScope() as Pick<Window, 'addEventListener' | 'removeEventListener'>;

        /* istanbul ignore if */
        if (formInteractionsConfig?.shouldTrackAbandoned && win) {
          addEventListener(win, 'pagehide', trackFormAbandoned);
          addEventListener(win, 'beforeunload', trackFormAbandoned);
        }

        addEventListener(form, 'change', () => {
          if (!hasFormChanged) {
            hasFormChanged = true;
            const formDestination = extractFormAction(form);
            amplitude.track(DEFAULT_FORM_START_EVENT, {
              [FORM_ID]: stringOrUndefined(form.id),
              [FORM_NAME]: stringOrUndefined(form.name),
              [FORM_DESTINATION]: formDestination,
            });
          }
        });

        addEventListener(form, 'submit', (event: Event) => {
          const formDestination = extractFormAction(form);
          if (!hasFormChanged) {
            amplitude.track(DEFAULT_FORM_START_EVENT, {
              [FORM_ID]: stringOrUndefined(form.id),
              [FORM_NAME]: stringOrUndefined(form.name),
              [FORM_DESTINATION]: formDestination,
            });
          }
          hasFormChanged = true;

          // Check if shouldTrackSubmit callback is provided and use it to determine whether to track form_submit
          if (formInteractionsConfig?.shouldTrackSubmit !== undefined) {
            if (
              typeof formInteractionsConfig.shouldTrackSubmit === 'function' &&
              typeof SubmitEvent !== 'undefined' &&
              event instanceof SubmitEvent
            ) {
              try {
                const shouldTrack = formInteractionsConfig.shouldTrackSubmit(event);
                if (!shouldTrack) {
                  return;
                }
              } catch (e) {
                config.loggerProvider.warn('shouldTrackSubmit callback threw an error, proceeding with tracking.');
              }
            } else {
              config.loggerProvider.warn(
                'shouldTrackSubmit is ignored because it is not a function or event is not a SubmitEvent.',
              );
            }
          }

          amplitude.track(DEFAULT_FORM_SUBMIT_EVENT, {
            [FORM_ID]: stringOrUndefined(form.id),
            [FORM_NAME]: stringOrUndefined(form.name),
            [FORM_DESTINATION]: formDestination,
          });
          hasFormChanged = false;
        });
      };

      // Adds listener to existing anchor tags
      const forms = Array.from(document.getElementsByTagName('form'));
      forms.forEach(addFormInteractionListener);

      // Adds listener to form tags added after initial load
      /* istanbul ignore else */
      if (typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver((mutations) => {
          mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((node) => {
              // Registration of one node must not abort registration of the rest of the batch, otherwise
              // forms appended after a malformed node are silently never tracked.
              try {
                if (node.nodeName === 'FORM') {
                  addFormInteractionListener(node as HTMLFormElement);
                }
                if ('querySelectorAll' in node && typeof node.querySelectorAll === 'function') {
                  // Some environments patch querySelectorAll to return a nullish value, so the return type
                  // is widened to reflect what may actually arrive at runtime.
                  const queryableNode = node as Element;
                  const forms: NodeListOf<HTMLFormElement> | null | undefined = queryableNode.querySelectorAll('form');
                  forms?.forEach(addFormInteractionListener);
                }
              } catch (error) {
                config.loggerProvider.warn(`Failed to track form interactions for an added node: ${String(error)}`);
              }
            });
          });
        });

        observer.observe(document.body, {
          subtree: true,
          childList: true,
        });
      }
    };

    // If the document is already loaded, initialize immediately.
    if (document.readyState === 'complete') {
      initializeFormTracking();
    } else {
      // Otherwise, wait for the load event.
      // The form interaction plugin observes changes in the dom. For this to work correctly, the observer can only be setup
      // after the body is built. When Amplitude gets initialized in a script tag, the body tag is still unavailable. So register this
      // only after the window is loaded
      const window = getGlobalScope();
      /* istanbul ignore else*/
      if (typeof window?.addEventListener === 'function') {
        window.addEventListener('load', initializeFormTracking);
      } else {
        config.loggerProvider.debug('Form interaction tracking is not installed because global is undefined.');
      }
    }
  };
  const execute = async (event: AmplitudeEvent) => event;
  const teardown = async () => {
    observer?.disconnect();
    removeClickListeners();
  };

  return {
    name,
    type,
    setup,
    execute,
    teardown,
  };
};

export const stringOrUndefined = <T>(name: T): T extends string ? string : undefined => {
  /* istanbul ignore if */
  if (typeof name !== 'string') {
    // We found instances where the value of `name` is an Element and not a string.
    // Elements may have circular references and would throw an error when passed to `JSON.stringify(...)`.
    // If a non-string value is seen, assume there is no value.
    return undefined as T extends string ? string : undefined;
  }

  return name as T extends string ? string : undefined;
};

// Extracts the form action attribute, and normalizes it to a valid URL to preserve the previous behavior of accessing the action property directly.
export const extractFormAction = (form: HTMLFormElement): string | null => {
  let formDestination = form.getAttribute('action');
  try {
    // eslint-disable-next-line no-restricted-globals
    formDestination = new URL(encodeURI(formDestination ?? ''), window.location.href).href;
  } catch {
    //
  }
  return formDestination;
};
