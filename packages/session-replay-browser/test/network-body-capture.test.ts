import * as AnalyticsCore from '@amplitude/analytics-core';
import {
  applyBodyMasking,
  captureSerializedBody,
  getBodyMaskingLists,
  isBodyCaptureEnabled,
} from '../src/network-body-capture';

describe('network-body-capture', () => {
  describe('isBodyCaptureEnabled', () => {
    it('returns false for undefined and false', () => {
      expect(isBodyCaptureEnabled(undefined)).toBe(false);
      expect(isBodyCaptureEnabled(false)).toBe(false);
    });

    it('returns true for boolean true and object configs', () => {
      expect(isBodyCaptureEnabled(true)).toBe(true);
      expect(isBodyCaptureEnabled({ allowlist: ['/user/id'] })).toBe(true);
    });

    it('returns false when enabled is false', () => {
      expect(isBodyCaptureEnabled({ allowlist: ['/user/id'], enabled: false })).toBe(false);
    });
  });

  describe('applyBodyMasking', () => {
    it('returns full body when no lists are configured', () => {
      const body = '{"email":"secret@example.com","id":1}';
      expect(applyBodyMasking(body, [], [])).toBe(body);
    });

    it('excludes nested fields when only excludelist is set', () => {
      const body = '{"variables":{"input":{"customer":{"email":"secret@example.com"}}},"id":1}';
      const result = applyBodyMasking(body, [], ['/variables/input/customer/email']);
      expect(result).toBe('{"id":1}');
    });

    it('keeps only allowlisted fields', () => {
      const body = '{"email":"secret@example.com","id":1}';
      const result = applyBodyMasking(body, ['/id'], []);
      expect(result).toBe('{"id":1}');
    });

    it.each(['text', '<html></html>', 'name=value', '{', '"string"', '1', 'true', 'false', 'null', ''])(
      'omits %j only when a list is configured',
      (body) => {
        expect(applyBodyMasking(body, [], [])).toBe(body);
        expect(applyBodyMasking(body, ['/id'], [])).toBeUndefined();
        expect(applyBodyMasking(body, [], ['/id'])).toBeUndefined();
      },
    );

    it('preserves pruned objects and arrays, including empty results', () => {
      const body = '[{"nested":{"id":1,"other":2}},{"nested":{"id":3}}]';
      expect(applyBodyMasking(body, ['/*/nested/**'], ['/*/nested/other'])).toBe(
        '[{"nested":{"id":1}},{"nested":{"id":3}}]',
      );
      expect(applyBodyMasking('{"id":1}', [], ['/id'])).toBe('{}');
      expect(applyBodyMasking('[]', ['/id'], [])).toBe('[]');
    });

    it('omits the body when pruning throws', () => {
      jest.spyOn(AnalyticsCore, 'pruneJson').mockImplementationOnce(() => {
        throw new Error('pruning failed');
      });
      expect(applyBodyMasking('{"id":1}', ['/id'], [])).toBeUndefined();
    });
  });

  describe('captureSerializedBody', () => {
    it.each([
      { excludelist: ['/current'], expected: '{"legacy":1}' },
      { excludelist: [], expected: '{"current":2}' },
      { excludelist: undefined, expected: '{"current":2}' },
    ])('uses the first nonempty exclusion list for $excludelist', ({ excludelist, expected }) => {
      const config = { excludelist, blocklist: ['/legacy'] };
      const truncate = jest.fn((value: string) => ({ value, truncated: false }));
      expect(captureSerializedBody('text', config, 100, truncate)).toBeUndefined();
      expect(truncate).not.toHaveBeenCalled();
      expect(captureSerializedBody('{"legacy":1,"current":2}', config, 100, truncate)?.value).toBe(expected);
    });

    it('masks then truncates serialized bodies', () => {
      const truncate = jest.fn((value: string) => ({ value: value.slice(0, 5), truncated: true }));
      const result = captureSerializedBody(
        '{"password":"secret","id":1}',
        { excludelist: ['/password'] },
        10,
        truncate,
      );

      expect(truncate).toHaveBeenCalledWith('{"id":1}', 10);
      expect(result).toEqual({ value: '{"id"', truncated: true });
    });
  });

  describe('getBodyMaskingLists', () => {
    it('returns empty lists for boolean configs', () => {
      expect(getBodyMaskingLists(true)).toEqual({ allowlist: [], excludelist: [] });
    });

    it('returns configured lists for object configs', () => {
      expect(getBodyMaskingLists({ allowlist: ['/id'], excludelist: ['/password'] })).toEqual({
        allowlist: ['/id'],
        excludelist: ['/password'],
      });
      expect(getBodyMaskingLists({ allowlist: ['/id'] })).toEqual({
        allowlist: ['/id'],
        excludelist: [],
      });
    });

    it('uses blocklist when excludelist is undefined', () => {
      expect(getBodyMaskingLists({ allowlist: ['/id'], blocklist: ['/password'] })).toEqual({
        allowlist: ['/id'],
        excludelist: ['/password'],
      });
    });

    it('prefers excludelist over blocklist', () => {
      expect(
        getBodyMaskingLists({
          allowlist: ['/id'],
          excludelist: ['/password'],
          blocklist: ['/ignore-me'],
        }),
      ).toEqual({
        allowlist: ['/id'],
        excludelist: ['/password'],
      });
    });
  });
});
