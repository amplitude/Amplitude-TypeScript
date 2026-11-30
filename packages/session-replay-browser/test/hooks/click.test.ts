/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import * as AnalyticsCore from '@amplitude/analytics-core';
import { MouseInteractions } from '@amplitude/rrweb-types';
import { SessionReplayEventsManager } from '../../src/typings/session-replay';
import { UUID } from '@amplitude/analytics-core';
import { ClickEvent, ClickEventWithCount, clickBatcher, ClickHandler, clickNonBatcher } from '../../src/hooks/click';
import { record } from '@amplitude/rrweb-record';
import type { ILogger } from '@amplitude/analytics-core';
import { finder } from '../../src/libs/finder';
import { ScrollWatcher } from '../../src/hooks/scroll';

jest.mock('../../src/libs/finder');
jest.mock('../../src/utils/rrweb');
jest.mock('@amplitude/rrweb-record');

describe('click', () => {
  const mockLoggerProvider: ILogger = {
    error: jest.fn(),
    log: jest.fn(),
    disable: jest.fn(),
    enable: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  };

  // Need to mock this in one function, but we want to use the real function everywhere else.
  // If there is a better way to do this in Jest, please refactor this!
  const mockFinder = finder as jest.Mock;
  beforeEach(() => {
    mockFinder.mockImplementation((arg) => {
      const fn = jest.requireActual('../../src/libs/finder');
      return fn.finder(arg);
    });
  });

  describe('shared click hook', () => {
    afterEach(() => jest.clearAllMocks());

    test('supports absent consumers and caches unsuccessful selectors for the current click only', () => {
      const handler = new ClickHandler(mockLoggerProvider);
      const data = { id: 1, type: MouseInteractions.Click };
      handler.createSharedHook()(data, new MouseEvent('click'));
      const element = document.createElement('button');
      mockFinder.mockReturnValue(null);
      mockFinder.mockClear();
      const hook = handler.createSharedHook(() => {
        expect(handler.getSelector(element)).toBeNull();
        expect(handler.getSelector(element)).toBeNull();
      });
      hook(data, new MouseEvent('click'));
      expect(mockFinder).toHaveBeenCalledTimes(1);
      expect(handler.getSelector(element)).toBeNull();
      expect(mockFinder).toHaveBeenCalledTimes(2);
    });
    test('shares selectors per element for one click and preserves the native event', () => {
      const handler = new ClickHandler(mockLoggerProvider);
      const button = document.createElement('button');
      const span = document.createElement('span');
      button.append(span);
      mockFinder.mockReturnValue('button');
      mockFinder.mockClear();
      const semantic = jest.fn((event: MouseEvent) => {
        expect(event.ctrlKey).toBe(true);
        handler.getSelector(button);
        handler.getSelector(span);
      });
      const hook = handler.createSharedHook(() => {
        handler.getSelector(button);
      }, semantic);
      const event = new MouseEvent('click', { ctrlKey: true });
      const data = { id: 1, type: MouseInteractions.Click, x: 0, y: 0 };
      hook(data, event);
      expect(semantic).toHaveBeenCalledWith(event);
      expect(mockFinder).toHaveBeenCalledTimes(2);
      expect(mockFinder.mock.calls.map(([node]) => node)).toEqual([button, span]);
      hook(data, event);
      expect(mockFinder).toHaveBeenCalledTimes(4);
      expect(Object.keys(data).sort()).toEqual(['id', 'type', 'x', 'y']);
    });

    test('does not repeat a finder failure for the semantic consumer of the same click', () => {
      const handler = new ClickHandler(mockLoggerProvider);
      const element = document.createElement('button');
      mockFinder.mockImplementation(() => {
        throw new Error('finder timeout');
      });
      const hook = handler.createSharedHook(
        () => expect(() => handler.getSelector(element)).toThrow('finder timeout'),
        () => expect(handler.getSelector(element)).toBeNull(),
      );
      hook({ id: 1, type: MouseInteractions.Click }, new MouseEvent('click'));
      expect(mockFinder).toHaveBeenCalledTimes(1);
    });

    test('isolates consumer failures and ignores non-click or missing native events', () => {
      const handler = new ClickHandler(mockLoggerProvider);
      const semantic = jest.fn(() => {
        throw new Error('semantic');
      });
      const heatmap = jest.fn(() => {
        throw new Error('heatmap');
      });
      const hook = handler.createSharedHook(heatmap, semantic);
      const data = { id: 1, type: MouseInteractions.Click };
      expect(() => hook(data, new MouseEvent('click'))).not.toThrow();
      expect(semantic).toHaveBeenCalledTimes(1);
      hook(data);
      hook({ ...data, type: MouseInteractions.MouseDown }, new MouseEvent('mousedown'));
      expect(semantic).toHaveBeenCalledTimes(1);
      expect(heatmap).toHaveBeenCalledTimes(2);
    });
  });

  test('uses scroll offsets and handles an unresolved selector in the heatmap hook', () => {
    const scroll = { currentScrollX: 12, currentScrollY: 34 } as ScrollWatcher;
    const handler = new ClickHandler(mockLoggerProvider, scroll);
    const addEvent = jest.fn();
    const eventsManager = { addEvent } as unknown as SessionReplayEventsManager<'interaction', string>;
    const button = document.createElement('button');
    const mirror = { getNode: jest.fn(() => button) } as unknown as typeof record.mirror;
    mockFinder.mockReturnValue(null);
    const hook = handler.createHook({
      eventsManager,
      sessionId: 1,
      deviceIdFn: () => 'device',
      mirror,
      ugcFilterRules: [],
    });
    hook({ id: 1, type: MouseInteractions.Click, x: 2, y: 3 });
    const stored = addEvent.mock.calls[0][0] as { event: { data: string } };
    expect(JSON.parse(stored.event.data)).toMatchObject({ x: 14, y: 37 });
  });

  test('uses unadjusted coordinates without a scroll watcher', () => {
    const handler = new ClickHandler(mockLoggerProvider);
    const addEvent = jest.fn();
    const eventsManager = { addEvent } as unknown as SessionReplayEventsManager<'interaction', string>;
    const hook = handler.createHook({
      eventsManager,
      sessionId: 1,
      deviceIdFn: () => 'device',
      mirror: { getNode: () => null } as unknown as typeof record.mirror,
      ugcFilterRules: [],
    });
    hook({ id: 1, type: MouseInteractions.Click, x: 2, y: 3 });
    const stored = addEvent.mock.calls[0][0] as { event: { data: string } };
    expect(JSON.parse(stored.event.data)).toMatchObject({ x: 2, y: 3 });
  });

  describe('clickHook', () => {
    const mockEventsManager: jest.Mocked<SessionReplayEventsManager<'interaction', string>> = {
      sendStoredEvents: jest.fn(),
      addEvent: jest.fn(),
      sendCurrentSequenceEvents: jest.fn(),
      flush: jest.fn(),
    };

    const mockGlobalScope = (globalScope?: Partial<typeof globalThis>) => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(globalScope as typeof globalThis);
    };

    const createMockScrollWatcher = (scrollX = 0, scrollY = 0): ScrollWatcher => {
      return {
        currentScrollX: scrollX,
        currentScrollY: scrollY,
      } as ScrollWatcher;
    };

    afterEach(() => {
      jest.restoreAllMocks();
      jest.resetAllMocks();
    });

    const deviceId = UUID();
    const sessionId = Math.round(Math.random() * 1_000_000);

    test('do nothing on non click event', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.TouchStart,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).not.toHaveBeenCalled();
    });
    test('do nothing if x/y is undefined', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: undefined,
        y: undefined,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).not.toHaveBeenCalled();
    });
    test('do nothing if no window given', () => {
      mockGlobalScope(undefined);
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).not.toHaveBeenCalled();
    });
    test('do nothing if no location', () => {
      mockGlobalScope({
        location: undefined,
      });
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).not.toHaveBeenCalled();
    });
    test('add event on click event', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
      expect(JSON.parse(mockEventsManager.addEvent.mock.calls[0][0].event.data)).toStrictEqual({
        x: 3,
        y: 3,
        viewportHeight: 768,
        viewportWidth: 1024,
        pageUrl: 'http://localhost/',
        timestamp: expect.any(Number),
        type: 'click',
      });
    });
    test('add event on click event with scroll', () => {
      const scrollWatcher = createMockScrollWatcher(4, 5);
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
      expect(JSON.parse(mockEventsManager.addEvent.mock.calls[0][0].event.data)).toStrictEqual({
        x: 3 + 4,
        y: 3 + 5,
        viewportHeight: 768,
        viewportWidth: 1024,
        pageUrl: 'http://localhost/',
        timestamp: expect.any(Number),
        type: 'click',
      });
    });
    test('add event on click event with selector', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      (record.mirror.getNode as jest.Mock).mockImplementation(() => {
        const ele = document.createElement('div');
        document.body.appendChild(ele);
        return ele;
      }) as any;
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
      expect(JSON.parse(mockEventsManager.addEvent.mock.calls[0][0].event.data)).toStrictEqual({
        x: 3,
        y: 3,
        viewportHeight: 768,
        viewportWidth: 1024,
        pageUrl: 'http://localhost/',
        timestamp: expect.any(Number),
        type: 'click',
        selector: 'div',
      });
    });
    test('no selector info on finder failure', () => {
      const mockFinder = finder as jest.Mock;
      mockFinder.mockImplementation(() => {
        throw new Error('');
      });

      (record.mirror.getNode as jest.Mock).mockImplementation(() => {
        const ele = document.createElement('div');
        document.body.appendChild(ele);
        return ele;
      }) as any;
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });
      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
      expect(JSON.parse(mockEventsManager.addEvent.mock.calls[0][0].event.data)).toStrictEqual({
        x: 3,
        y: 3,
        viewportHeight: 768,
        viewportWidth: 1024,
        pageUrl: 'http://localhost/',
        timestamp: expect.any(Number),
        type: 'click',
      });
    });

    test('passes performance options to finder', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const performanceOptions = {
        timeoutMs: 5000,
        maxNumberOfTries: 5000,
        threshold: 500,
      };

      (record.mirror.getNode as jest.Mock).mockImplementation(() => {
        const ele = document.createElement('div');
        document.body.appendChild(ele);
        return ele;
      }) as any;

      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
        performanceOptions,
      });

      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });

      expect(mockFinder).toHaveBeenCalledWith(expect.any(Element), performanceOptions);
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
    });

    test('passes partial performance options to finder', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);
      const performanceOptions = {
        timeoutMs: 3000,
      };

      (record.mirror.getNode as jest.Mock).mockImplementation(() => {
        const ele = document.createElement('div');
        document.body.appendChild(ele);
        return ele;
      }) as any;

      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
        performanceOptions,
      });

      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });

      expect(mockFinder).toHaveBeenCalledWith(expect.any(Element), performanceOptions);
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
    });

    test('works without performance options', () => {
      const scrollWatcher = createMockScrollWatcher();
      const factory = new ClickHandler(mockLoggerProvider, scrollWatcher);

      (record.mirror.getNode as jest.Mock).mockImplementation(() => {
        const ele = document.createElement('div');
        document.body.appendChild(ele);
        return ele;
      }) as any;

      const hook = factory.createHook({
        deviceIdFn: () => deviceId,
        eventsManager: mockEventsManager,
        sessionId: sessionId,
        mirror: record.mirror,
        ugcFilterRules: [],
      });

      hook({
        id: 1234,
        type: MouseInteractions.Click,
        x: 3,
        y: 3,
      });

      expect(mockFinder).toHaveBeenCalledWith(expect.any(Element), undefined);
      expect(jest.spyOn(mockEventsManager, 'addEvent')).toHaveBeenCalledTimes(1);
      const eventData = JSON.parse(mockEventsManager.addEvent.mock.calls[0][0].event.data);
      expect(eventData).toMatchObject({
        x: 3,
        y: 3,
        viewportHeight: 768,
        viewportWidth: 1024,
        pageUrl: 'http://localhost/',
        timestamp: expect.any(Number),
        type: 'click',
      });
      expect(eventData.selector).toContain('div');
    });
  });

  describe('clickBatcher', () => {
    const clickEventFixture = (event: Partial<ClickEvent>): ClickEvent => {
      return {
        pageUrl: 'http://localhost/',
        timestamp: Date.now(),
        type: 'click',
        viewportHeight: 963,
        viewportWidth: 1920,
        x: 3,
        y: 3,
        ...event,
      };
    };

    test('batches events', () => {
      const clickEvents: ClickEvent[] = [
        clickEventFixture({
          x: 3,
          y: 3,
          timestamp: 1718327016000,
        }),
        clickEventFixture({
          x: 3,
          y: 3,
          timestamp: 1718327012000,
        }),
        clickEventFixture({
          x: 4,
          y: 3,
          timestamp: 1718267012000,
        }),
      ];
      const { version, events } = clickBatcher({
        version: 1,
        events: clickEvents.map((clickEvent) => JSON.stringify(clickEvent)),
      });
      expect(version).toBe(1);
      const expectedEvents: ClickEventWithCount[] = [
        {
          ...clickEventFixture({
            timestamp: 1718326800000,
            x: 3,
            y: 3,
          }),
          count: 2,
        },
        {
          ...clickEventFixture({
            timestamp: 1718265600000,
            x: 4,
            y: 3,
          }),
          count: 1,
        },
      ];
      expect(events).toStrictEqual(expectedEvents);
    });
    test('batches events with selectors', () => {
      const clickEvents: ClickEvent[] = [
        clickEventFixture({
          x: 3,
          y: 3,
          selector: '.foo',
          timestamp: 1718227016000,
        }),
        clickEventFixture({
          x: 3,
          y: 3,
          timestamp: 1718217012000,
        }),
        clickEventFixture({
          x: 4,
          y: 3,
          selector: '.bar',
          timestamp: 1717327012000,
        }),
        clickEventFixture({
          x: 4,
          y: 3,
          selector: '.bar',
          timestamp: 1717327012000,
        }),
      ];
      const { version, events } = clickBatcher({
        version: 1,
        events: clickEvents.map((clickEvent) => JSON.stringify(clickEvent)),
      });
      expect(version).toBe(1);
      const expectedEvents: ClickEventWithCount[] = [
        {
          count: 1,
          ...clickEventFixture({
            timestamp: 1718226000000,
            x: 3,
            y: 3,
            selector: '.foo',
          }),
        },
        {
          count: 1,
          ...clickEventFixture({
            timestamp: 1718215200000,
            x: 3,
            y: 3,
          }),
        },
        {
          count: 2,
          ...clickEventFixture({
            timestamp: 1717326000000,
            x: 4,
            y: 3,
            selector: '.bar',
          }),
        },
      ];
      expect(events).toStrictEqual(expectedEvents);
    });
    test('no events in, no events out', () => {
      const { version, events } = clickBatcher({ version: 1, events: [] });
      expect(version).toBe(1);
      expect(events).toStrictEqual([]);
    });
  });

  describe('clickNonBatcher', () => {
    const clickEventFixture = (event: Partial<ClickEvent>): ClickEvent => {
      return {
        pageUrl: 'http://localhost/',
        timestamp: Date.now(),
        type: 'click',
        viewportHeight: 963,
        viewportWidth: 1920,
        x: 3,
        y: 3,
        ...event,
      };
    };

    test('batches events', () => {
      const clickEvents: ClickEvent[] = [
        clickEventFixture({
          x: 3,
          y: 3,
          timestamp: 1718327016000,
        }),
        clickEventFixture({
          x: 3,
          y: 3,
          timestamp: 1718327012000,
        }),
        clickEventFixture({
          x: 4,
          y: 3,
          timestamp: 1718267012000,
        }),
      ];
      const { version, events } = clickNonBatcher({
        version: 1,
        events: clickEvents.map((clickEvent) => JSON.stringify(clickEvent)),
      });
      expect(version).toBe(1);
      const expectedEvents: ClickEventWithCount[] = [
        {
          ...clickEventFixture({
            timestamp: 1718327016000,
            x: 3,
            y: 3,
          }),
          count: 1,
        },
        {
          ...clickEventFixture({
            timestamp: 1718327012000,
            x: 3,
            y: 3,
          }),
          count: 1,
        },
        {
          ...clickEventFixture({
            timestamp: 1718267012000,
            x: 4,
            y: 3,
          }),
          count: 1,
        },
      ];
      expect(events).toStrictEqual(expectedEvents);
    });
    test('batches events with selectors', () => {
      const clickEvents: ClickEvent[] = [
        clickEventFixture({
          x: 3,
          y: 3,
          selector: '.foo',
          timestamp: 1718227016000,
        }),
        clickEventFixture({
          x: 3,
          y: 3,
          timestamp: 1718217012000,
        }),
        clickEventFixture({
          x: 4,
          y: 3,
          selector: '.bar',
          timestamp: 1717327012000,
        }),
        clickEventFixture({
          x: 4,
          y: 3,
          selector: '.bar',
          timestamp: 1717327012000,
        }),
      ];
      const { version, events } = clickNonBatcher({
        version: 1,
        events: clickEvents.map((clickEvent) => JSON.stringify(clickEvent)),
      });
      expect(version).toBe(1);
      const expectedEvents: ClickEventWithCount[] = [
        {
          count: 1,
          ...clickEventFixture({
            timestamp: 1718227016000,
            x: 3,
            y: 3,
            selector: '.foo',
          }),
        },
        {
          count: 1,
          ...clickEventFixture({
            timestamp: 1718217012000,
            x: 3,
            y: 3,
          }),
        },
        {
          count: 1,
          ...clickEventFixture({
            timestamp: 1717327012000,
            x: 4,
            y: 3,
            selector: '.bar',
          }),
        },
        {
          count: 1,
          ...clickEventFixture({
            timestamp: 1717327012000,
            x: 4,
            y: 3,
            selector: '.bar',
          }),
        },
      ];
      expect(events).toStrictEqual(expectedEvents);
    });
    test('no events in, no events out', () => {
      const { version, events } = clickNonBatcher({ version: 1, events: [] });
      expect(version).toBe(1);
      expect(events).toStrictEqual([]);
    });
  });
});
