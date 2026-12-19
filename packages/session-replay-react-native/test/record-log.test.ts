/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-unsafe-return */

jest.mock('react-native');
jest.mock('../src/logger', () => require('./utils/logger'));

import { NativeModules } from 'react-native';

type SessionReplayModule = typeof import('../src/index');

const nativeModule = NativeModules.AMPNativeSessionReplay as Record<string, jest.Mock>;
const nativeRecordLog = nativeModule.recordLog;
const nativeSetup = nativeModule.setup;
type MockLogger = { error: jest.Mock };

const loadSdk = (): SessionReplayModule & { logger: MockLogger } => {
  let sdk!: SessionReplayModule;
  let logger!: MockLogger;
  jest.isolateModules(() => {
    sdk = require('../src/index') as SessionReplayModule;
    logger = (require('../src/logger') as { createSessionReplayLogger: () => MockLogger }).createSessionReplayLogger();
  });
  return { ...sdk, logger };
};

describe('recordLog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    nativeRecordLog.mockReset();
  });

  it('is a no-op before init', () => {
    const { recordLog } = loadSdk();
    expect(() => recordLog('error', 'boom')).not.toThrow();
    expect(nativeRecordLog).not.toHaveBeenCalled();
  });

  it('forwards level, message and explicit timestamp', async () => {
    const { init, recordLog } = loadSdk();
    await init({ apiKey: 'key' });
    recordLog('error', 'boom', 1700000000123);
    expect(nativeRecordLog).toHaveBeenCalledWith('error', 'boom', 1700000000123);
  });

  it('forwards custom levels unchanged', async () => {
    const { init, recordLog } = loadSdk();
    await init({ apiKey: 'key' });
    recordLog('info', 'hello', 1);
    expect(nativeRecordLog).toHaveBeenCalledWith('info', 'hello', 1);
  });

  it('defaults the timestamp to Date.now() taken in JS at call time', async () => {
    const { init, recordLog } = loadSdk();
    await init({ apiKey: 'key' });
    const now = jest.spyOn(Date, 'now').mockReturnValue(4242);
    recordLog('log', 'a');
    recordLog('log', 'b', Number.POSITIVE_INFINITY);
    now.mockRestore();
    expect(nativeRecordLog).toHaveBeenNthCalledWith(1, 'log', 'a', 4242);
    expect(nativeRecordLog).toHaveBeenNthCalledWith(2, 'log', 'b', 4242);
  });

  it('coerces non-string input from untyped callers instead of throwing', async () => {
    const { init, recordLog } = loadSdk();
    await init({ apiKey: 'key' });
    recordLog('warn', 42 as unknown as string, 1);
    expect(nativeRecordLog).toHaveBeenCalledWith('warn', '42', 1);
  });

  it('never throws and reports a native failure once per init', async () => {
    const { init, recordLog, logger } = loadSdk();
    await init({ apiKey: 'key' });
    nativeRecordLog.mockImplementation(() => {
      throw new TypeError('recordLog is not a function');
    });
    expect(() => recordLog('error', 'a')).not.toThrow();
    expect(() => recordLog('error', 'b')).not.toThrow();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('never throws when the failure report itself throws', async () => {
    const { init, recordLog, logger } = loadSdk();
    await init({ apiKey: 'key' });
    nativeRecordLog.mockImplementation(() => {
      throw new TypeError('recordLog is not a function');
    });
    logger.error.mockImplementation(() => {
      throw new Error('console hook failed');
    });
    expect(() => recordLog('error', 'a')).not.toThrow();
  });

  it('is a no-op after teardown', async () => {
    const { init, recordLog, teardown } = loadSdk();
    await init({ apiKey: 'key' });
    await teardown();
    recordLog('error', 'boom');
    expect(nativeRecordLog).not.toHaveBeenCalled();
  });

  it('is a no-op when native setup failed', async () => {
    const { init, recordLog } = loadSdk();
    nativeSetup.mockRejectedValueOnce(new Error('setup failed'));
    await init({ apiKey: 'key' });
    recordLog('error', 'boom');
    expect(nativeRecordLog).not.toHaveBeenCalled();
  });
});

describe('recordLogOptions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('forwards user limits to native setup', async () => {
    const { init } = loadSdk();
    await init({ apiKey: 'key', recordLogOptions: { logCountThreshold: 10, maxMessageLength: 20 } });
    expect(nativeSetup).toHaveBeenCalledWith(
      expect.objectContaining({ recordLogOptions: { logCountThreshold: 10, maxMessageLength: 20 } }),
    );
  });

  it('forwards an empty object by default so native keeps its own defaults', async () => {
    const { init } = loadSdk();
    await init({ apiKey: 'key' });
    expect(nativeSetup).toHaveBeenCalledWith(expect.objectContaining({ recordLogOptions: {} }));
  });
});
