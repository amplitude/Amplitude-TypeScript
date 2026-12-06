/* eslint-disable @typescript-eslint/unbound-method */

import { createAmplitudeMock, createConfigurationMock } from '../helpers/mock';
import { formInteractionTracking } from '../../src/plugins/form-interaction-tracking';
import { FORM_DESTINATION, FORM_ID, FORM_NAME } from '../../src/constants';
import { getGlobalScope } from '@amplitude/analytics-core';

jest.mock('@amplitude/analytics-core', () => {
  const actual = jest.requireActual<typeof import('@amplitude/analytics-core')>('@amplitude/analytics-core');
  return { ...actual, getGlobalScope: jest.fn(actual.getGlobalScope) };
});

// SubmitEvent is not available in JSDOM, so we need to polyfill it
if (typeof SubmitEvent === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (global as any).SubmitEvent = function SubmitEvent(
    this: Event & { submitter: HTMLElement | null },
    type: string,
    eventInitDict?: SubmitEventInit,
  ) {
    const event = new Event(type, eventInitDict);
    Object.setPrototypeOf(event, SubmitEvent.prototype);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (event as any).submitter = eventInitDict?.submitter ?? null;
    return event;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (global as any).SubmitEvent.prototype = Object.create(Event.prototype);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (global as any).SubmitEvent.prototype.constructor = (global as any).SubmitEvent;
}

describe('formInteractionTracking', () => {
  let amplitude = createAmplitudeMock();

  test('skips tracking setup when document is unavailable', async () => {
    const originalDocument = Object.getOwnPropertyDescriptor(global, 'document');
    Object.defineProperty(global, 'document', { configurable: true, value: undefined });

    try {
      const plugin = formInteractionTracking();
      await expect(plugin.setup?.(createConfigurationMock(), amplitude)).resolves.toBeUndefined();
      expect(amplitude.track).not.toHaveBeenCalled();
    } finally {
      if (originalDocument) {
        Object.defineProperty(global, 'document', originalDocument);
      } else {
        Reflect.deleteProperty(global, 'document');
      }
    }
  });

  test('skips the window load listener when the global scope is unavailable', async () => {
    const originalReadyState = Object.getOwnPropertyDescriptor(document, 'readyState');
    const getScope = getGlobalScope as jest.Mock;
    const originalImplementation = getScope.getMockImplementation();
    Object.defineProperty(document, 'readyState', { configurable: true, value: 'loading' });
    getScope.mockReturnValue(undefined);

    try {
      const plugin = formInteractionTracking();
      await expect(plugin.setup?.(createConfigurationMock(), amplitude)).resolves.toBeUndefined();
      expect(amplitude.track.mock.calls).toHaveLength(0);
    } finally {
      getScope.mockImplementation(originalImplementation);
      if (originalReadyState) {
        Object.defineProperty(document, 'readyState', originalReadyState);
      } else {
        Reflect.deleteProperty(document, 'readyState');
      }
    }
  });

  test('does not throw when a server-like global has no addEventListener', async () => {
    const originalReadyState = document.readyState;
    const originalAddEventListener = window.addEventListener;

    Object.defineProperty(document, 'readyState', {
      configurable: true,
      value: 'loading',
    });
    Object.defineProperty(window, 'addEventListener', {
      configurable: true,
      value: undefined,
    });

    try {
      const plugin = formInteractionTracking();
      await expect(plugin.setup?.(createConfigurationMock(), amplitude)).resolves.toBeUndefined();
    } finally {
      Object.defineProperty(window, 'addEventListener', {
        configurable: true,
        value: originalAddEventListener,
      });
      Object.defineProperty(document, 'readyState', {
        configurable: true,
        value: originalReadyState,
      });
    }
  });

  beforeEach(() => {
    amplitude = createAmplitudeMock();

    const form = document.createElement('form');
    form.setAttribute('id', 'my-form-id');
    form.setAttribute('name', 'my-form-name');
    form.setAttribute('action', '/submit');

    const text = document.createElement('input');
    text.setAttribute('type', 'text');
    text.setAttribute('id', 'my-text-id');

    const submit = document.createElement('input');
    submit.setAttribute('type', 'submit');
    submit.setAttribute('id', 'my-submit-id');

    form.appendChild(text);
    form.appendChild(submit);
    document.body.appendChild(form);
  });

  afterEach(() => {
    document.querySelector('form#my-form-id')?.remove();
  });

  test('should track form_start event when the plugin is added after window load', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);

    // trigger change event
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));

    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
  });

  test('should track form_start event when the plugin is added before window load', async () => {
    const originalReadyState = document.readyState;
    Object.defineProperty(document, 'readyState', {
      value: 'loading',
      writable: true,
      configurable: true,
    });

    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);

    // trigger change event
    window.dispatchEvent(new Event('load'));
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));

    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);

    // Restore the original value after each test
    Object.defineProperty(document, 'readyState', {
      value: originalReadyState,
      writable: true,
    });
  });

  test('should track form_start event', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);
    window.dispatchEvent(new Event('load'));

    // trigger change event
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));

    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
    expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
      [FORM_ID]: 'my-form-id',
      [FORM_NAME]: 'my-form-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });

    // trigger change event again
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));

    // assert second event was not tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
  });

  test('should return current location if form action attribute is missing', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);
    window.dispatchEvent(new Event('load'));

    // Remove form action
    document.getElementById('my-form-id')?.removeAttribute('action');
    // trigger change event
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));
    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
    expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
      [FORM_ID]: 'my-form-id',
      [FORM_NAME]: 'my-form-name',
      [FORM_DESTINATION]: 'http://localhost/',
    });
    // trigger change event again
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));
    // assert second event was not tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
  });

  test('should track form_start event for a dynamically added form tag', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);
    window.dispatchEvent(new Event('load'));

    // add form element dynamically
    const form = document.createElement('form');
    form.setAttribute('id', 'my-form-2-id');
    form.setAttribute('name', 'my-form-2-name');
    form.setAttribute('action', '/submit');

    const text = document.createElement('input');
    text.setAttribute('type', 'text');
    text.setAttribute('id', 'my-text-2-id');

    const submit = document.createElement('input');
    submit.setAttribute('type', 'submit');
    submit.setAttribute('id', 'my-submit-2-id');

    form.appendChild(text);
    form.appendChild(submit);
    document.body.appendChild(form);

    // allow mutation observer to execute and event listener to be attached
    await new Promise((r) => r(undefined)); // basically, await next clock tick
    // trigger change event
    form.dispatchEvent(new Event('change'));

    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
    expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
      [FORM_ID]: 'my-form-2-id',
      [FORM_NAME]: 'my-form-2-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });

    // trigger change event again
    form.dispatchEvent(new Event('change'));

    // assert second event was not tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);

    // stop observer and listeners
    await plugin.teardown?.();

    // add form element dynamically
    const form3 = document.createElement('form');
    form3.setAttribute('id', 'my-form-3-id');
    form3.setAttribute('name', 'my-form-3-name');
    form3.setAttribute('action', '/submit');

    const text3 = document.createElement('input');
    text3.setAttribute('type', 'text');
    text3.setAttribute('id', 'my-text-3-id');

    const submit3 = document.createElement('input');
    submit3.setAttribute('type', 'submit');
    submit3.setAttribute('id', 'my-submit-3-id');

    form3.appendChild(text3);
    form3.appendChild(submit3);
    document.body.appendChild(form3);

    // allow mutation observer to execute and event listener to be attached
    await new Promise((r) => r(undefined)); // basically, await next clock tick
    // trigger change event
    form3.dispatchEvent(new Event('change'));

    // assert no additional event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
  });

  test('should track form_start event for a dynamically added nested form tag', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);
    window.dispatchEvent(new Event('load'));

    // add form element dynamically
    const form = document.createElement('form');
    form.setAttribute('id', 'my-form-2-id');
    form.setAttribute('name', 'my-form-2-name');
    form.setAttribute('action', '/submit');

    const text = document.createElement('input');
    text.setAttribute('type', 'text');
    text.setAttribute('id', 'my-text-2-id');

    const submit = document.createElement('input');
    submit.setAttribute('type', 'submit');
    submit.setAttribute('id', 'my-submit-2-id');

    form.appendChild(text);
    form.appendChild(submit);

    const div = document.createElement('div');
    div.appendChild(form);

    document.body.appendChild(div);

    // allow mutation observer to execute and event listener to be attached
    await new Promise((r) => r(undefined)); // basically, await next clock tick
    // trigger change event
    form.dispatchEvent(new Event('change'));

    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
    expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
      [FORM_ID]: 'my-form-2-id',
      [FORM_NAME]: 'my-form-2-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });

    // trigger change event again
    form.dispatchEvent(new Event('change'));

    // assert second event was not tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
  });

  describe('malformed added nodes', () => {
    const createFormInWrapper = (id: string) => {
      const form = document.createElement('form');
      form.setAttribute('id', id);
      form.setAttribute('name', `${id}-name`);
      form.setAttribute('action', '/submit');

      const wrapper = document.createElement('div');
      wrapper.appendChild(form);

      return { form, wrapper };
    };

    test('should track forms added after a node whose querySelectorAll returns a nullish value', async () => {
      // setup
      const config = createConfigurationMock();
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      const early = createFormInWrapper('early-form-id');
      const late = createFormInWrapper('late-form-id');

      // simulate an environment that patches querySelectorAll to return a nullish value
      const poisoned = document.createElement('div');
      Object.defineProperty(poisoned, 'querySelectorAll', {
        value: () => undefined,
        configurable: true,
      });

      // append all three in a single mutation batch, with the poisoned node between the two forms
      document.body.append(early.wrapper, poisoned, late.wrapper);

      // allow mutation observer to execute and event listeners to be attached
      await new Promise((r) => r(undefined)); // basically, await next clock tick
      early.form.dispatchEvent(new Event('change'));
      late.form.dispatchEvent(new Event('change'));

      // assert the form appended after the poisoned node was still registered
      expect(amplitude.track).toHaveBeenCalledTimes(2);
      expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
        [FORM_ID]: 'early-form-id',
        [FORM_NAME]: 'early-form-id-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
      expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Started', {
        [FORM_ID]: 'late-form-id',
        [FORM_NAME]: 'late-form-id-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });

      await plugin.teardown?.();
      [early.wrapper, poisoned, late.wrapper].forEach((node) => node.remove());
    });

    test('should log a warning and track forms added after a node whose querySelectorAll throws', async () => {
      // setup
      const config = createConfigurationMock();
      const warnSpy = jest.spyOn(config.loggerProvider, 'warn');
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      const late = createFormInWrapper('late-form-id');

      const throwing = document.createElement('div');
      Object.defineProperty(throwing, 'querySelectorAll', {
        value: () => {
          throw new TypeError('querySelectorAll is not available');
        },
        configurable: true,
      });

      // append both in a single mutation batch, with the throwing node first
      document.body.append(throwing, late.wrapper);

      // allow mutation observer to execute and event listeners to be attached
      await new Promise((r) => r(undefined)); // basically, await next clock tick
      late.form.dispatchEvent(new Event('change'));

      // assert the failure was logged rather than escaping the observer callback
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to track form interactions for an added node'),
      );

      // assert the form appended after the throwing node was still registered
      expect(amplitude.track).toHaveBeenCalledTimes(1);
      expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
        [FORM_ID]: 'late-form-id',
        [FORM_NAME]: 'late-form-id-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });

      await plugin.teardown?.();
      [throwing, late.wrapper].forEach((node) => node.remove());
    });
  });

  test('should track form_start and form_submit events on change and submit', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);
    window.dispatchEvent(new Event('load'));

    // trigger change event again
    document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));

    // assert first event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(1);
    expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
      [FORM_ID]: 'my-form-id',
      [FORM_NAME]: 'my-form-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });

    // trigger submit event
    document.getElementById('my-form-id')?.dispatchEvent(new Event('submit'));

    // assert second event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(2);
    expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Submitted', {
      [FORM_ID]: 'my-form-id',
      [FORM_NAME]: 'my-form-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });
  });

  test('should track form_start and form_submit events on submit only', async () => {
    // setup
    const config = createConfigurationMock();
    const plugin = formInteractionTracking();
    await plugin.setup?.(config, amplitude);
    window.dispatchEvent(new Event('load'));

    // trigger change event
    document.getElementById('my-form-id')?.dispatchEvent(new Event('submit'));

    // assert both events were tracked
    expect(amplitude.track).toHaveBeenCalledTimes(2);
    expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
      [FORM_ID]: 'my-form-id',
      [FORM_NAME]: 'my-form-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });
    expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Submitted', {
      [FORM_ID]: 'my-form-id',
      [FORM_NAME]: 'my-form-name',
      [FORM_DESTINATION]: 'http://localhost/submit',
    });

    // stop observer and listeners
    await plugin.teardown?.();

    // trigger change event
    document.getElementById('my-form-id')?.dispatchEvent(new Event('submit'));

    // assert no additional event was tracked
    expect(amplitude.track).toHaveBeenCalledTimes(2);
  });

  test('should not enrich events', async () => {
    const input = {
      event_type: 'page_view',
    };
    const plugin = formInteractionTracking();
    const result = await plugin.execute?.(input);
    expect(result).toEqual(input);
  });

  // eslint-disable-next-line jest/expect-expect
  test('should teardown plugin', async () => {
    const plugin = formInteractionTracking();
    await plugin.teardown?.();
    // no explicit assertion
    // test asserts that no error is thrown
  });

  describe('shouldTrackSubmit', () => {
    test('should not track form_submit when shouldTrackSubmit returns false', async () => {
      const shouldTrackSubmit = jest.fn(() => false);
      const config = createConfigurationMock({
        defaultTracking: {
          formInteractions: {
            shouldTrackSubmit,
          },
        },
      });
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      // trigger submit event with SubmitEvent
      document.getElementById('my-form-id')?.dispatchEvent(new SubmitEvent('submit'));

      // assert shouldTrackSubmit was called
      expect(shouldTrackSubmit).toHaveBeenCalledTimes(1);

      // assert form_start was tracked but form_submit was NOT
      expect(amplitude.track).toHaveBeenCalledTimes(1);
      expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
        [FORM_ID]: 'my-form-id',
        [FORM_NAME]: 'my-form-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
    });

    test('should not re-track form_start on subsequent submit when shouldTrackSubmit returns false', async () => {
      const shouldTrackSubmit = jest.fn(() => false);
      const config = createConfigurationMock({
        defaultTracking: {
          formInteractions: {
            shouldTrackSubmit,
          },
        },
      });
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      // trigger first submit event (tracks form_start)
      document.getElementById('my-form-id')?.dispatchEvent(new SubmitEvent('submit'));
      expect(amplitude.track).toHaveBeenCalledTimes(1);

      // trigger second submit event (should NOT track form_start again)
      document.getElementById('my-form-id')?.dispatchEvent(new SubmitEvent('submit'));

      // assert shouldTrackSubmit was called twice
      expect(shouldTrackSubmit).toHaveBeenCalledTimes(2);

      // assert form_start was only tracked once (no duplicate)
      expect(amplitude.track).toHaveBeenCalledTimes(1);
    });

    test('should track form_submit when shouldTrackSubmit returns true', async () => {
      const shouldTrackSubmit = jest.fn(() => true);
      const config = createConfigurationMock({
        defaultTracking: {
          formInteractions: {
            shouldTrackSubmit,
          },
        },
      });
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      // trigger submit event with SubmitEvent
      document.getElementById('my-form-id')?.dispatchEvent(new SubmitEvent('submit'));

      // assert shouldTrackSubmit was called
      expect(shouldTrackSubmit).toHaveBeenCalledTimes(1);

      // assert both form_start and form_submit were tracked
      expect(amplitude.track).toHaveBeenCalledTimes(2);
      expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Submitted', {
        [FORM_ID]: 'my-form-id',
        [FORM_NAME]: 'my-form-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
    });

    test('should track form_submit normally when shouldTrackSubmit is not provided', async () => {
      const config = createConfigurationMock({
        defaultTracking: {
          formInteractions: {},
        },
      });
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      // trigger submit event
      document.getElementById('my-form-id')?.dispatchEvent(new Event('submit'));

      // assert both form_start and form_submit were tracked
      expect(amplitude.track).toHaveBeenCalledTimes(2);
      expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Submitted', {
        [FORM_ID]: 'my-form-id',
        [FORM_NAME]: 'my-form-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
    });

    test('should log warning and proceed with tracking when shouldTrackSubmit throws an error', async () => {
      const shouldTrackSubmit = jest.fn(() => {
        throw new Error('Test error');
      });
      const config = createConfigurationMock({
        defaultTracking: {
          formInteractions: {
            shouldTrackSubmit,
          },
        },
      });
      const warnSpy = jest.spyOn(config.loggerProvider, 'warn');
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));

      // trigger submit event with SubmitEvent
      document.getElementById('my-form-id')?.dispatchEvent(new SubmitEvent('submit'));

      // assert shouldTrackSubmit was called
      expect(shouldTrackSubmit).toHaveBeenCalledTimes(1);

      // assert warning was logged
      expect(warnSpy).toHaveBeenCalledWith('shouldTrackSubmit callback threw an error, proceeding with tracking.');

      // assert both form_start and form_submit were still tracked despite the error
      expect(amplitude.track).toHaveBeenCalledTimes(2);
      expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Submitted', {
        [FORM_ID]: 'my-form-id',
        [FORM_NAME]: 'my-form-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
    });

    describe('duplicate form tracking', () => {
      let plugin: ReturnType<typeof formInteractionTracking>;
      beforeEach(async () => {
        const config = createConfigurationMock({
          defaultTracking: {
            formInteractions: {
              shouldTrackSubmit: () => true,
            },
          },
        });
        plugin = formInteractionTracking();
        await plugin?.setup?.(config, amplitude);
        window.dispatchEvent(new Event('load'));

        // create a new form element and add it to the body
        const form = document.createElement('form');
        form.setAttribute('id', 'duplicate-form-id');
        form.setAttribute('name', 'duplicate-form-name');
        form.setAttribute('action', '/submit');
        document.body.appendChild(form);

        // move form element to div container
        // this will cause Form element to show up twice in mutation observer
        const div = document.createElement('div');
        div.setAttribute('id', 'duplicate-div-id');
        div.appendChild(form);
        document.body.appendChild(div);

        // allow mutation observer to execute and event listener to be attached
        await new Promise((r) => r(undefined));
      });

      afterEach(async () => {
        await plugin?.teardown?.();
        document.getElementById('duplicate-div-id')?.remove();
        document.getElementById('duplicate-form-id')?.remove();
      });

      test('should not track form events more than once', async () => {
        // trigger submit event with SubmitEvent
        document.getElementById('duplicate-form-id')?.dispatchEvent(new SubmitEvent('submit'));

        // assert both form_start and form_submit were tracked only once each
        expect(amplitude.track).toHaveBeenCalledTimes(2);
        expect(amplitude.track).toHaveBeenNthCalledWith(1, '[Amplitude] Form Started', {
          [FORM_ID]: 'duplicate-form-id',
          [FORM_NAME]: 'duplicate-form-name',
          [FORM_DESTINATION]: 'http://localhost/submit',
        });
        expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Submitted', {
          [FORM_ID]: 'duplicate-form-id',
          [FORM_NAME]: 'duplicate-form-name',
          [FORM_DESTINATION]: 'http://localhost/submit',
        });
      });
    });
  });

  describe('shouldTrackAbandoned', () => {
    beforeEach(async () => {
      const config = createConfigurationMock({
        defaultTracking: {
          formInteractions: {
            shouldTrackAbandoned: true,
          },
        },
      });
      const plugin = formInteractionTracking();
      await plugin.setup?.(config, amplitude);
      window.dispatchEvent(new Event('load'));
    });

    test('should track form abandoned when form started then abandoned (pagehide)', async () => {
      document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));
      window.dispatchEvent(new Event('pagehide'));
      expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Abandoned', {
        [FORM_ID]: 'my-form-id',
        [FORM_NAME]: 'my-form-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
    });

    test('should track form abandoned when form started then abandoned (beforeunload)', async () => {
      document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));
      window.dispatchEvent(new Event('beforeunload'));
      expect(amplitude.track).toHaveBeenNthCalledWith(2, '[Amplitude] Form Abandoned', {
        [FORM_ID]: 'my-form-id',
        [FORM_NAME]: 'my-form-name',
        [FORM_DESTINATION]: 'http://localhost/submit',
      });
    });

    test('should track form abandoned when form started then abandoned (multiple times)', async () => {
      document.getElementById('my-form-id')?.dispatchEvent(new Event('change'));
      window.dispatchEvent(new Event('beforeunload'));
      window.dispatchEvent(new Event('pagehide'));
      expect(amplitude.track).toHaveBeenCalledTimes(2);
    });

    test('should not track form abandoned when form is not started', async () => {
      window.dispatchEvent(new Event('pagehide'));
      expect(amplitude.track).not.toHaveBeenCalled();
    });
  });
});
