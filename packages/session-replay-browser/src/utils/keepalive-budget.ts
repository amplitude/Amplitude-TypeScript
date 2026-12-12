import { MAX_KEEPALIVE_BYTES } from '../constants';

// The Fetch spec caps the *sum* of in-flight keepalive request bodies per fetch group (a
// document, or a worker) at 64 KiB. A keepalive request that would push the total over the cap
// is rejected with a network error (TypeError: Failed to fetch) before it is sent. Checking
// each payload against 64 KiB on its own is therefore not enough: a few medium-sized uploads
// in flight at the same time (e.g. a page that re-renders a large table several times a
// second) exceed the shared budget and the later ones are rejected.
//
// Module-level on purpose: the browser budget is per realm, and so is this counter (the main
// thread and each worker bundle get their own copy).
let inFlightKeepaliveBytes = 0;

/**
 * Reserves `bodySize` bytes of this realm's keepalive budget. Returns a release function when the
 * request fits (send it with `keepalive: true` and call release once it settles), or null when it
 * doesn't (send it without keepalive). Release is idempotent.
 */
export const reserveKeepaliveBudget = (bodySize: number): (() => void) | null => {
  if (bodySize > MAX_KEEPALIVE_BYTES || inFlightKeepaliveBytes + bodySize > MAX_KEEPALIVE_BYTES) {
    return null;
  }
  inFlightKeepaliveBytes += bodySize;
  let released = false;
  return () => {
    if (!released) {
      released = true;
      inFlightKeepaliveBytes -= bodySize;
    }
  };
};

/**
 * Our own accounting can't see keepalive bodies queued by other code on the page (the analytics
 * SDK, sendBeacon, customer code), so the browser can still reject a keepalive request we thought
 * would fit. The browser reports that as a TypeError; callers resend once without keepalive.
 */
export const isKeepaliveRejection = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'TypeError';

/**
 * Sends with keepalive when the request fits in the remaining budget, without it otherwise, and
 * resends once without keepalive if the browser rejects the keepalive attempt.
 */
export const sendWithKeepaliveBudget = async <T>(
  bodySize: number,
  send: (keepalive: boolean) => Promise<T>,
): Promise<T> => {
  const release = reserveKeepaliveBudget(bodySize);
  if (!release) {
    return send(false);
  }
  try {
    return await send(true);
  } catch (e) {
    release();
    if (!isKeepaliveRejection(e)) {
      throw e;
    }
    return await send(false);
  } finally {
    release();
  }
};

/** Bytes currently reserved by in-flight keepalive requests in this realm. Exposed for tests. */
export const getInFlightKeepaliveBytes = (): number => inFlightKeepaliveBytes;
