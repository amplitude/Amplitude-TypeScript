import { PrivacyConfig } from './types';
import { getEffectiveMaskLevel, maskFn, maskAttributeFn } from './policy';

export const getBlockSelectors = (config?: PrivacyConfig): string => {
  const configured = config?.blockSelector;
  const selectors = typeof configured === 'string' ? (configured ? [configured] : []) : configured ?? [];
  return [...selectors, '[data-amp-block]'].join(',');
};

export const getMaskTextSelectors = (config?: PrivacyConfig, url?: string): string => {
  // rrweb selects which text reaches the callback at recorder startup. Include all
  // text if any route can require conservative masking; callbacks resolve the URL dynamically.
  if (
    config &&
    (getEffectiveMaskLevel(url, config) === 'conservative' ||
      config.defaultMaskLevel === 'conservative' ||
      config.urlMaskLevels?.some((rule) => rule.maskLevel === 'conservative'))
  )
    return '*';
  return [
    ...(config?.maskSelector ?? []),
    '[data-amp-mask]',
    '[contenteditable]:not([contenteditable="false" i])',
  ].join(',');
};

/** Lifecycle and URL observation belong to the caller. Replace the recorder when policy changes. */
export const createPrivacyRecorderOptions = (config?: PrivacyConfig, getCurrentUrl: () => string = () => '') => {
  const blockSelector = getBlockSelectors(config);
  const maskTextSelector = getMaskTextSelectors(config, getCurrentUrl());
  return {
    // Keep rrweb's maskAllInputs list and also route hidden values through the policy.
    maskInputOptions: {
      color: true,
      date: true,
      'datetime-local': true,
      email: true,
      month: true,
      number: true,
      range: true,
      search: true,
      tel: true,
      text: true,
      time: true,
      url: true,
      week: true,
      textarea: true,
      select: true,
      password: true,
      hidden: true,
    },
    maskTextClass: 'amp-mask',
    blockClass: 'amp-block',
    blockSelector,
    maskTextSelector,
    maskInputFn: maskFn('input', config, getCurrentUrl),
    maskTextFn: maskFn('text', config, getCurrentUrl, maskTextSelector !== '*'),
    maskAttributeFn: maskAttributeFn(config, getCurrentUrl),
  };
};
