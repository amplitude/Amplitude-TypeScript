import { record } from '@amplitude/rrweb-record';
import { createPrivacyRecorderOptions } from '@amplitude/session-replay-dom-privacy';
describe('shared privacy recorder integration', () => {
  test('data attributes apply to snapshots and mutations without opting in', async () => {
    document.body.innerHTML = `
      <section data-amp-block><span>blocked_initial</span></section>
      <section data-amp-mask><span id="masked">masked_initial</span></section>
      <section class="amp-mask"><span data-amp-unmask>mask_wins</span></section>
      <input data-amp-mask placeholder="attribute_initial">
    `;
    const events: unknown[] = [];
    const stop = record({
      ...createPrivacyRecorderOptions({
        defaultMaskLevel: 'light',
        maskAttributes: ['placeholder'],
      }),
      recordAfter: 'DOMContentLoaded',
      emit: (event) => {
        events.push(event);
      },
    });
    try {
      document.dispatchEvent(new Event('DOMContentLoaded'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      const snapshot = JSON.stringify(events);
      expect(snapshot.includes('blocked_initial')).toBe(false);
      expect(snapshot.includes('masked_initial')).toBe(false);
      expect(snapshot.includes('attribute_initial')).toBe(false);
      expect(snapshot).not.toContain('mask_wins');
      events.length = 0;
      const masked = document.getElementById('masked');
      const input = document.querySelector('input');
      const blocked = document.querySelector('[data-amp-block] span');
      if (!masked || !input || !blocked) throw new Error('Missing fixture elements');
      masked.textContent = 'masked_updated';
      input.setAttribute('placeholder', 'attribute_updated');
      blocked.textContent = 'blocked_updated';
      await new Promise((resolve) => setTimeout(resolve, 0));
      const mutations = JSON.stringify(events);
      expect(mutations.includes('blocked_updated')).toBe(false);
      expect(mutations.includes('masked_updated')).toBe(false);
      expect(mutations.includes('attribute_updated')).toBe(false);
    } finally {
      stop?.();
      document.body.innerHTML = '';
    }
  });

  test('unmask attributes preserve text under conservative masking', async () => {
    document.body.innerHTML = '<span data-amp-unmask="false">visible_initial</span><span>hidden_initial</span>';
    const events: unknown[] = [];
    const stop = record({
      ...createPrivacyRecorderOptions({ defaultMaskLevel: 'conservative' }),
      emit: (event) => {
        events.push(event);
      },
    });
    try {
      document.dispatchEvent(new Event('DOMContentLoaded'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(JSON.stringify(events)).toContain('visible_initial');
      expect(JSON.stringify(events)).not.toContain('hidden_initial');
      const element = document.querySelector('[data-amp-unmask]');
      if (!element) throw new Error('Missing fixture element');
      events.length = 0;
      element.textContent = 'visible_updated';
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(JSON.stringify(events)).toContain('visible_updated');
    } finally {
      stop?.();
      document.body.innerHTML = '';
    }
  });
});

test.each(['light', 'medium', 'conservative'] as const)(
  'records fields and editable regions at %s',
  async (defaultMaskLevel) => {
    document.body.innerHTML =
      '<input type="hidden" value="field_initial"><div contenteditable="true"><b>editor_initial</b></div><span data-amp-unmask>control_initial</span>';
    const events: unknown[] = [];
    const stop = record({
      ...createPrivacyRecorderOptions({ defaultMaskLevel }),
      recordAfter: 'DOMContentLoaded',
      emit: (e) => events.push(e),
    });
    try {
      document.dispatchEvent(new Event('DOMContentLoaded'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      const check = (phase: string) => {
        const payload = JSON.stringify(events);
        expect(payload).toContain('control_' + phase);
        expect(payload).not.toContain('field_' + phase);
        expect(payload.includes('editor_' + phase)).toBe(defaultMaskLevel === 'light');
      };
      check('initial');
      events.length = 0;
      document.querySelector('input')?.setAttribute('value', 'field_updated');
      const editor = document.querySelector('b');
      if (!editor?.firstChild) throw new Error('Missing editor');
      editor.firstChild.textContent = 'editor_updated';
      editor.appendChild(document.createTextNode('editor_added'));
      const span = document.querySelector('span') as HTMLElement;
      span.textContent = 'control_updated';
      await new Promise((resolve) => setTimeout(resolve, 0));
      check('updated');
      expect(JSON.stringify(events).includes('editor_added')).toBe(defaultMaskLevel === 'light');
    } finally {
      stop?.();
      document.body.innerHTML = '';
    }
  },
);
