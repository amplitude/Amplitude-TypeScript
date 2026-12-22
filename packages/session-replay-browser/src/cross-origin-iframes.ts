import { getGlobalScope, UUID } from '@amplitude/analytics-core';
import { CROSS_ORIGIN_IFRAME_MESSAGE_TYPE } from './constants';

function parentWindow(scope: Window) {
  try {
    return scope.parent;
  } catch {
    // Treat an inaccessible parent as a frame, but leave capture paused.
    return null;
  }
}

export function isInIframe(): boolean {
  const scope = getGlobalScope() as Window | undefined;
  return !!scope && parentWindow(scope) !== scope;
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

function childWindow(frame: HTMLIFrameElement) {
  try {
    return frame.contentWindow;
  } catch {
    // A sandboxed frame must not interrupt coordination with its siblings.
    return null;
  }
}

const children = () => Array.from(document.querySelectorAll('iframe'), childWindow);
const signalChildren = (action: IframeMessage['action']) => children().forEach((child) => signal(child, action));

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
 * With a child list, announce availability only. A start requires a ready
 * message from a listed, direct child and targets its exact origin.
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
    const frame = children().find((child) => child === source);
    if (!frame) return;
    if (typeof requestId === 'string') {
      signal(frame, 'confirm', origin, requestId);
    } else if (coordinateChildren) {
      signal(frame, 'start', origin);
    }
  });
  const initial = coordinateChildren && allowedChildOrigins === undefined ? 'start' : 'available';
  signalChildren(initial);
  if (!coordinateChildren) return remove;
  // load doesn't bubble. Capture it once for all connected frames, including
  // those inserted inside a container, without retaining removed elements.
  const onLoad = ({ target }: Event) => {
    if (target instanceof HTMLIFrameElement) {
      signal(childWindow(target), initial);
    }
  };
  document.addEventListener('load', onLoad, true);
  return () => {
    remove();
    document.removeEventListener('load', onLoad, true);
    signalChildren('stop');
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
  const parentFrame = globalScope && parentWindow(globalScope);
  if (!parentFrame) {
    return () => undefined;
  }

  const { allowedParentOrigins, coordinateChildren = true, startOnSetup } = callbacks;
  const checkParent = allowedParentOrigins !== undefined;
  // Scope a self-start to this listener. A late reply after stop/re-init is not
  // authorization for a later request, even from the same WindowProxy.
  let requestId = startOnSetup && checkParent ? UUID() : undefined;
  const ready = () => signal(parentFrame, 'ready', '*', requestId);

  const remove = listen(globalScope, ({ action, requestId: reply }, source, origin) => {
    // Only accept messages from the direct parent frame.
    if (source !== parentFrame || (checkParent && !isAllowedOrigin(origin, allowedParentOrigins))) return;
    if (action === 'available' || (requestId && !coordinateChildren && action === 'start')) {
      ready();
    } else if (
      (coordinateChildren && action === 'start') ||
      (requestId && action === 'confirm' && reply === requestId)
    ) {
      requestId = undefined;
      callbacks.onStart(checkParent ? origin : undefined);
    } else if (coordinateChildren && action === 'stop') {
      requestId = undefined;
      callbacks.onStop();
    }
  });

  // Late children need a start or confirmation, except when already starting
  // locally. Asking for a second start would restart the recorder.
  if (!startOnSetup || checkParent) ready();
  return remove;
}
