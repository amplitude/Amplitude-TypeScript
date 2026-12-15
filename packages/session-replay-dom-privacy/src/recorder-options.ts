import { PrivacyConfig } from './types';
import { maskFn, maskAttributeFn } from './policy';

export const getBlockSelectors = (config?: PrivacyConfig): string => {
  const configured = config?.blockSelector;
  return (typeof configured === 'string' ? (configured ? [configured] : []) : configured || [])
    .concat('[data-amp-block]')
    .join(',');
};

export const getMaskTextSelectors = (config: PrivacyConfig = {}, _url?: string): string => {
  // The callback evaluates URLs dynamically. A conservative rule anywhere requires all text.
  if (
    config.defaultMaskLevel === 'conservative' ||
    config.urlMaskLevels?.some((rule) => rule.maskLevel === 'conservative')
  )
    return '*';
  // The callback checks the nearest editing host, including nested non-editable regions.
  return (config.maskSelector || []).concat('[data-amp-mask]', '[contenteditable]').join(',');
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
