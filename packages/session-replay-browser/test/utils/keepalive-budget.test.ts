import { MAX_KEEPALIVE_BYTES } from '../../src/constants';
import {
  getInFlightKeepaliveBytes,
  isKeepaliveRejection,
  reserveKeepaliveBudget,
  sendWithKeepaliveBudget,
} from '../../src/utils/keepalive-budget';

const KB = 1024;

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const failedToFetch = () => new TypeError('Failed to fetch');

describe('sendWithKeepaliveBudget', () => {
  afterEach(() => {
    // Every test must leave the module-level budget fully released.
    if (getInFlightKeepaliveBytes() !== 0) {
      throw new Error(`keepalive budget leaked: ${getInFlightKeepaliveBytes()} bytes still reserved`);
    }
  });

  test('releases the budget when send throws synchronously', async () => {
    const error = new Error('sync');
    await expect(
      sendWithKeepaliveBudget(30 * KB, () => {
        throw error;
      }),
    ).rejects.toBe(error);
  });

  test('reserveKeepaliveBudget release is idempotent', () => {
    const release = reserveKeepaliveBudget(30 * KB);
    expect(release).not.toBeNull();
    expect(getInFlightKeepaliveBytes()).toBe(30 * KB);
    release?.();
    release?.();
    expect(getInFlightKeepaliveBytes()).toBe(0);
  });

  test('reserveKeepaliveBudget returns null when the request does not fit', () => {
    const release = reserveKeepaliveBudget(40 * KB);
    expect(reserveKeepaliveBudget(30 * KB)).toBeNull();
    release?.();
  });

  test('isKeepaliveRejection only matches TypeError', () => {
    expect(isKeepaliveRejection(new TypeError('Failed to fetch'))).toBe(true);
    expect(isKeepaliveRejection(new Error('x'))).toBe(false);
    expect(isKeepaliveRejection(null)).toBe(false);
  });

  test('uses keepalive for a payload that fits and releases the budget when it settles', async () => {
    const send = jest.fn().mockResolvedValue('ok');
    await expect(sendWithKeepaliveBudget(30 * KB, send)).resolves.toBe('ok');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(true);
  });

  test('skips keepalive for a payload larger than the budget', async () => {
    const send = jest.fn().mockResolvedValue('ok');
    await sendWithKeepaliveBudget(MAX_KEEPALIVE_BYTES + 1, send);
    expect(send).toHaveBeenCalledWith(false);
  });

  test('skips keepalive when in-flight keepalive requests would push the total over the budget', async () => {
    const first = deferred<string>();
    const firstSend = jest.fn().mockReturnValue(first.promise);
    const secondSend = jest.fn().mockResolvedValue('second');

    const firstCall = sendWithKeepaliveBudget(40 * KB, firstSend);
    expect(getInFlightKeepaliveBytes()).toBe(40 * KB);

    await sendWithKeepaliveBudget(30 * KB, secondSend);
    expect(firstSend).toHaveBeenCalledWith(true);
    expect(secondSend).toHaveBeenCalledWith(false);

    first.resolve('first');
    await firstCall;
  });

  test('uses keepalive again once the earlier request has settled', async () => {
    const first = deferred<string>();
    const firstCall = sendWithKeepaliveBudget(40 * KB, () => first.promise);
    first.resolve('first');
    await firstCall;

    const send = jest.fn().mockResolvedValue('ok');
    await sendWithKeepaliveBudget(40 * KB, send);
    expect(send).toHaveBeenCalledWith(true);
  });

  test('resends without keepalive when the browser rejects the keepalive request', async () => {
    const send = jest.fn().mockRejectedValueOnce(failedToFetch()).mockResolvedValueOnce('ok');
    await expect(sendWithKeepaliveBudget(30 * KB, send)).resolves.toBe('ok');
    expect(send.mock.calls).toEqual([[true], [false]]);
  });

  test('releases the budget before the fallback request', async () => {
    let inFlightDuringFallback = -1;
    const send = jest
      .fn()
      .mockRejectedValueOnce(failedToFetch())
      .mockImplementationOnce(() => {
        inFlightDuringFallback = getInFlightKeepaliveBytes();
        return Promise.resolve('ok');
      });
    await sendWithKeepaliveBudget(30 * KB, send);
    expect(inFlightDuringFallback).toBe(0);
  });

  test('propagates the error when the fallback request also fails', async () => {
    const send = jest.fn().mockRejectedValue(failedToFetch());
    await expect(sendWithKeepaliveBudget(30 * KB, send)).rejects.toThrow('Failed to fetch');
    expect(send).toHaveBeenCalledTimes(2);
  });

  test('does not resend on an AbortError (send timeout)', async () => {
    const abortError = new Error('aborted');
    abortError.name = 'AbortError';
    const send = jest.fn().mockRejectedValue(abortError);
    await expect(sendWithKeepaliveBudget(30 * KB, send)).rejects.toBe(abortError);
    expect(send).toHaveBeenCalledTimes(1);
  });

  test('does not resend when a request without keepalive fails', async () => {
    const send = jest.fn().mockRejectedValue(failedToFetch());
    await expect(sendWithKeepaliveBudget(MAX_KEEPALIVE_BYTES + 1, send)).rejects.toThrow('Failed to fetch');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
