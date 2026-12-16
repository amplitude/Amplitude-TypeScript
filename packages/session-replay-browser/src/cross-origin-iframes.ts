import { getGlobalScope, UUID } from '@amplitude/analytics-core';
import { CROSS_ORIGIN_IFRAME_MESSAGE_TYPE } from './constants';

export function isInIframe(): boolean {
  try {
    const globalScope = getGlobalScope() as Window | undefined;
    if (!globalScope) {
      return false;
    }
    return globalScope.parent !== globalScope;
  } catch {
    // SecurityError accessing window.parent in some sandboxed environments
    return true;
  }
}

type IframeMessage = {
  type: typeof CROSS_ORIGIN_IFRAME_MESSAGE_TYPE;
  action: 'start' | 'stop' | 'available' | 'ready' | 'confirm';
  requestId?: string;
};

function isAllowedOrigin(origin: string, origins?: readonly string[]): boolean {
  try {
    return (
      /^https?:\/\//.test(origin) &&
      !origin.includes('*') &&
      new URL(origin).origin === origin &&
      (origins === undefined || (Array.isArray(origins) && origins.includes(origin)))
    );
  } catch {
    return false;
  }
}

// Only control signals, never recorder data, use this channel.
function signal(target: Window | null, action: IframeMessage['action'], origin = '*', requestId?: string) {
  try {
    target?.postMessage({ type: CROSS_ORIGIN_IFRAME_MESSAGE_TYPE, action, requestId }, origin);
  } catch {
    // Sandboxed documents may not allow messaging. Leave capture paused.
  }
}

function signalChildren(action: IframeMessage['action']) {
  document.querySelectorAll('iframe').forEach((frame) => signal(frame.contentWindow, action));
}

function listen(scope: Window, receive: (data: IframeMessage, source: MessageEventSource, origin: string) => void) {
  function handler({ data, source, origin }: MessageEvent<IframeMessage>) {
    if (source && data?.type === CROSS_ORIGIN_IFRAME_MESSAGE_TYPE) receive(data, source, origin);
  }
  scope.addEventListener('message', handler);
  return () => scope.removeEventListener('message', handler);
}

/**
 * Manages the parent side of cross-origin iframe recording coordination.
 *
 * When the parent starts recording, it sends a start signal to all current child
 * iframes and captures load events from later iframe navigations.
 */
export function listenForChildSignals(coordinateChildren = true, allowedChildOrigins?: readonly string[]) {
  const globalScope = getGlobalScope() as Window | undefined;
  if (!globalScope) {
    return () => undefined;
  }
  // Children can initialize after the load signal. Answer a data-free readiness
  // message even when the application manages start/stop itself.
  const remove = listen(globalScope, ({ action, requestId }, source, origin) => {
    if (action !== 'ready' || !isAllowedOrigin(origin, allowedChildOrigins)) return;
    const frame = Array.from(document.querySelectorAll('iframe')).find((f) => f.contentWindow === source);
    if (!frame) return;
    if (typeof requestId === 'string') {
      signal(frame.contentWindow, 'confirm', origin, requestId);
    } else if (coordinateChildren) {
      signal(frame.contentWindow, 'start', origin);
    }
  });
  // load doesn't bubble. Capture it once for all connected frames, including
  // those inserted inside a container, without retaining removed elements.
  const onLoad = ({ target }: Event) => {
    if (target instanceof HTMLIFrameElement) {
      signal(target.contentWindow, 'start');
    }
  };
  if (coordinateChildren) document.addEventListener('load', onLoad, true);
  signalChildren(coordinateChildren ? 'start' : 'available');
  return () => {
    remove();
    if (coordinateChildren) {
      document.removeEventListener('load', onLoad, true);
      signalChildren('stop');
    }
  };
}

/**
 * Listens for start/stop signals from the parent page and invokes the provided
 * callbacks. Only messages from `window.parent` are accepted.
 *
 * Returns a cleanup function that removes the message listener.
 */
export function listenForParentSignals(callbacks: {
  allowedParentOrigins?: readonly string[];
  coordinateChildren?: boolean;
  startOnSetup?: boolean;
  onStart: (parentTargetOrigin?: string) => void;
  onStop: () => void;
}): () => void {
  const globalScope = getGlobalScope() as Window | undefined;
  if (!globalScope) {
    return () => undefined;
  }

  const parentFrame = globalScope.parent;
  const { allowedParentOrigins, coordinateChildren = true } = callbacks;
  // Scope a self-start to this listener. A late reply after stop/re-init is not
  // authorization for a later request, even from the same WindowProxy.
  let requestId = callbacks.startOnSetup ? UUID() : undefined;
  const ready = () => signal(parentFrame, 'ready', '*', requestId);

  const remove = listen(globalScope, ({ action, requestId: reply }, source, origin) => {
    // Only accept messages from the direct parent frame.
    if (
      source !== parentFrame ||
      (allowedParentOrigins !== undefined && !isAllowedOrigin(origin, allowedParentOrigins))
    )
      return;
    if (requestId && (action === 'available' || (!coordinateChildren && action === 'start'))) {
      ready();
    } else if (
      (coordinateChildren && action === 'start') ||
      (requestId && action === 'confirm' && reply === requestId)
    ) {
      requestId = undefined;
      callbacks.onStart(allowedParentOrigins === undefined ? undefined : origin);
    } else if (coordinateChildren && action === 'stop') {
      requestId = undefined;
      callbacks.onStop();
    }
  });

  if (allowedParentOrigins !== undefined) ready();
  return remove;
}
