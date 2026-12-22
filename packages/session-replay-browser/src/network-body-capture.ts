import { pruneJson } from '@amplitude/analytics-core';

export type BodyCaptureRuleConfig =
  | boolean
  | {
      enabled?: boolean;
      allowlist?: string[];
      /** @deprecated use excludelist */
      blocklist?: string[];
      excludelist?: string[];
    };

export const isBodyCaptureEnabled = (config: BodyCaptureRuleConfig | undefined): boolean => {
  if (config === undefined) {
    return false;
  }
  if (typeof config === 'boolean') {
    return config;
  }
  return config.enabled !== false;
};

export const getBodyMaskingLists = (
  config: BodyCaptureRuleConfig | undefined,
): { allowlist: string[]; excludelist: string[] } => {
  if (typeof config === 'object' && config !== null) {
    return {
      allowlist: config.allowlist ?? [],
      excludelist: config.excludelist?.length ? config.excludelist : config.blocklist ?? [],
    };
  }
  return { allowlist: [], excludelist: [] };
};

export const applyBodyMasking = (
  serialized: string,
  allowlist: string[],
  excludelist: string[],
): string | undefined => {
  if (allowlist.length === 0 && excludelist.length === 0) {
    return serialized;
  }

  const effectiveAllowlist = allowlist.length > 0 ? allowlist : ['/**'];

  try {
    const json = JSON.parse(serialized) as Record<string, unknown>;
    if (json === null || typeof json !== 'object') return undefined;
    pruneJson(json, effectiveAllowlist, excludelist);
    return JSON.stringify(json);
  } catch {
    return undefined;
  }
};

export const captureSerializedBody = (
  serialized: string,
  config: BodyCaptureRuleConfig | undefined,
  maxBytes: number,
  truncate: (value: string, max: number) => { value: string; truncated: boolean },
): { value: string; truncated: boolean } | undefined => {
  const { allowlist, excludelist } = getBodyMaskingLists(config);
  const masked = applyBodyMasking(serialized, allowlist, excludelist);
  return masked === undefined ? undefined : truncate(masked, maxBytes);
};
