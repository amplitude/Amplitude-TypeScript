import * as AnalyticsCore from '@amplitude/analytics-core';
import { listenForChildSignals, isInIframe, listenForParentSignals } from '../src/cross-origin-iframes';
import { CROSS_ORIGIN_IFRAME_MESSAGE_TYPE } from '../src/constants';

describe('isInIframe', () => {
  const originalParent = window.parent;

  afterEach(() => {
    Object.defineProperty(window, 'parent', { value: originalParent, writable: true, configurable: true });
  });

  it('returns false when window.parent === window (top-level page)', () => {
    Object.defineProperty(window, 'parent', { value: window, writable: true, configurable: true });
    expect(isInIframe()).toBe(false);
  });

  it('returns true when window.parent !== window (inside iframe)', () => {
    Object.defineProperty(window, 'parent', { value: {} as Window, writable: true, configurable: true });
    expect(isInIframe()).toBe(true);
  });

  it('returns true when accessing window.parent throws (sandboxed environment)', () => {
    const sandboxedScope = {
      get parent(): Window {
        throw new Error('SecurityError');
      },
    };
    const spy = jest
      .spyOn(AnalyticsCore, 'getGlobalScope')
      .mockReturnValue(sandboxedScope as unknown as typeof globalThis);
    try {
      expect(isInIframe()).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it('returns false when getGlobalScope() returns null (non-browser environment)', () => {
    const spy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(null as any);
    expect(isInIframe()).toBe(false);
    spy.mockRestore();
  });
});

describe('listenForChildSignals', () => {
  let cleanup: (() => void) | undefined;
  let iframe1: HTMLIFrameElement;
  let iframe2: HTMLIFrameElement;

  beforeEach(() => {
    iframe1 = document.createElement('iframe');
    iframe2 = document.createElement('iframe');
    document.body.appendChild(iframe1);
    document.body.appendChild(iframe2);

    // Mock contentWindow.postMessage on each iframe
    const mockPostMessage1 = jest.fn();
    const mockPostMessage2 = jest.fn();
    Object.defineProperty(iframe1, 'contentWindow', { value: { postMessage: mockPostMessage1 }, configurable: true });
    Object.defineProperty(iframe2, 'contentWindow', { value: { postMessage: mockPostMessage2 }, configurable: true });
  });

  afterEach(() => {
    stop();
    document.body.replaceChildren();
  });

  function stop() {
    cleanup?.();
    cleanup = undefined;
  }

  function pendingIframe() {
    // jsdom synchronously fires load for about:blank. Use a local fixture URL
    // (resource loading disabled) so tests control exactly when load occurs.
    const frame = document.createElement('iframe');
    frame.src = '/child.html';
    return frame;
  }

  it.each([true, false])('answers only direct, listed children when coordination is %s', (coordinate) => {
    const origin = 'https://child.example:8443';
    const post = (iframe1.contentWindow as any).postMessage as jest.Mock;
    cleanup = listenForChildSignals(coordinate, [origin]);
    post.mockClear();
    const ready = (source: Window | null, from: string, requestId?: string) => {
      window.dispatchEvent(
        new MessageEvent('message', {
          source,
          origin: from,
          data: { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'ready', requestId },
        }),
      );
    };
    ready(iframe1.contentWindow, 'https://child.example', 'request');
    window.dispatchEvent(new MessageEvent('message', { data: null }));
    window.dispatchEvent(
      new MessageEvent('message', { data: { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'stop' } }),
    );
    ready(null, origin, 'request');
    ready(window, origin, 'request');
    expect(post).not.toHaveBeenCalled();
    ready(iframe1.contentWindow, origin, 'request');
    expect(post).toHaveBeenCalledWith(
      { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'confirm', requestId: 'request' },
      origin,
    );
    ready(iframe1.contentWindow, origin);
    expect(post).toHaveBeenCalledTimes(coordinate ? 2 : 1);
    expect(post).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: coordinate ? 'start' : 'confirm' }),
      origin,
    );
    stop();
    post.mockClear();
    ready(iframe1.contentWindow, origin, 'request');
    expect(post).not.toHaveBeenCalled();
  });

  it.each([[], ['https://listed.example']].map((origins) => ({ origins })))(
    'does not start existing or newly loaded frames before checking their origin: $origins',
    ({ origins }) => {
      const post = jest.spyOn(iframe1.contentWindow as Window, 'postMessage');
      cleanup = listenForChildSignals(true, origins);
      iframe1.dispatchEvent(new Event('load'));
      expect(post).toHaveBeenCalledTimes(2);
      expect(post).toHaveBeenNthCalledWith(1, expect.objectContaining({ action: 'available' }), '*');
      expect(post).toHaveBeenNthCalledWith(2, expect.objectContaining({ action: 'available' }), '*');
      post.mockClear();
      window.dispatchEvent(
        new MessageEvent('message', {
          source: iframe1.contentWindow,
          origin: 'https://other.example',
          data: { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'ready' },
        }),
      );
      expect(post).not.toHaveBeenCalled();
    },
  );

  it('skips inaccessible frames without interrupting their siblings', () => {
    const post = jest.spyOn(iframe2.contentWindow as Window, 'postMessage');
    Object.defineProperty(iframe1, 'contentWindow', {
      configurable: true,
      get: () => {
        throw new DOMException('Unavailable', 'SecurityError');
      },
    });
    cleanup = listenForChildSignals(true, ['https://child.example']);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ action: 'available' }), '*');
    iframe1.dispatchEvent(new Event('load'));
    window.dispatchEvent(
      new MessageEvent('message', {
        source: iframe2.contentWindow,
        origin: 'https://child.example',
        data: { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'ready' },
      }),
    );
    expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'start' }), 'https://child.example');
    stop();
    expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'stop' }), '*');
  });

  it('can acknowledge readiness without coordinating start and stop', () => {
    cleanup = listenForChildSignals(false);
    const post = (iframe1.contentWindow as any).postMessage as jest.Mock;
    expect(post).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'available' }, '*');
    window.dispatchEvent(
      new MessageEvent('message', {
        source: iframe1.contentWindow,
        origin: 'http://localhost:5173',
        data: { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'ready', requestId: 'one' },
      }),
    );
    stop();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'confirm' }), 'http://localhost:5173');
  });

  it('sends start signal to all existing iframes', () => {
    cleanup = listenForChildSignals();
    const pm1 = (iframe1.contentWindow as any).postMessage as jest.Mock;
    const pm2 = (iframe2.contentWindow as any).postMessage as jest.Mock;
    expect(pm1).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' }, '*');
    expect(pm2).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' }, '*');
  });

  it('sends a start signal after each load of a dynamically added iframe', () => {
    cleanup = listenForChildSignals();

    const dynamicIframe = pendingIframe();
    const mockPostMessage = jest.fn();
    Object.defineProperty(dynamicIframe, 'contentWindow', {
      value: { postMessage: mockPostMessage },
      configurable: true,
    });
    document.body.appendChild(dynamicIframe);

    // Sending before the load would target the previous document.
    expect(mockPostMessage).not.toHaveBeenCalled();

    // Simulate the child page finishing its load
    dynamicIframe.dispatchEvent(new Event('load'));

    expect(mockPostMessage).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' }, '*');
    expect(mockPostMessage).toHaveBeenCalledTimes(1);
    dynamicIframe.dispatchEvent(new Event('load'));
    expect(mockPostMessage).toHaveBeenCalledTimes(2);
    dynamicIframe.remove();
  });

  it('sends stop signal to all iframes on stop()', () => {
    cleanup = listenForChildSignals();
    stop();

    const pm1 = (iframe1.contentWindow as any).postMessage as jest.Mock;
    const pm2 = (iframe2.contentWindow as any).postMessage as jest.Mock;
    expect(pm1).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'stop' }, '*');
    expect(pm2).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'stop' }, '*');
  });

  it('cancels the load listener when stopped before iframe finishes loading', () => {
    cleanup = listenForChildSignals();

    const dynamicIframe = pendingIframe();
    const mockPostMessage = jest.fn();
    Object.defineProperty(dynamicIframe, 'contentWindow', {
      value: { postMessage: mockPostMessage },
      configurable: true,
    });
    document.body.appendChild(dynamicIframe);

    // Stop before the iframe loads — the pending listener should be removed
    stop();

    // Simulate the child page finishing its load (listener should already be gone)
    dynamicIframe.dispatchEvent(new Event('load'));

    // stop() sends a stop signal but must NOT send a start signal
    expect(mockPostMessage).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'stop' }, '*');
    expect(mockPostMessage).not.toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' }, '*');
    dynamicIframe.remove();
  });

  it('does not accumulate load listeners after restarting', () => {
    cleanup = listenForChildSignals();

    const dynamicIframe1 = pendingIframe();
    const mockPm1 = jest.fn();
    Object.defineProperty(dynamicIframe1, 'contentWindow', { value: { postMessage: mockPm1 }, configurable: true });

    stop();
    cleanup = listenForChildSignals();

    document.body.appendChild(dynamicIframe1);
    dynamicIframe1.dispatchEvent(new Event('load'));

    // Only one start signal, not two.
    expect(mockPm1).toHaveBeenCalledTimes(1);
    dynamicIframe1.remove();
  });

  it('sends start signal to iframes nested inside a dynamically added container element', () => {
    cleanup = listenForChildSignals();

    // Simulate a framework inserting a wrapper div that already contains an iframe
    const wrapper = document.createElement('div');
    const nestedIframe = pendingIframe();
    const mockPostMessage = jest.fn();
    Object.defineProperty(nestedIframe, 'contentWindow', {
      value: { postMessage: mockPostMessage },
      configurable: true,
    });
    wrapper.appendChild(nestedIframe);
    document.body.appendChild(wrapper);

    // No message yet — waiting for load
    expect(mockPostMessage).not.toHaveBeenCalled();

    nestedIframe.dispatchEvent(new Event('load'));
    expect(mockPostMessage).toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' }, '*');
    wrapper.remove();
  });

  it('ignores a load after the iframe was removed from the DOM', () => {
    cleanup = listenForChildSignals();

    const dynamicIframe = pendingIframe();
    const mockPostMessage = jest.fn();
    Object.defineProperty(dynamicIframe, 'contentWindow', {
      value: { postMessage: mockPostMessage },
      configurable: true,
    });
    document.body.appendChild(dynamicIframe);
    // A disconnected iframe should never receive a start signal.
    dynamicIframe.remove();

    // Simulate the load event firing anyway (shouldn't send start)
    dynamicIframe.dispatchEvent(new Event('load'));

    expect(mockPostMessage).not.toHaveBeenCalledWith({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' }, '*');
  });

  it('ignores removed non-iframe nodes', async () => {
    cleanup = listenForChildSignals();
    const pm1 = (iframe1.contentWindow as any).postMessage as jest.Mock;
    pm1.mockClear();

    const div = document.createElement('div');
    document.body.appendChild(div);
    div.dispatchEvent(new Event('load'));
    await new Promise((r) => setTimeout(r, 0));
    div.remove();
    await new Promise((r) => setTimeout(r, 0));

    expect(pm1).not.toHaveBeenCalled();
  });

  it('ignores non-element added nodes such as text nodes', async () => {
    cleanup = listenForChildSignals();
    const pm1 = (iframe1.contentWindow as any).postMessage as jest.Mock;
    pm1.mockClear(); // clear the initial start signal

    const textNode = document.createTextNode('hello');
    document.body.appendChild(textNode);
    await new Promise((r) => setTimeout(r, 0));

    expect(pm1).not.toHaveBeenCalled();
    textNode.remove();
  });

  it('handles iframes with no contentWindow gracefully', () => {
    Object.defineProperty(iframe1, 'contentWindow', { value: null, configurable: true });
    cleanup = listenForChildSignals();
    expect(cleanup).toBeInstanceOf(Function);
  });

  it('returns a no-op when getGlobalScope() returns null', () => {
    const spy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(null as any);
    cleanup = listenForChildSignals();
    expect(cleanup).not.toThrow();
    const pm1 = (iframe1.contentWindow as any).postMessage as jest.Mock;
    expect(pm1).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('listenForParentSignals', () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  function dispatchMessage(source: Window, data: unknown, origin = '') {
    const event = new MessageEvent('message', { data, source, origin });
    window.dispatchEvent(event);
  }

  const parentOrigin = 'https://parent.example:8443';
  const start = { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' };
  const stop = { ...start, action: 'stop' };

  it('accepts only the direct parent and its exact HTTP(S) origin for both signals', () => {
    jest.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    const onStart = jest.fn();
    const onStop = jest.fn();
    cleanup = listenForParentSignals({
      onStart,
      onStop,
      allowedParentOrigins: [
        'https://other.example',
        parentOrigin,
        '*',
        'https://',
        'https://*.example',
        'null',
        'ftp://parent.example',
        parentOrigin + '/',
      ],
    });
    dispatchMessage({} as Window, start, parentOrigin);
    for (const origin of [
      'http://parent.example:8443',
      'https://parent.example',
      '*',
      'https://',
      'https://*.example',
      'null',
      'ftp://parent.example',
      parentOrigin + '/',
    ]) {
      dispatchMessage(window.parent, { ...start, origin: parentOrigin }, origin);
      dispatchMessage(window.parent, stop, origin);
    }
    expect(onStart).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();
    dispatchMessage(window.parent, start, parentOrigin);
    expect(onStart).toHaveBeenCalledWith(parentOrigin);
    dispatchMessage(window.parent, stop, parentOrigin);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('does not start with an empty list, including when messaging fails', () => {
    jest.spyOn(window.parent, 'postMessage').mockImplementation(() => {
      throw new Error('unavailable');
    });
    const onStart = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop: jest.fn(), allowedParentOrigins: [] });
    dispatchMessage(window.parent, start, parentOrigin);
    expect(onStart).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'requires a matching one-time reply for self-start when coordination is %s',
    (coordinateChildren) => {
      const post = jest.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
      const onStart = jest.fn();
      const onStop = jest.fn();
      const callbacks = {
        allowedParentOrigins: [parentOrigin],
        coordinateChildren,
        startOnSetup: true,
        onStart,
        onStop,
      };
      cleanup = listenForParentSignals(callbacks);
      const { requestId } = post.mock.calls[0][0] as { requestId: string };
      expect(requestId).toBeTruthy();
      expect(post).toHaveBeenCalledWith({ type: start.type, action: 'ready', requestId }, '*');
      const reply = { type: start.type, action: 'confirm', requestId };
      dispatchMessage(window.parent, { ...start, action: 'available' }, parentOrigin);
      expect(post).toHaveBeenCalledTimes(2);
      dispatchMessage(window.parent, reply, 'https://different.example');
      dispatchMessage(window.parent, { ...reply, requestId: 'old' }, parentOrigin);
      if (!coordinateChildren) {
        dispatchMessage(window.parent, start, parentOrigin);
        dispatchMessage(window.parent, stop, parentOrigin);
      }
      expect(onStop).not.toHaveBeenCalled();
      expect(onStart).not.toHaveBeenCalled();
      dispatchMessage(window.parent, reply, parentOrigin);
      dispatchMessage(window.parent, reply, parentOrigin);
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onStart).toHaveBeenCalledWith(parentOrigin);
      cleanup();
      cleanup = listenForParentSignals(callbacks);
      dispatchMessage(window.parent, reply, parentOrigin);
      expect(onStart).toHaveBeenCalledTimes(1);
    },
  );

  it('drops an outstanding manual request on an authorized stop', () => {
    const post = jest.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    const onStart = jest.fn();
    cleanup = listenForParentSignals({
      onStart,
      onStop: jest.fn(),
      startOnSetup: true,
      allowedParentOrigins: [parentOrigin],
    });
    const { requestId } = post.mock.calls[0][0] as { requestId: string };
    dispatchMessage(window.parent, stop, parentOrigin);
    dispatchMessage(window.parent, { ...start, action: 'confirm', requestId }, parentOrigin);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('calls onStart when a start message arrives from window.parent', () => {
    const onStart = jest.fn();
    const onStop = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop });

    dispatchMessage(window.parent, { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' });

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStop).not.toHaveBeenCalled();
  });

  it('announces readiness at setup and on availability even with no parent list', () => {
    const post = jest.spyOn(window.parent, 'postMessage').mockImplementation(() => undefined);
    const onStart = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop: jest.fn() });
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ action: 'ready' }), '*');
    post.mockClear();
    dispatchMessage(window.parent, { ...start, action: 'available' }, parentOrigin);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ action: 'ready' }), '*');
    expect(onStart).not.toHaveBeenCalled();
  });

  it('calls onStop when a stop message arrives from window.parent', () => {
    const onStart = jest.fn();
    const onStop = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop });

    dispatchMessage(window.parent, { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'stop' });

    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('ignores messages from sources other than window.parent', () => {
    const onStart = jest.fn();
    const onStop = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop });

    // Use a source that is explicitly not window.parent (a child iframe, for instance)
    const foreignSource = {} as Window;
    dispatchMessage(foreignSource, { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' });

    expect(onStart).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();
  });

  it('ignores messages with wrong type', () => {
    const onStart = jest.fn();
    const onStop = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop });

    dispatchMessage(window.parent, { type: 'some-other-type', action: 'start' });

    expect(onStart).not.toHaveBeenCalled();
  });

  it('ignores messages with null data', () => {
    const onStart = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop: jest.fn() });

    dispatchMessage(window.parent, null);

    expect(onStart).not.toHaveBeenCalled();
  });

  it('removes the event listener after cleanup', () => {
    const onStart = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop: jest.fn() });
    cleanup();

    dispatchMessage(window.parent, { type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action: 'start' });

    expect(onStart).not.toHaveBeenCalled();
  });

  it.each([true, false])('leaves capture paused when parent access throws (coordination: %s)', (coordinateChildren) => {
    const addEventListener = jest.fn();
    const scope = {
      addEventListener,
      get parent(): Window {
        throw new DOMException('Unavailable', 'SecurityError');
      },
    };
    const spy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(scope as unknown as typeof globalThis);
    const onStart = jest.fn();
    try {
      cleanup = listenForParentSignals({
        allowedParentOrigins: [parentOrigin],
        coordinateChildren,
        startOnSetup: true,
        onStart,
        onStop: jest.fn(),
      });
      expect(addEventListener).not.toHaveBeenCalled();
      expect(onStart).not.toHaveBeenCalled();
      expect(cleanup).not.toThrow();
    } finally {
      spy.mockRestore();
    }
  });

  it('returns a no-op cleanup when getGlobalScope() returns null', () => {
    const spy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(null as any);
    const onStart = jest.fn();
    cleanup = listenForParentSignals({ onStart, onStop: jest.fn() });
    expect(() => cleanup()).not.toThrow();
    expect(onStart).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
