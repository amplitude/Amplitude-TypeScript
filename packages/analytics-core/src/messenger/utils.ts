/* eslint-disable no-restricted-globals */

/**
 * Dynamically loads an external script by appending a <script> tag to the document head.
 * Reuses existing script tags for requests without an integrity hash.
 */
export const asyncLoadScript = (url: string, integrity?: string): Promise<{ status: boolean }> => {
  // An existing tag's presence does not confirm that the browser verified its integrity.
  if (!integrity && document.querySelector(`script[src="${CSS.escape(url)}"]`)) {
    return Promise.resolve({ status: true });
  }

  return new Promise((resolve, reject) => {
    try {
      const scriptElement = document.createElement('script');
      scriptElement.type = 'text/javascript';
      scriptElement.async = true;
      if (integrity) {
        scriptElement.setAttribute('integrity', integrity);
        scriptElement.crossOrigin = 'anonymous';
      }
      scriptElement.src = url;
      scriptElement.addEventListener(
        'load',
        () => {
          resolve({ status: true });
        },
        { once: true },
      );
      scriptElement.addEventListener('error', () => {
        scriptElement.remove();
        reject({
          status: false,
          message: `Failed to load the script ${url}`,
        });
      });
      /* istanbul ignore next */
      document.head?.appendChild(scriptElement);
    } catch (error) {
      /* istanbul ignore next */
      reject(error);
    }
  });
};

/**
 * Generates a simple unique ID for message request/response correlation.
 */
export function generateUniqueId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
