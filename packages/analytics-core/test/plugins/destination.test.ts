import { Destination, getResponseBodyString, Context } from '../../src/plugins/destination';
import { IConfig } from '../../src/types/config/core-config';
import { ILogger } from '../../src/logger';
import { Payload } from '../../src/types/payload';
import { Status } from '../../src/types/status';
import { Response } from '../../src/types/response';
import { API_KEY, useDefaultConfig } from '../helpers/default';
import {
  INVALID_API_KEY,
  MAX_RETRIES_EXCEEDED_MESSAGE,
  MISSING_API_KEY_MESSAGE,
  SUCCESS_MESSAGE,
  UNEXPECTED_ERROR_MESSAGE,
} from '../../src/types/messages';
import { uuidPattern } from '../helpers/util';
import { BaseTransport, DiagnosticsClient, RequestMetadata } from '../../src';
import { TrackEvent } from '../../src/types/event/event';
import { Delay } from '../../src/types/event/base-event';
import { AMPLITUDE_SERVER_URL } from '../../src/types/constants';

const jsons = (obj: any) => JSON.stringify(obj, null, 2);

const getMockLogger = (): ILogger => ({
  log: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  enable: jest.fn(),
  disable: jest.fn(),
});

describe('destination', () => {
  describe('constructor', () => {
    test('should pass diagnostics client to destination', () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const destination = new Destination({ diagnosticsClient });
      expect(destination.diagnosticsClient).toBe(diagnosticsClient);
    });
  });

  describe('setup', () => {
    test('should setup plugin', async () => {
      const destination = new Destination();
      const config = useDefaultConfig();
      config.serverUrl = 'url';
      config.flushMaxRetries = 0;
      config.flushQueueSize = 0;
      config.flushIntervalMillis = 0;
      await destination.setup(config);
      expect(destination.config.transportProvider).toBeDefined();
      expect(destination.config.serverUrl).toBe('url');
      expect(destination.config.flushMaxRetries).toBe(0);
      expect(destination.config.flushQueueSize).toBe(0);
      expect(destination.config.flushIntervalMillis).toBe(0);
    });

    test('should read from storage', async () => {
      const destination = new Destination();
      const config = useDefaultConfig();
      const event = {
        event_type: 'hello',
      };
      config.storageProvider = {
        isEnabled: async () => true,
        get: async () => undefined,
        set: async () => undefined,
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      const get = jest.spyOn(config.storageProvider, 'get').mockResolvedValueOnce([event]);
      const execute = jest.spyOn(destination, 'execute').mockReturnValueOnce(
        Promise.resolve({
          event,
          message: Status.Success,
          code: 200,
        }),
      );
      await destination.setup(config);
      expect(get).toHaveBeenCalledTimes(1);
      expect(execute).toHaveBeenCalledTimes(1);
    });

    test('should save the queue once when restoring unsent events', async () => {
      const destination = new Destination();
      const config = useDefaultConfig();
      const events = Array.from({ length: 100 }, (_, i) => ({ event_type: `event_${i}`, insert_id: `id_${i}` }));
      const set = jest.fn().mockResolvedValue(undefined);
      config.storageProvider = {
        isEnabled: async () => true,
        get: async () => events,
        set,
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      await destination.setup(config);
      expect(set).toHaveBeenCalledTimes(1);
      expect(set).toHaveBeenCalledWith(destination.storageKey, events);
      expect(destination.queue).toHaveLength(100);
    });

    test('should save again for events executed after restoring unsent events', async () => {
      const destination = new Destination();
      const config = useDefaultConfig();
      const set = jest.fn().mockResolvedValue(undefined);
      config.storageProvider = {
        isEnabled: async () => true,
        get: async () => [{ event_type: 'restored', insert_id: 'restored_id' }],
        set,
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      await destination.setup(config);
      set.mockClear();
      void destination.execute({ event_type: 'new' });
      expect(set).toHaveBeenCalledTimes(1);
      expect(set.mock.calls[0][1]).toHaveLength(2);
    });

    test('should be ok with undefined storage', async () => {
      const destination = new Destination();
      const config = useDefaultConfig();
      config.storageProvider = undefined;
      const execute = jest.spyOn(destination, 'execute');
      await destination.setup(config);
      expect(execute).toHaveBeenCalledTimes(0);
    });
  });

  describe('execute', () => {
    test.each([180_000, undefined])('strips delayed user properties before delivery (timeout=%s)', (timeout) => {
      const destination = new Destination();
      destination.config = useDefaultConfig();
      jest.spyOn(destination, 'schedule').mockImplementation(jest.fn);
      jest.spyOn(destination, 'saveEvents').mockImplementation(jest.fn);
      const event = {
        event_type: 'page',
        user_properties: { $set: { plan: 'old' }, $unset: { obsolete: '-' } },
        delay: { id: 'group', timeout },
      };
      void destination.execute(event);
      expect(destination.queue[0].event).not.toHaveProperty('user_properties');
    });

    test('preserves user properties on ordinary identify events', () => {
      const destination = new Destination();
      destination.config = useDefaultConfig();
      jest.spyOn(destination, 'schedule').mockImplementation(jest.fn);
      jest.spyOn(destination, 'saveEvents').mockImplementation(jest.fn);
      const userProperties = { $set: { plan: 'new' } };
      void destination.execute({ event_type: '$identify', user_properties: userProperties });
      expect(destination.queue[0].event.user_properties).toEqual(userProperties);
    });

    test('should execute plugin', async () => {
      const uuid: string = expect.stringMatching(uuidPattern) as string;
      const destination = new Destination();
      destination.config = useDefaultConfig();
      const event = {
        event_type: 'event_type',
      };
      const expectedEvent = {
        event_type: 'event_type',
        insert_id: uuid,
      };
      const schedule = jest.spyOn(destination, 'schedule').mockImplementation(jest.fn);
      const saveEvents = jest.spyOn(destination, 'saveEvents').mockImplementation(jest.fn);

      void destination.execute(event);

      expect(destination.queue.length).toBe(1);
      expect(destination.queue[0].event).toEqual(expectedEvent);
      expect(schedule).toHaveBeenCalledTimes(1);
      expect(saveEvents).toHaveBeenCalledTimes(1);
    });

    describe('stale delayed events', () => {
      let destination: Destination;
      const delayId = 'delay-123';
      const event1 = {
        event_type: 'before',
        insert_id: '123',
        delay: { id: delayId },
      };
      const event2 = {
        event_type: 'after',
        insert_id: '123',
        delay: { id: delayId },
      };

      beforeEach(() => {
        jest.useFakeTimers();
        destination = new Destination();
        destination.config = useDefaultConfig();
      });

      afterEach(() => {
        jest.useRealTimers();
      });

      test('should be removed from queue and resolved as "stale" if event is not in flight', async () => {
        const staleResult = destination.execute(event1);
        void destination.execute(event2);

        expect(destination.queue.length).toBe(1);
        expect(destination.queue[0].event).toEqual(event2);

        await expect(staleResult).resolves.toEqual({
          event: event1,
          code: 0,
          message: 'Stale event overwritten',
        });
      });

      test('should not return "stale" result if the event is in flight', async () => {
        let resolveSend!: (value: Response) => void;
        const sendPromise = new Promise<Response>((resolve) => {
          resolveSend = resolve;
        });
        destination.config = {
          ...useDefaultConfig(),
          transportProvider: {
            send: jest.fn().mockReturnValue(sendPromise),
          },
        };

        const staleResult = destination.execute(event1);
        void destination.flush(true);
        void destination.execute(event2);
        // doesn't remove the event from the queue because it is in flight
        expect(destination.queue).toHaveLength(2);

        resolveSend({
          status: Status.Success,
          statusCode: 200,
          body: {
            eventsIngested: 1,
            payloadSizeBytes: 1,
            serverUploadTime: 1,
          },
        });

        await expect(staleResult).resolves.toEqual({
          event: event1,
          code: 200,
          message: SUCCESS_MESSAGE,
        });
      });

      test('should retain replacement event after in-flight predecessor completes', async () => {
        let resolveSend!: (value: Response) => void;
        const sendPromise = new Promise<Response>((resolve) => {
          resolveSend = resolve;
        });
        const successResponse = {
          status: Status.Success,
          statusCode: 200,
          body: {
            eventsIngested: 1,
            payloadSizeBytes: 1,
            serverUploadTime: 1,
          },
        } as Response;
        const send = jest.fn().mockReturnValueOnce(sendPromise).mockResolvedValueOnce(successResponse);
        destination.config = {
          ...useDefaultConfig(),
          transportProvider: { send },
        };

        const staleResult = destination.execute(event1);
        const flushPromise = destination.flush(true);
        const replacementResult = destination.execute(event2);

        expect(destination.queue).toHaveLength(2);

        resolveSend(successResponse);

        await staleResult;
        await flushPromise;

        // removeEvents must not drop the replacement when fulfilling the in-flight send by insert_id
        expect(destination.queue).toHaveLength(1);
        expect(destination.queue[0].event).toEqual(event2);

        await destination.flush(true);

        await expect(replacementResult).resolves.toEqual({
          event: event2,
          code: 200,
          message: SUCCESS_MESSAGE,
        });
        expect(send).toHaveBeenCalledTimes(2);
      });

      test('should not mark a shared in-flight delay object with skipRemoval', async () => {
        const delay: Delay = { id: delayId };
        const predecessor = {
          event_type: 'before',
          insert_id: '123',
          delay,
        };
        const replacement = {
          event_type: 'after',
          insert_id: '123',
          delay,
        };
        let resolveSend!: (value: Response) => void;
        const sendPromise = new Promise<Response>((resolve) => {
          resolveSend = resolve;
        });
        const successResponse = {
          status: Status.Success,
          statusCode: 200,
          body: {
            eventsIngested: 1,
            payloadSizeBytes: 1,
            serverUploadTime: 1,
          },
        } as Response;
        const send = jest.fn().mockReturnValueOnce(sendPromise).mockResolvedValueOnce(successResponse);
        destination.config = {
          ...useDefaultConfig(),
          transportProvider: { send },
        };

        const predecessorResult = destination.execute(predecessor);
        const flushPromise = destination.flush(true);
        const replacementResult = destination.execute(replacement);

        expect(destination.queue).toHaveLength(2);
        expect(predecessor.delay.skipRemoval).toBeUndefined();
        expect(replacement.delay).not.toBe(delay);
        expect(replacement.delay.skipRemoval).toBe(true);

        resolveSend(successResponse);
        await predecessorResult;
        await flushPromise;

        expect(destination.queue).toHaveLength(1);
        expect(destination.queue[0].event).toBe(replacement);

        await destination.flush(true);

        await expect(replacementResult).resolves.toEqual({
          event: replacement,
          code: 200,
          message: SUCCESS_MESSAGE,
        });
        expect(send).toHaveBeenCalledTimes(2);
        expect(send.mock.calls[1][1].instant_events).toHaveLength(1);
      });

      test('should keep only the latest replacement while a predecessor is in flight', async () => {
        const event3 = {
          event_type: 'after-after',
          insert_id: '123',
          delay: { id: delayId },
        };
        let resolveSend!: (value: Response) => void;
        const sendPromise = new Promise<Response>((resolve) => {
          resolveSend = resolve;
        });
        const successResponse = {
          status: Status.Success,
          statusCode: 200,
          body: {
            eventsIngested: 1,
            payloadSizeBytes: 1,
            serverUploadTime: 1,
          },
        } as Response;
        const send = jest.fn().mockReturnValueOnce(sendPromise).mockResolvedValueOnce(successResponse);
        destination.config = {
          ...useDefaultConfig(),
          transportProvider: { send },
        };

        const predecessorResult = destination.execute(event1);
        const flushPromise = destination.flush(true);
        const firstReplacementResult = destination.execute(event2);
        const secondReplacementResult = destination.execute(event3);

        expect(destination.queue).toHaveLength(2);
        expect(destination.queue.map((context) => context.event)).toEqual([event1, event3]);
        await expect(firstReplacementResult).resolves.toEqual({
          event: event2,
          code: 0,
          message: 'Stale event overwritten',
        });

        resolveSend(successResponse);
        await predecessorResult;
        await flushPromise;

        expect(destination.queue).toHaveLength(1);
        expect(destination.queue[0].event).toEqual(event3);

        await destination.flush(true);

        await expect(secondReplacementResult).resolves.toEqual({
          event: event3,
          code: 200,
          message: SUCCESS_MESSAGE,
        });
        expect(send).toHaveBeenCalledTimes(2);
        expect(send.mock.calls[1][1].instant_events).toHaveLength(1);
      });

      test('should retain skipRemoval when a parallel regular flush completes first', async () => {
        let resolveDelayedSend!: (value: Response) => void;
        const delayedSendPromise = new Promise<Response>((resolve) => {
          resolveDelayedSend = resolve;
        });
        const successResponse = {
          status: Status.Success,
          statusCode: 200,
          body: {
            eventsIngested: 1,
            payloadSizeBytes: 1,
            serverUploadTime: 1,
          },
        } as Response;
        const regularEvent = { event_type: 'regular', insert_id: 'regular-1' };
        const send = jest
          .fn()
          // first flush: delayed predecessor + regular event in parallel
          .mockReturnValueOnce(delayedSendPromise)
          .mockResolvedValueOnce(successResponse)
          // second flush: replacement delayed event
          .mockResolvedValueOnce(successResponse);
        destination.config = {
          ...useDefaultConfig(),
          transportProvider: { send },
        };

        const predecessorResult = destination.execute(event1);
        const regularResult = destination.execute(regularEvent);
        const flushPromise = destination.flush(true);
        const replacementResult = destination.execute(event2);

        expect(destination.queue).toHaveLength(3);
        expect(destination.queue[2].event.delay?.skipRemoval).toBe(true);

        // Regular batch completes while delayed predecessor is still in flight.
        // removeEvents must not clear skipRemoval on the unrelated replacement.
        await regularResult;
        expect(destination.queue).toHaveLength(2);
        expect(destination.queue.find((c) => c.event === event2)?.event.delay?.skipRemoval).toBe(true);

        resolveDelayedSend(successResponse);
        await predecessorResult;
        await flushPromise;

        expect(destination.queue).toHaveLength(1);
        expect(destination.queue[0].event).toEqual(event2);

        await destination.flush(true);

        await expect(replacementResult).resolves.toEqual({
          event: event2,
          code: 200,
          message: SUCCESS_MESSAGE,
        });
        expect(send).toHaveBeenCalledTimes(3);
      });
    });
  });

  describe('removeEventsExceedFlushMaxRetries', () => {
    test('should remove events exceed flushMaxRetries', async () => {
      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
        flushMaxRetries: 3,
      };
      const fulfillRequest = jest.spyOn(destination, 'fulfillRequest').mockImplementation(jest.fn);
      const list = [
        {
          event: { event_type: 'event_1' },
          attempts: 2,
          callback: () => undefined,
          timeout: 0,
        },
        {
          event: { event_type: 'event_2' },
          attempts: 2,
          callback: () => undefined,
          timeout: 0,
        },
        {
          event: { event_type: 'event_3' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      const result = destination.removeEventsExceedFlushMaxRetries(list);
      expect(fulfillRequest).toHaveBeenCalledTimes(2);
      expect(result.length).toBe(1);
      expect(result[0].event.event_type).toBe('event_3');
    });
  });

  describe('schedule', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('should schedule a flush when no one scheduled', async () => {
      const destination = new Destination();
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      (destination as any).scheduled = null;
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      destination.config = {
        ...destination.config,
        offline: false,
      };
      const flush = jest
        .spyOn(destination, 'flush')
        .mockImplementationOnce(() => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          (destination as any).scheduled = null;
          return Promise.resolve(undefined);
        })
        .mockReturnValueOnce(Promise.resolve(undefined));
      destination.schedule(1000);
      // exhause setTimeout
      jest.runAllTimers();
      expect(flush).toHaveBeenCalledTimes(1);
    });

    test.each([
      [1, 0],
      [3, 1],
    ])('should schedule a flush based on timeout', async (timeout, flushCalledTimes) => {
      const destination = new Destination();
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      destination.scheduleId = setTimeout(() => {}, 2);
      destination.scheduledTimeout = 2;
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      destination.config = {
        ...destination.config,
        offline: false,
      };
      const flush = jest
        .spyOn(destination, 'flush')
        .mockImplementationOnce(() => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          (destination as any).scheduled = null;
          return Promise.resolve(undefined);
        })
        .mockReturnValueOnce(Promise.resolve(undefined));
      destination.schedule(timeout);
      // exhause setTimeout
      jest.runAllTimers();
      expect(flush).toHaveBeenCalledTimes(flushCalledTimes);
    });

    test('should not schedule a flush if offline', async () => {
      const destination = new Destination();
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      (destination as any).scheduled = null;
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      destination.config = {
        ...destination.config,
        offline: true,
      };
      const flush = jest
        .spyOn(destination, 'flush')
        .mockImplementationOnce(() => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          (destination as any).scheduled = null;
          return Promise.resolve(undefined);
        })
        .mockReturnValueOnce(Promise.resolve(undefined));
      destination.schedule(0);
      // exhause first setTimeout
      jest.runAllTimers();
      // wait for next tick to call nested setTimeout
      await Promise.resolve();
      // exhause nested setTimeout
      jest.runAllTimers();
      expect(flush).toHaveBeenCalledTimes(0);
    });
  });

  describe('flush', () => {
    test('should skip flush if offline', async () => {
      const loggerProvider = {
        log: jest.fn(),
        debug: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        enable: jest.fn(),
        disable: jest.fn(),
      };

      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
        offline: true,
        loggerProvider: loggerProvider,
      };
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      const send = jest.spyOn(destination, 'send').mockReturnValueOnce(Promise.resolve());
      await destination.flush();
      expect(send).toHaveBeenCalledTimes(0);
      expect(loggerProvider.debug).toHaveBeenCalledTimes(1);
      expect(loggerProvider.debug).toHaveBeenCalledWith('Skipping flush while offline.');
    });

    test('should skip flush if previous one has not resolved', async () => {
      const loggerProvider = {
        log: jest.fn(),
        debug: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        enable: jest.fn(),
        disable: jest.fn(),
      };

      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
        offline: false,
        loggerProvider: loggerProvider,
      };
      destination.flushId = setTimeout(jest.fn, 1);

      const send = jest.spyOn(destination, 'send').mockReturnValueOnce(Promise.resolve());
      await destination.flush();
      expect(send).toHaveBeenCalledTimes(0);
      expect(loggerProvider.debug).toHaveBeenCalledTimes(1);
      expect(loggerProvider.debug).toHaveBeenCalledWith('Skipping flush because previous flush has not resolved.');
    });

    test('should get batch and call send', async () => {
      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
        flushQueueSize: 1,
      };
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      const send = jest.spyOn(destination, 'send').mockReturnValueOnce(Promise.resolve());
      const result = await destination.flush();
      expect(result).toBe(undefined);
      expect(send).toHaveBeenCalledTimes(1);
    });

    test('should send with queue', async () => {
      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
      };
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        },
      ];
      const send = jest.spyOn(destination, 'send').mockReturnValueOnce(Promise.resolve());
      const result = await destination.flush();
      expect(result).toBe(undefined);
      expect(send).toHaveBeenCalledTimes(1);
    });

    test('should send later', async () => {
      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
      };
      destination.queue = [
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          callback: () => undefined,
          timeout: 1000,
        },
      ];
      const send = jest.spyOn(destination, 'send').mockReturnValueOnce(Promise.resolve());
      const result = await destination.flush();
      expect(destination.queue).toEqual([
        {
          event: { event_type: 'event_type' },
          attempts: 0,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          callback: expect.any(Function),
          timeout: 1000,
        },
      ]);
      expect(result).toBe(undefined);
      expect(send).toHaveBeenCalledTimes(0);
    });

    test('should send batches in order', async () => {
      const destination = new Destination();
      destination.config = {
        ...useDefaultConfig(),
        flushQueueSize: 1,
      };

      const context1 = {
        event: { event_type: 'event_type_1' },
        attempts: 0,
        callback: () => undefined,
        timeout: 0,
      };
      const context2 = {
        event: { event_type: 'event_type_2' },
        attempts: 0,
        callback: () => undefined,
        timeout: 0,
      };
      destination.queue = [context1, context2];

      const resolveOrder: number[] = [];
      const send = jest
        .spyOn(destination, 'send')
        .mockImplementationOnce(
          () =>
            new Promise((resolve) =>
              setTimeout(() => {
                resolveOrder.push(1);
                resolve();
              }, 1000),
            ),
        ) // 1st call resolves in 1 sec
        .mockImplementationOnce(
          () =>
            new Promise((resolve) =>
              setTimeout(() => {
                resolveOrder.push(2);
                resolve();
              }, 500),
            ),
        ); // 2nd call resolves in 0.5 sec

      const result = await destination.flush();

      expect(result).toBe(undefined);
      expect(send).toHaveBeenNthCalledWith(1, [context1], false);
      expect(send).toHaveBeenNthCalledWith(2, [context2], false);
      expect(send).toHaveBeenCalledTimes(2);
      expect(resolveOrder).toEqual([1, 2]);
    });
  });

  describe('send', () => {
    test('should include client upload time', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const event_upload_time = '2023-01-01T12:00:00:000Z';
      Date.prototype.toISOString = jest.fn().mockReturnValueOnce(event_upload_time);

      const transportProvider = {
        send: jest.fn().mockImplementationOnce((_url: string, payload: Payload) => {
          expect(payload.client_upload_time).toBe(event_upload_time);
          return Promise.resolve({
            status: Status.Success,
            statusCode: 200,
            body: {
              eventsIngested: 1,
              payloadSizeBytes: 1,
              serverUploadTime: 1,
            },
          });
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
        minIdLength: 10,
      });
      await destination.send([context]);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 200,
        message: SUCCESS_MESSAGE,
      });
    });

    test('should include request metadata', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const request_metadata = new RequestMetadata();
      request_metadata.recordHistogram('remote_config_fetch_time_API_success', 100);

      const transportProvider = {
        send: jest.fn().mockImplementationOnce((_url: string, payload: Payload) => {
          expect(payload.request_metadata).toBe(request_metadata);
          return Promise.resolve({
            status: Status.Success,
            statusCode: 200,
            body: {
              eventsIngested: 1,
              payloadSizeBytes: 1,
              serverUploadTime: 1,
            },
          });
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
        requestMetadata: request_metadata,
      });
      await destination.send([context]);
      // request metadata should be reset after sending
      expect(destination.config.requestMetadata).toEqual(new RequestMetadata());
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 200,
        message: SUCCESS_MESSAGE,
      });
    });

    test('should include min id length', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce((_url: string, payload: Payload) => {
          expect(payload.options?.min_id_length).toBe(10);
          return Promise.resolve({
            status: Status.Success,
            statusCode: 200,
            body: {
              eventsIngested: 1,
              payloadSizeBytes: 1,
              serverUploadTime: 1,
            },
          });
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
        minIdLength: 10,
      });
      await destination.send([context]);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 200,
        message: SUCCESS_MESSAGE,
      });
    });

    test('should keep compression enabled for default server URL', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = { event_type: 'event_type' };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockResolvedValueOnce({
          status: Status.Success,
          statusCode: 200,
          body: {
            eventsIngested: 1,
            payloadSizeBytes: 1,
            serverUploadTime: 1,
          },
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
        serverUrl: AMPLITUDE_SERVER_URL,
      });

      await destination.send([context]);

      expect(transportProvider.send).toHaveBeenCalledWith(AMPLITUDE_SERVER_URL, expect.any(Object), true);
    });

    test.each([
      [false, false],
      [true, true],
    ])(
      'should use enableRequestBodyCompression for custom server URL (enable=%s)',
      async (enableRequestBodyCompression, expectedShouldCompress) => {
        const destination = new Destination();
        const callback = jest.fn();
        const event = { event_type: 'event_type' };
        const context = {
          attempts: 0,
          callback,
          event,
          timeout: 0,
        };
        const transportProvider = {
          send: jest.fn().mockResolvedValueOnce({
            status: Status.Success,
            statusCode: 200,
            body: {
              eventsIngested: 1,
              payloadSizeBytes: 1,
              serverUploadTime: 1,
            },
          }),
        };
        const customServerUrl = 'https://custom.example.com/2/httpapi';
        await destination.setup({
          ...useDefaultConfig(),
          transportProvider,
          apiKey: API_KEY,
          serverUrl: customServerUrl,
          enableRequestBodyCompression,
        });

        await destination.send([context]);

        expect(transportProvider.send).toHaveBeenCalledWith(
          customServerUrl,
          expect.any(Object),
          expectedShouldCompress,
        );
      },
    );

    test('should not include extra', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
        extra: { 'extra-key': 'extra-value' },
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce((_url: string, payload: Payload) => {
          expect(payload.options?.min_id_length).toBe(10);
          expect(payload.events.some((event) => !!event.extra)).toBeFalsy();
          return Promise.resolve({
            status: Status.Success,
            statusCode: 200,
            body: {
              eventsIngested: 1,
              payloadSizeBytes: 1,
              serverUploadTime: 1,
            },
          });
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
        minIdLength: 10,
      });
      await destination.send([context]);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 200,
        message: SUCCESS_MESSAGE,
      });
    });

    test('should not retry', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce(() => {
          return Promise.resolve({
            status: Status.Failed,
            statusCode: 500,
          });
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
      });
      await destination.send([context], false);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 500,
        message: Status.Failed,
      });
    });

    test('should provide error details', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const body = {
        error: 'Request missing required field',
        missingField: 'user_id',
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce(() => {
          return Promise.resolve({
            status: Status.Invalid,
            statusCode: 400,
            body,
          });
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
      });
      await destination.send([context], false);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 400,
        message: `${Status.Invalid}: ${jsons(body)}`,
      });
    });

    test('should handle no api key', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const event = {
        event_type: 'event_type',
      };
      const context = {
        attempts: 0,
        callback,
        event,
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce(() => {
          throw new Error();
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: '',
      });
      await destination.send([context]);
      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 400,
        message: MISSING_API_KEY_MESSAGE,
      });
    });

    test('should not drop data on unexpected error', async () => {
      const destination = new Destination();
      const callback = jest.fn();
      const context = {
        attempts: 0,
        callback,
        event: {
          event_type: 'event_type',
        },
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce(() => {
          throw new Error();
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
      });
      await destination.send([context]);
      // We should not fulfill request when the request fails with an unknown error. This should be retried
      expect(callback).toHaveBeenCalledTimes(0);
    });

    test('should record diagnostics event when send throws an error', async () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const recordEventSpy = jest.spyOn(diagnosticsClient, 'recordEvent');

      const destination = new Destination({ diagnosticsClient });
      const transportProvider = {
        send: jest.fn().mockImplementationOnce(() => {
          throw new Error('Network error');
        }),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
      });

      const event1 = { event_type: 'event1', user_id: 'user1' };
      const event2 = { event_type: 'event2', user_id: 'user2' };

      const contexts: Context[] = [
        { event: event1, attempts: 0, callback: jest.fn(), timeout: 0 },
        { event: event2, attempts: 0, callback: jest.fn(), timeout: 0 },
      ];

      // Call send which should catch the error and record diagnostics
      await destination.send(contexts);

      // Verify diagnostics recordEvent was called with the expected parameters
      expect(recordEventSpy).toHaveBeenCalledWith('analytics.events.unsuccessful.from.catch.error', {
        events: ['event1', 'event2'],
        message: 'Network error',
        stack_trace: expect.any(Array),
      });

      // Verify stack_trace is an array of strings
      const recordEventCall = recordEventSpy.mock.calls[0];
      expect(Array.isArray(recordEventCall[1].stack_trace)).toBe(true);
      expect(recordEventCall[1].stack_trace.length).toBeGreaterThan(0);
    });
  });

  describe('handleResponse', () => {
    test('should record diagnostics event for 408 timeout from load balancer', () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const recordEventSpy = jest.spyOn(diagnosticsClient, 'recordEvent');

      const destination = new Destination({ diagnosticsClient });
      destination.config = useDefaultConfig();

      const event1 = { event_type: 'event1', user_id: 'user1' };
      const event2 = { event_type: 'event2', user_id: 'user2' };

      const contexts: Context[] = [
        { event: event1, attempts: 0, callback: jest.fn(), timeout: 0 },
        { event: event2, attempts: 0, callback: jest.fn(), timeout: 0 },
      ];

      const response: Response = {
        status: Status.Timeout,
        statusCode: 408,
      };

      // Call handleResponse with a 408 timeout response
      destination.handleResponse(response, contexts);

      // Verify diagnostics recordEvent was called with the expected parameters
      expect(recordEventSpy).toHaveBeenCalledWith('analytics.events.unsuccessful', {
        events: ['event1', 'event2'],
        code: 408,
        status: Status.Timeout,
        body: '',
        stack_trace: expect.any(Array),
      });

      // Verify stack_trace is an array of strings
      const recordEventCall = recordEventSpy.mock.calls[0];
      expect(Array.isArray(recordEventCall[1].stack_trace)).toBe(true);
      expect(recordEventCall[1].stack_trace.length).toBeGreaterThan(0);
    });

    test('should record diagnostics event with response body for unsuccessful request', () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const recordEventSpy = jest.spyOn(diagnosticsClient, 'recordEvent');

      const destination = new Destination({ diagnosticsClient });
      destination.config = useDefaultConfig();

      const event1 = { event_type: 'event1', user_id: 'user1' };

      const contexts: Context[] = [{ event: event1, attempts: 0, callback: jest.fn(), timeout: 0 }];

      const response: Response = {
        status: Status.PayloadTooLarge,
        statusCode: 413,
        body: {
          error: 'Payload too large',
        },
      };

      // Call handleResponse with a 413 error response
      destination.handleResponse(response, contexts);

      // Verify diagnostics recordEvent was called with the expected parameters including body
      expect(recordEventSpy).toHaveBeenCalledWith('analytics.events.unsuccessful', {
        events: ['event1'],
        code: 413,
        status: Status.PayloadTooLarge,
        body: JSON.stringify({ error: 'Payload too large' }, null, 2),
        stack_trace: expect.any(Array),
      });

      // Verify stack_trace is an array of strings
      const recordEventCall = recordEventSpy.mock.calls[0];
      expect(Array.isArray(recordEventCall[1].stack_trace)).toBe(true);
      expect(recordEventCall[1].stack_trace.length).toBeGreaterThan(0);
    });
  });

  describe('fulfillRequest', () => {
    test('should record diagnostics when events are dropped (non-200 status code)', () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const incrementSpy = jest.spyOn(diagnosticsClient, 'increment');
      const recordEventSpy = jest.spyOn(diagnosticsClient, 'recordEvent');

      const destination = new Destination({ diagnosticsClient });
      destination.config = useDefaultConfig();

      const callback1 = jest.fn();
      const callback2 = jest.fn();
      const event1 = { event_type: 'event1', user_id: 'user1' };
      const event2 = { event_type: 'event2', user_id: 'user2' };

      const contexts: Context[] = [
        { event: event1, attempts: 1, callback: callback1, timeout: 0 },
        { event: event2, attempts: 1, callback: callback2, timeout: 0 },
      ];

      // Call fulfillRequest with a 400 status code (non-200)
      destination.fulfillRequest(contexts, 400, 'Bad Request');

      // Verify diagnostics increment was called with the correct count
      expect(incrementSpy).toHaveBeenCalledWith('analytics.events.dropped', 2);

      // Verify diagnostics recordEvent was called with the correct data
      expect(recordEventSpy).toHaveBeenCalledWith('analytics.events.dropped', {
        events: ['event1', 'event2'],
        code: 400,
        message: 'Bad Request',
        stack_trace: expect.any(Array),
      });

      // Verify stack_trace is an array of strings
      const recordEventCall = recordEventSpy.mock.calls[0];
      expect(Array.isArray(recordEventCall[1].stack_trace)).toBe(true);
      expect(recordEventCall[1].stack_trace.length).toBeGreaterThan(0);

      // Verify callbacks were called
      expect(callback1).toHaveBeenCalledTimes(1);
      expect(callback2).toHaveBeenCalledTimes(1);
    });

    test('should handle undefined stack trace gracefully', () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const recordEventSpy = jest.spyOn(diagnosticsClient, 'recordEvent');

      const destination = new Destination({ diagnosticsClient });
      destination.config = useDefaultConfig();

      const callback = jest.fn();
      const event = { event_type: 'event1', user_id: 'user1' };
      const context: Context = { event, attempts: 1, callback, timeout: 0 };

      // Mock Error to return undefined stack
      const originalError = global.Error;
      global.Error = class extends originalError {
        constructor(message?: string) {
          super(message);
          this.stack = undefined;
        }
      } as any;

      try {
        // Call fulfillRequest with a 500 status code
        destination.fulfillRequest([context], 500, 'Internal Server Error');

        // Verify stack_trace defaults to empty array when stack is undefined
        expect(recordEventSpy).toHaveBeenCalledWith('analytics.events.dropped', {
          events: ['event1'],
          code: 500,
          message: 'Internal Server Error',
          stack_trace: [],
        });
      } finally {
        // Restore original Error
        global.Error = originalError;
      }
    });

    test('should record diagnostics when events are successfully sent (200 status code)', () => {
      const diagnosticsClient = new DiagnosticsClient(API_KEY, getMockLogger());
      const incrementSpy = jest.spyOn(diagnosticsClient, 'increment');

      const destination = new Destination({ diagnosticsClient });
      destination.config = useDefaultConfig();

      const callback1 = jest.fn();
      const callback2 = jest.fn();
      const event1 = { event_type: 'event1', user_id: 'user1' };
      const event2 = { event_type: 'event2', user_id: 'user2' };

      const contexts: Context[] = [
        { event: event1, attempts: 1, callback: callback1, timeout: 0 },
        { event: event2, attempts: 1, callback: callback2, timeout: 0 },
      ];

      // Call fulfillRequest with a 200 status code (success)
      destination.fulfillRequest(contexts, 200, 'OK');

      // Verify diagnostics increment was called with the correct count for sent events
      expect(incrementSpy).toHaveBeenCalledWith('analytics.events.sent', 2);

      // Verify callbacks were called
      expect(callback1).toHaveBeenCalledTimes(1);
      expect(callback2).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateEventStorage', () => {
    test('should be ok with no storage provider', async () => {
      const destination = new Destination();
      destination.config = useDefaultConfig();
      destination.config.storageProvider = undefined;
      expect(destination.saveEvents()).toBe(undefined);
    });

    test('should filter dropped event and update the storage provider', async () => {
      const destination = new Destination();
      destination.config = useDefaultConfig();
      destination.config.storageProvider = {
        isEnabled: async () => true,
        get: async () => undefined,
        set: async () => undefined,
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      const event1 = { event_type: 'event', insert_id: '1' };
      const event2 = { event_type: 'filtered_event', insert_id: '2' };
      const events = [event1, event2];
      const eventsToAdd = events.map((event) => {
        return {
          event,
          attempts: 0,
          callback: () => undefined,
          timeout: 0,
        };
      });
      const set = jest.spyOn(destination.config.storageProvider, 'set').mockResolvedValueOnce(undefined);
      destination.queue = eventsToAdd;
      const eventsToRemove = [eventsToAdd[1]];
      destination.removeEvents(eventsToRemove);
      expect(set).toHaveBeenCalledTimes(1);
      expect(set).toHaveBeenCalledWith('', expect.objectContaining([event1]));
    });

    test('should save event to the storage provider', async () => {
      const destination = new Destination();
      destination.config = useDefaultConfig();
      destination.config.storageProvider = {
        isEnabled: async () => true,
        get: async () => undefined,
        set: async () => undefined,
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      const event = { event_type: 'event', insert_id: '1' };
      const set = jest.spyOn(destination.config.storageProvider, 'set').mockResolvedValueOnce(undefined);
      const context = {
        event: event,
        attempts: 0,
        callback: () => undefined,
        timeout: 0,
      };
      destination.queue = [context];
      destination.removeEvents([]);
      expect(set).toHaveBeenCalledTimes(1);
      expect(set).toHaveBeenCalledWith('', expect.objectContaining([event]));
    });

    test('should keep a queued duplicate insert_id that was not in the fulfilled list', () => {
      // Regression for #2024: when a second event with the same insert_id is
      // queued while the first is uploading, fulfillRequest must not remove the
      // second context (or its promise hangs forever).
      const destination = new Destination();
      destination.config = useDefaultConfig();
      destination.config.storageProvider = undefined;

      const sharedInsertId = 'same-insert-id';
      const first = {
        event: { event_type: 'event', insert_id: sharedInsertId },
        attempts: 0,
        callback: jest.fn(),
        timeout: 0,
      };
      const second = {
        event: { event_type: 'event', insert_id: sharedInsertId },
        attempts: 0,
        callback: jest.fn(),
        timeout: 0,
      };
      destination.queue = [first, second];

      destination.removeEvents([first]);

      expect(destination.queue).toEqual([second]);
      expect(first.callback).not.toHaveBeenCalled();
      expect(second.callback).not.toHaveBeenCalled();
    });
  });

  describe('module level integration', () => {
    const successResponse = {
      status: Status.Success,
      statusCode: 200,
      body: {
        eventsIngested: 1,
        payloadSizeBytes: 1,
        serverUploadTime: 1,
      },
    };

    // timeline:
    //  0       -> event1
    //  1000    -> flush(event1) because of flush interval
    //  1050    -> event2
    //  2050 (1050 + 1000)   -> no flush(event2) because request1 has not resolved
    //  2200(1000 + 1200)    -> request1 resolved, schedule unsent events
    //  3200    -> flush(event2)
    test('should schedule another flush after the previous resolves', async () => {
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const testFlushIntervalMillis = 1000;
      let request1Payload: { events: TrackEvent[] } = { events: [{ event_type: 'init' }] };
      let request2Payload: { events: TrackEvent[] } = { events: [{ event_type: 'init' }] };

      class Http {
        send = jest
          .fn()
          .mockImplementationOnce((_, payload: { events: TrackEvent[] }) => {
            // expect() doesn't work here so move it outside
            request1Payload = payload;
            return new Promise((resolve) => {
              setTimeout(() => {
                resolve(successResponse);
              }, 1200);
            });
          })
          .mockImplementationOnce((_, payload: { events: TrackEvent[] }) => {
            // expect() doesn't work here so move it outside
            request2Payload = payload;
            return Promise.resolve(successResponse);
          });
      }

      const transportProvider = new Http();
      const destination = new Destination();
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 3,
        flushIntervalMillis: testFlushIntervalMillis,
        transportProvider,
        loggerProvider: getMockLogger(),
      };

      await destination.setup(config);
      void destination.execute({ event_type: 'event_type_1' });

      await wait(1050);
      void destination.execute({ event_type: 'event_type_2' });

      await wait(2200);

      expect(request1Payload.events.length).toBe(1);
      expect(request1Payload.events[0].event_type).toBe('event_type_1');
      expect(request2Payload.events.length).toBe(1);
      expect(request2Payload.events[0].event_type).toBe('event_type_2');
      expect(transportProvider.send).toHaveBeenCalledTimes(2);
    });

    test('should handle unexpected error', async () => {
      class Http {
        send = jest.fn().mockImplementationOnce(() => {
          return Promise.resolve(null);
        });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      const result = await destination.execute({
        event_type: 'event_type',
      });
      expect(result.code).toBe(0);
      expect(result.message).toBe(UNEXPECTED_ERROR_MESSAGE);
      expect(transportProvider.send).toHaveBeenCalledTimes(1);
    });

    test('should not retry with invalid api key', async () => {
      class Http {
        send = jest.fn().mockImplementationOnce(() => {
          return Promise.resolve({
            status: Status.Invalid,
            statusCode: 400,
            body: {
              error: INVALID_API_KEY,
            },
          });
        });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      destination.retryTimeout = 10;
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      const results = await Promise.all([
        destination.execute({
          event_type: 'event_type',
        }),
        destination.execute({
          event_type: 'event_type',
        }),
      ]);
      expect(results[0].code).toBe(400);
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(1);
    });

    test('should handle retry for 400 error', async () => {
      class Http {
        send = jest
          .fn()
          .mockImplementationOnce(() => {
            return Promise.resolve({
              status: Status.Invalid,
              statusCode: 400,
              body: {
                error: 'error',
                missingField: '',
                eventsWithInvalidFields: { a: [0] },
                eventsWithMissingFields: { b: [] },
                eventsWithInvalidIdLengths: {},
                silencedEvents: [],
              },
            });
          })
          .mockImplementationOnce(() => {
            return Promise.resolve(successResponse);
          });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      destination.retryTimeout = 10;
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      const results = await Promise.all([
        destination.execute({
          event_type: 'event_type',
          insert_id: '0',
        }),
        destination.execute({
          event_type: 'event_type',
          insert_id: '1',
        }),
      ]);
      expect(results[0].code).toBe(400);
      expect(results[1].code).toBe(200);
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(2);
    });

    test('should handle retry for 400 error with missing body field', async () => {
      class Http {
        send = jest.fn().mockImplementationOnce(() => {
          return Promise.resolve({
            status: Status.Invalid,
            statusCode: 400,
            body: {
              error: 'error',
              missingField: 'key',
              eventsWithInvalidFields: {},
              eventsWithMissingFields: {},
              silencedEvents: [],
            },
          });
        });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      const results = await Promise.all([
        destination.execute({
          event_type: 'event_type',
        }),
        destination.execute({
          event_type: 'event_type',
        }),
      ]);
      expect(results[0].code).toBe(400);
      expect(results[1].code).toBe(400);
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(1);
    });

    test('should handle retry for 413 error with flushQueueSize of 1', async () => {
      class Http {
        send = jest.fn().mockImplementationOnce(() => {
          return Promise.resolve({
            status: Status.PayloadTooLarge,
            statusCode: 413,
            body: {
              error: 'error',
            },
          });
        });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 1,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      const event = {
        event_type: 'event_type',
      };
      const result = await destination.execute(event);
      expect(result).toEqual({
        event,
        message: 'error',
        code: 413,
      });
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(1);
    });

    test('should handle retry for 413 error', async () => {
      class Http {
        send = jest
          .fn()
          .mockImplementationOnce(() => {
            return Promise.resolve({
              status: Status.PayloadTooLarge,
              statusCode: 413,
              body: {
                error: 'error',
              },
            });
          })
          .mockImplementationOnce(() => {
            return Promise.resolve(successResponse);
          })
          .mockImplementationOnce(() => {
            return Promise.resolve(successResponse);
          });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      destination.retryTimeout = 10;
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      await Promise.all([
        destination.execute({
          event_type: 'event_type',
        }),
        destination.execute({
          event_type: 'event_type',
        }),
      ]);
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(3);
    });

    test('should handle retry for 429 error', async () => {
      class Http {
        send = jest
          .fn()
          .mockImplementationOnce(() => {
            return Promise.resolve({
              status: Status.RateLimit,
              statusCode: 429,
              body: {
                error: 'error',
                epsThreshold: 1,
                throttledDevices: {},
                throttledUsers: {},
                exceededDailyQuotaDevices: {
                  '1': 1,
                },
                exceededDailyQuotaUsers: {
                  '2': 1,
                },
                throttledEvents: [0],
              },
            });
          })
          .mockImplementationOnce(() => {
            return Promise.resolve(successResponse);
          })
          .mockImplementationOnce(() => {
            return Promise.resolve(successResponse);
          });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      destination.retryTimeout = 10;
      destination.throttleTimeout = 1;
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 4,
        flushIntervalMillis: 500,
        transportProvider,
      };
      await destination.setup(config);
      const results = await Promise.all([
        // throttled
        destination.execute({
          event_type: 'event_type',
          user_id: '0',
          device_id: '0',
          insert_id: '0',
        }),
        // exceed daily device quota
        destination.execute({
          event_type: 'event_type',
          user_id: '1',
          device_id: '1',
          insert_id: '1',
        }),
        // exceed daily user quota
        destination.execute({
          event_type: 'event_type',
          user_id: '2',
          device_id: '2',
          insert_id: '2',
        }),
        // success
        destination.execute({
          event_type: 'event_type',
          user_id: '3',
          device_id: '3',
          insert_id: '3',
        }),
      ]);
      expect(results[0].code).toBe(200);
      expect(results[1].code).toBe(429);
      expect(results[2].code).toBe(429);
      expect(results[3].code).toBe(200);
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(2);
    });

    test.each([
      [0, 0],
      [503, 503],
      [503, 0],
      [0, 503],
      [0, 500],
      [400, 429],
      [429, 408],
    ])('should return status codes in attempt order after exhausting retries (%i then %i)', async (first, last) => {
      const send = jest.fn();
      for (const code of [first, last]) {
        if (code === 0) {
          send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        } else {
          send.mockResolvedValueOnce(new BaseTransport().buildResponse({ code }));
        }
      }
      const destination = new Destination();
      await destination.setup({
        ...useDefaultConfig(),
        flushMaxRetries: 2,
        flushIntervalMillis: 1,
        transportProvider: { send },
      });

      const event = { event_type: 'event_type' };
      const result = await destination.execute(event);

      expect(send).toHaveBeenCalledTimes(2);
      expect(result).toEqual({
        event,
        code: 500,
        message: MAX_RETRIES_EXCEEDED_MESSAGE,
        statusCodesFromAttempts: [first, last],
      });
      expect(destination.queue).toHaveLength(0);
    });

    test('should keep separate status histories when a batch splits', async () => {
      const transport = new BaseTransport();
      const send = jest
        .fn()
        .mockResolvedValueOnce(transport.buildResponse({ code: 413 }))
        .mockResolvedValueOnce(transport.buildResponse({ code: 503 }))
        .mockRejectedValueOnce(new TypeError('Failed to fetch'));
      const destination = new Destination();
      await destination.setup({
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushMaxRetries: 2,
        flushIntervalMillis: 1,
        transportProvider: { send },
      });

      const [first, second] = await Promise.all([
        destination.execute({ event_type: 'event_1' }),
        destination.execute({ event_type: 'event_2' }),
      ]);

      expect(send).toHaveBeenCalledTimes(3);
      expect(first.statusCodesFromAttempts).toEqual([413, 503]);
      expect(second.statusCodesFromAttempts).toEqual([413, 0]);
    });

    test('should handle retry for 500 error', async () => {
      class Http {
        send = jest
          .fn()
          .mockImplementationOnce(() => {
            return Promise.resolve({
              statusCode: 500,
              status: Status.Failed,
            });
          })
          .mockImplementationOnce(() => {
            return Promise.resolve(successResponse);
          });
      }
      const transportProvider = new Http();
      const destination = new Destination();
      destination.retryTimeout = 10;
      const warn = jest.fn();
      const config = {
        ...useDefaultConfig(),
        flushQueueSize: 2,
        flushIntervalMillis: 500,
        loggerProvider: { ...getMockLogger(), warn },
        transportProvider,
      };
      await destination.setup(config);
      const results = await Promise.all([
        destination.execute({
          event_type: 'event_type',
        }),
        destination.execute({
          event_type: 'event_type',
        }),
      ]);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('code: 500,'));
      for (const result of results) {
        expect(result.code).toBe(200);
        expect(result).not.toHaveProperty('statusCodesFromAttempts');
      }
      expect(destination.queue.length).toBe(0);
      expect(transportProvider.send).toHaveBeenCalledTimes(2);
    });
  });

  describe('logging', () => {
    test('should handle null loggerProvider', async () => {
      class Http {
        send = jest.fn().mockImplementationOnce(() => {
          return Promise.resolve({
            status: Status.Success,
            statusCode: 200,
            body: {
              message: 'success',
            },
          });
        });
      }

      const transportProvider = new Http();
      const destination = new Destination();

      const config: IConfig = {
        ...useDefaultConfig(),
        flushQueueSize: 1,
        flushIntervalMillis: 1,
        transportProvider,
      };
      await destination.setup(config);
      const event = {
        event_type: 'event_type',
      };
      const result = await destination.execute(event);
      expect(result).toEqual({
        event,
        message: SUCCESS_MESSAGE,
        code: 200,
      });
      expect(transportProvider.send).toHaveBeenCalledTimes(1);
    });

    test.each([
      {
        statusCode: 400,
        status: Status.Invalid,
        body: {
          code: 400,
          error: 'error',
          missingField: undefined,
          eventsWithInvalidFields: {},
          eventsWithMissingFields: {},
          eventsWithInvalidIdLengths: {},
          silencedEvents: [],
        },
      },
      {
        statusCode: 413,
        status: Status.PayloadTooLarge,
        body: {
          code: 413,
          error: 'error',
        },
      },
      {
        statusCode: 429,
        status: Status.RateLimit,
        body: {
          code: 429,
          error: 'error',
          epsThreshold: 1,
          throttledDevices: {},
          throttledUsers: {},
          exceededDailyQuotaDevices: {
            '1': 1,
          },
          exceededDailyQuotaUsers: {
            '2': 1,
          },
          throttledEvents: [0],
        },
      },
    ])(
      'should log intermediate response body for retries of $statusCode $status',
      async ({ statusCode, status, body }) => {
        const response = {
          status,
          statusCode,
          body,
        };

        class Http {
          send = jest
            .fn()
            .mockImplementationOnce(() => {
              return Promise.resolve(response);
            })
            .mockImplementation(() => {
              return Promise.resolve({
                status: Status.Success,
                statusCode: 200,
                body: {
                  message: SUCCESS_MESSAGE,
                },
              });
            });
        }
        const transportProvider = new Http();
        const destination = new Destination();
        const loggerProvider = getMockLogger();
        const eventCount = status === Status.PayloadTooLarge ? 2 : 1;
        const config = {
          ...useDefaultConfig(),
          flushQueueSize: eventCount,
          flushIntervalMillis: 1,
          transportProvider,
          loggerProvider,
        };
        await destination.setup(config);
        destination.retryTimeout = 10;
        destination.throttleTimeout = 10;
        const event = {
          event_type: 'event_type',
        };
        let result;
        if (eventCount > 1) {
          // Need 2 events for 413 to retry, send them both at the same time
          const context: Context = {
            event,
            attempts: 0,
            callback: jest.fn(),
            timeout: 0,
          };
          destination.queue.push(context);
          result = await destination.execute(event);
        } else {
          result = await destination.execute(event);
        }

        expect(result).toEqual({
          event,
          message: SUCCESS_MESSAGE,
          code: 200,
        });

        expect(transportProvider.send).toHaveBeenCalledTimes(status === Status.PayloadTooLarge ? 3 : 2);
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(loggerProvider.warn).toHaveBeenCalledTimes(1);
        // eslint-disable-next-line @typescript-eslint/unbound-method,@typescript-eslint/restrict-template-expressions
        expect(loggerProvider.warn).toHaveBeenCalledWith(jsons(response.body));
      },
    );

    test.each([
      { err: new Error('Error'), message: 'Error' },
      { err: 'string error', message: 'string error' },
    ])('should log unexpected error "$message"', async ({ err, message }) => {
      const destination = new Destination();
      const callback = jest.fn();
      const context = {
        attempts: 0,
        callback,
        event: {
          event_type: 'event_type',
        },
        timeout: 0,
      };
      const transportProvider = {
        send: jest.fn().mockImplementationOnce(() => {
          throw err;
        }),
      };
      const loggerProvider = getMockLogger();

      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        loggerProvider,
      });
      await destination.send([context]);
      // Callback should not be called since errors get retried
      expect(callback).toHaveBeenCalledTimes(0);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(loggerProvider.error).toHaveBeenCalledTimes(1);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(loggerProvider.error).toHaveBeenCalledWith(message);
    });

    test('should parse response without body', async () => {
      const result = getResponseBodyString({
        status: Status.Unknown,
        statusCode: 700,
      });
      expect(result).toBe('');
    });
  });

  describe('delayed events', () => {
    const successResponse = {
      status: Status.Success,
      statusCode: 200,
      body: {
        eventsIngested: 1,
        payloadSizeBytes: 1,
        serverUploadTime: 1,
      },
    };
    const delayedUrl = `${AMPLITUDE_SERVER_URL}/delayed`;

    let destination: Destination;
    let transportProvider: { send: jest.Mock };

    const createContext = (
      event: { event_type: string; delay?: { id: string; timeout?: number } },
      callback = jest.fn(),
      timeout = 0,
    ): Context => ({
      attempts: 0,
      callback,
      event,
      timeout,
    });

    const flushQueue = async (contexts: Context[]) => {
      destination.queue = contexts;
      await destination.flush(true);
    };

    const expectSuccess = (callback: jest.Mock, event: Context['event']) => {
      expect(callback).toHaveBeenCalledWith({
        event,
        code: 200,
        message: SUCCESS_MESSAGE,
      });
    };

    beforeEach(async () => {
      destination = new Destination();
      transportProvider = {
        send: jest.fn().mockResolvedValue(successResponse),
      };
      await destination.setup({
        ...useDefaultConfig(),
        transportProvider,
        apiKey: API_KEY,
        serverUrl: AMPLITUDE_SERVER_URL,
      });
    });

    test('should send delayed events to /delayed endpoint', async () => {
      const delayId = 'delay-123';
      const delayTimeout = 5000;
      const event = { event_type: 'delayed_event', delay: { id: delayId, timeout: delayTimeout } };
      const callback = jest.fn();
      await flushQueue([createContext(event, callback)]);

      expect(transportProvider.send).toHaveBeenCalledTimes(1);
      expect(transportProvider.send).toHaveBeenCalledWith(
        delayedUrl,
        expect.objectContaining({
          id: delayId,
          timeout: delayTimeout,
          events: [expect.objectContaining({ event_type: 'delayed_event' })],
          instant_events: [],
        }),
        false, // delayed endpoint does not support compression
      );
      expectSuccess(callback, event);
    });

    test('should not include delay in the sent events', async () => {
      const delayId = 'delay-123';
      const delayTimeout = 5000;
      const event = { event_type: 'delayed_event', delay: { id: delayId, timeout: delayTimeout } };
      const callback = jest.fn();
      await flushQueue([createContext(event, callback)]);

      expect(transportProvider.send).toHaveBeenCalledTimes(1);
      const sentPayload = transportProvider.send.mock.calls[0][1] as Payload;
      const sentEvent = sentPayload.events[0];
      expect(sentEvent).not.toHaveProperty('delay');
      expectSuccess(callback, event);
    });

    test('should send instant_events to /delayed endpoint when delay_timeout is not set', async () => {
      const delayId = 'delay-123';
      const event = { event_type: 'instant_event', delay: { id: delayId } };
      const callback = jest.fn();
      await flushQueue([createContext(event, callback)]);

      expect(transportProvider.send).toHaveBeenCalledTimes(1);
      expect(transportProvider.send).toHaveBeenCalledWith(
        delayedUrl,
        expect.objectContaining({
          id: delayId,
          timeout: 0,
          events: [],
          instant_events: [expect.objectContaining({ event_type: 'instant_event' })],
        }),
        false, // delayed endpoint does not support compression
      );
      expectSuccess(callback, event);
    });

    test('should send /delayed and regular events on same flush', async () => {
      const delayId = 'delay-123';
      const delayTimeout = 5000;
      const regularCallback = jest.fn();
      const delayedCallback = jest.fn();
      const regularContext = createContext({ event_type: 'regular_event' }, regularCallback);
      const delayedContext = createContext(
        { event_type: 'delayed_event', delay: { id: delayId, timeout: delayTimeout } },
        delayedCallback,
      );

      await flushQueue([regularContext, delayedContext]);

      expect(transportProvider.send).toHaveBeenCalledTimes(2);
      expect(transportProvider.send).toHaveBeenCalledWith(
        AMPLITUDE_SERVER_URL,
        expect.objectContaining({
          events: [expect.objectContaining({ event_type: 'regular_event' })],
        }),
        true,
      );
      expect(transportProvider.send).toHaveBeenCalledWith(
        delayedUrl,
        expect.objectContaining({
          id: delayId,
          timeout: delayTimeout,
          events: [expect.objectContaining({ event_type: 'delayed_event' })],
          instant_events: [],
        }),
        false, // delayed endpoint does not support compression
      );
      expectSuccess(regularCallback, regularContext.event);
      expectSuccess(delayedCallback, delayedContext.event);
    });

    test('should send delayed events with different delay_ids on same flush', async () => {
      const delayTimeout = 5000;
      const callbackA = jest.fn();
      const callbackB = jest.fn();
      const delayedContextA = createContext(
        { event_type: 'delayed_event_a', delay: { id: 'delay-a', timeout: delayTimeout } },
        callbackA,
      );
      const delayedContextB = createContext(
        { event_type: 'delayed_event_b', delay: { id: 'delay-b', timeout: delayTimeout } },
        callbackB,
      );

      await flushQueue([delayedContextA, delayedContextB]);

      expect(transportProvider.send).toHaveBeenCalledTimes(2);
      expect(transportProvider.send).toHaveBeenNthCalledWith(
        1,
        delayedUrl,
        expect.objectContaining({
          id: 'delay-a',
          timeout: delayTimeout,
          events: [
            expect.objectContaining({
              event_type: 'delayed_event_a',
            }),
          ],
          instant_events: [],
        }),
        false, // delayed endpoint does not support compression
      );
      expect(transportProvider.send).toHaveBeenNthCalledWith(
        2,
        delayedUrl,
        expect.objectContaining({
          id: 'delay-b',
          timeout: delayTimeout,
          events: [
            expect.objectContaining({
              event_type: 'delayed_event_b',
            }),
          ],
          instant_events: [],
        }),
        false, // delayed endpoint does not support compression
      );
      expectSuccess(callbackA, delayedContextA.event);
      expectSuccess(callbackB, delayedContextB.event);
    });

    test('should not send delayed events while backoff timeout is active', async () => {
      const delayId = 'delay-123';
      const event = { event_type: 'delayed_event', delay: { id: delayId } };
      const callback = jest.fn();
      const context = createContext(event, callback, 1000);

      destination.queue = [context];
      await destination.flush(true);

      expect(transportProvider.send).not.toHaveBeenCalled();
      expect(callback).not.toHaveBeenCalled();
      expect(destination.queue).toEqual([context]);
    });

    test('should map invalid response indices to wire order for mixed delayed batches', async () => {
      const delayId = 'delay-123';
      const delayTimeout = 5000;
      // Instant event is queued first; after translation wire order is [delayed, instant].
      // Index 0 in the response must drop the delayed event, not the instant one.
      transportProvider.send
        .mockResolvedValueOnce({
          status: Status.Invalid,
          statusCode: 400,
          body: {
            error: 'error',
            missingField: '',
            eventsWithInvalidFields: { a: [0] },
            eventsWithMissingFields: {},
            eventsWithInvalidIdLengths: {},
            silencedEvents: [],
          },
        })
        .mockResolvedValueOnce(successResponse);

      destination.retryTimeout = 1;
      destination.config.flushIntervalMillis = 1;

      const results = await Promise.all([
        destination.execute({
          event_type: 'instant_event',
          insert_id: 'instant-0',
          delay: { id: delayId },
        }),
        destination.execute({
          event_type: 'delayed_event',
          insert_id: 'delayed-0',
          delay: { id: delayId, timeout: delayTimeout },
        }),
      ]);

      expect(transportProvider.send).toHaveBeenCalledTimes(2);
      expect(transportProvider.send).toHaveBeenNthCalledWith(
        1,
        delayedUrl,
        expect.objectContaining({
          events: [expect.objectContaining({ event_type: 'delayed_event' })],
          instant_events: [expect.objectContaining({ event_type: 'instant_event' })],
        }),
        false, // delayed endpoint does not support compression
      );
      expect(results[0].code).toBe(200);
      expect(results[0].event.insert_id).toBe('instant-0');
      expect(results[1].code).toBe(400);
      expect(results[1].event.insert_id).toBe('delayed-0');
      expect(destination.queue.length).toBe(0);
    });
  });
});
