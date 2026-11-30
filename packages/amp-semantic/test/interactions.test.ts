import { isMasked } from '@amplitude/session-replay-dom-privacy';
import type { PrivacyConfig } from '@amplitude/session-replay-dom-privacy';
import { createHelpers } from '../src/helpers';
import { interactionsRecorder } from '../src/recorders/interactions';
import type {
  HostSignals,
  NameSource,
  RecorderContext,
  SemanticFamily,
  SemanticHelpers,
  SemanticPayloads,
} from '../src/types';

function harness(privacy: PrivacyConfig = { defaultMaskLevel: 'medium' }, disabled: SemanticFamily[] = []) {
  const emitted: { family: SemanticFamily; payload: SemanticPayloads[SemanticFamily]; timestamp?: number }[] = [];
  let clock = 1000;
  const signals = new Map<keyof HostSignals, (event: MouseEvent) => void>();
  const ids = new WeakMap<Element, number>();
  let nextId = 1;
  const masked = (element: Element) =>
    isMasked(
      ['INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName) ? 'input' : 'text',
      privacy,
      element as HTMLElement,
      location.href,
    );
  const name = (element: Element): { name: string | null; source: NameSource } => {
    const labelled = element.getAttribute('aria-labelledby');
    const source = labelled ? document.getElementById(labelled) ?? element : element;
    if (masked(source)) return { name: null, source: 'masked' };
    const explicit = element.getAttribute('aria-label');
    return {
      name: labelled ? source.textContent : explicit ?? element.textContent,
      source: labelled ? 'aria-labelledby' : explicit ? 'aria-label' : 'text',
    };
  };
  const helpers: SemanticHelpers = {
    id: (element) => {
      if (!ids.has(element)) ids.set(element, nextId++);
      return ids.get(element) ?? null;
    },
    blocked: (element) => !!element.closest('.amp-block'),
    masked,
    name,
    text: (element, value = element.textContent) => (masked(element) ? null : value),
    role: (element) => element.tagName.toLowerCase(),
    states: () => [],
    describe: (element) => ({
      id: helpers.id(element),
      role: helpers.role(element),
      name: name(element).name,
      name_source: name(element).source,
    }),
    actionable: (element) => element.closest('button') ?? element,
    container: () => null,
    visible: () => true,
    heading: () => null,
    url: () => '/page',
    attributes: () => ({}),
  };
  const context: RecorderContext & { helpers: SemanticHelpers } = {
    onCleanup: () => undefined,
    canEmit: () => true,
    hasCapacity: () => true,
    host: {
      document,
      window,
      emit: () => undefined,
      getNodeId: () => 1,
      getPrivacy: () => privacy,
      getUrl: () => location.href,
      sdk: 'test',
      getSelector: jest.fn(() => '#fallback'),
    },
    helpers,
    now: () => clock,
    enabled: (family) => !disabled.includes(family),
    emit: (family, payload, timestamp) => {
      emitted.push({ family, payload, timestamp });
      return true;
    },
    on: (signal, callback) => {
      signals.set(signal, callback as (event: MouseEvent) => void);
      return () => {
        signals.delete(signal);
      };
    },
    subscribe: () => () => undefined,
    dropped: () => ({}),
    clearDropped: () => undefined,
  };
  return {
    context,
    emitted,
    signals,
    setClock: (value: number) => {
      clock = value;
    },
    start: () => interactionsRecorder.setup(context),
  };
}

function dispatch(element: Element, type: string) {
  element.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
}

function enterToSubmit(input: Element) {
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

describe('interactions recorder', () => {
  let cleanup: (() => void) | undefined;
  test('skips selector, heading, name and field payload work after capacity is exhausted', () => {
    const h = harness();
    h.context.canEmit = () => false;
    const describe = jest.spyOn(h.context.helpers, 'describe');
    const heading = jest.spyOn(h.context.helpers, 'heading');
    cleanup = h.start();
    document.body.innerHTML = '<button>Go</button><input aria-label="Email">';
    document.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    dispatch(document.querySelector('input')!, 'change');
    expect(describe).not.toHaveBeenCalled();
    expect(heading).not.toHaveBeenCalled();
    expect(h.context.host.getSelector).not.toHaveBeenCalled();
    expect(h.emitted).toHaveLength(0);
  });
  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
  });
  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    jest.useRealTimers();
  });

  it('captures actionable click metadata synchronously and uses the entry timestamp', () => {
    document.body.innerHTML = '<button data-amp-key="save"><span>Save</span></button>';
    const h = harness();
    h.context.helpers.heading = () => {
      h.setClock(1005);
      return 'Page';
    };
    cleanup = h.start();
    document.querySelector('span')?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, ctrlKey: true }));
    expect(h.emitted).toEqual([
      {
        family: 'click',
        timestamp: 1000,
        payload: expect.objectContaining({
          role: 'button',
          name: 'Save',
          key: 'save',
          keyboard: false,
          modifiers: ['ctrl'],
          trusted: false,
        }),
      },
    ]);
    expect(h.context.host.getSelector).not.toHaveBeenCalled();
  });

  it('filters auxclick to middle button, ignores blocked elements and handles finder failure', () => {
    document.body.innerHTML = '<button id=":r2:">Save</button><div class="amp-block"><button>Secret</button></div>';
    const h = harness();
    h.context.host.getSelector = () => {
      throw new Error('timeout');
    };
    cleanup = h.start();
    const button = document.querySelector('button') as HTMLButtonElement;
    button.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 2 }));
    button.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    (document.querySelector('.amp-block button') as HTMLButtonElement).click();
    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0].payload).toMatchObject({ key: null, selector: null });
  });

  it('uses host-forwarded clicks without adding another click listener', () => {
    document.body.innerHTML = '<button>Save</button>';
    const h = harness();
    h.context.host.externalClicks = true;
    const add = jest.spyOn(document, 'addEventListener');
    cleanup = h.start();
    expect(add.mock.calls.map(([type]) => type)).not.toContain('click');
    const button = document.querySelector('button') as HTMLButtonElement;
    const event = new MouseEvent('click');
    Object.defineProperty(event, 'target', { value: button });
    h.signals.get('click')?.(event);
    expect(h.emitted).toHaveLength(1);
    cleanup();
    expect(h.signals.size).toBe(0);
  });

  it('retains middle clicks when the host forwards only primary clicks', () => {
    document.body.innerHTML = '<button>Save</button>';
    const h = harness();
    h.context.host.externalClicks = true;
    h.context.host.externalAuxClicks = false;
    const add = jest.spyOn(document, 'addEventListener');
    cleanup = h.start();
    expect(add.mock.calls.map(([type]) => type)).not.toContain('click');
    expect(add.mock.calls.map(([type]) => type)).toContain('auxclick');
    document.querySelector('button')!.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(h.emitted).toHaveLength(1);
  });

  it.each(['light', 'medium', 'conservative'] as const)(
    'captures only permitted native values at %s masking',
    (defaultMaskLevel) => {
      document.body.innerHTML =
        '<input type="email" aria-label="Email"><input type="password"><input type="hidden"><textarea></textarea><div contenteditable="true"></div>';
      const h = harness({ defaultMaskLevel });
      cleanup = h.start();
      const email = document.querySelector('input') as HTMLInputElement;
      email.value = 'SECRET_INVALID_EMAIL';
      dispatch(email, 'change');
      for (const input of Array.from(
        document.querySelectorAll<HTMLInputElement>('input[type=password], input[type=hidden]'),
      )) {
        input.value = 'HIDDEN_SECRET';
        dispatch(input, 'change');
      }
      const textarea = document.querySelector('textarea') as HTMLTextAreaElement;
      textarea.value = 'Public textarea';
      dispatch(textarea, 'change');
      const editable = document.querySelector('[contenteditable]') as HTMLElement;
      editable.textContent = 'EDITABLE_SECRET';
      dispatch(editable, 'focusout');
      expect(h.emitted).toHaveLength(3);
      expect(JSON.stringify(h.emitted)).not.toMatch(/SECRET/);
      expect((h.emitted[1].payload as SemanticPayloads['field']).value).toBe(
        defaultMaskLevel === 'light' ? 'Public textarea' : undefined,
      );
      expect(h.emitted[0].payload).toMatchObject({
        value_state: 'filled',
        valid: false,
        validity: ['typeMismatch'],
        option_label: null,
      });
    },
  );

  it('preserves long values and whitespace, deduplicates unchanged values, and reports clearing', () => {
    document.body.innerHTML = '<input><textarea></textarea>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    const input = document.querySelector('input')!;
    input.value = '  public '.repeat(2000);
    dispatch(input, 'change');
    dispatch(input, 'focusout');
    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0].payload).toHaveProperty('value', input.value);
    input.value = 'different';
    dispatch(input, 'focusout');
    expect(h.emitted[1].payload).toHaveProperty('value', 'different');
    input.value = '';
    dispatch(input, 'change');
    expect(h.emitted[2].payload).toMatchObject({ value: '', value_state: 'empty' });
    const textarea = document.querySelector('textarea')!;
    textarea.value = 'line one\n  line two';
    dispatch(textarea, 'change');
    expect(h.emitted[3].payload).toHaveProperty('value', textarea.value);
  });

  it('honors ancestor mask/unmask precedence, selectors, URL rules and policy changes', () => {
    document.body.innerHTML = '<div class="public"><input></div>';
    const privacy: PrivacyConfig = { defaultMaskLevel: 'conservative', unmaskSelector: ['.public'] };
    const h = harness(privacy);
    cleanup = h.start();
    const input = document.querySelector('input')!;
    input.value = 'allowed';
    dispatch(input, 'change');
    expect(h.emitted[0].payload).toHaveProperty('value', 'allowed');
    privacy.maskSelector = ['.public'];
    dispatch(input, 'change');
    expect(h.emitted[1].payload).not.toHaveProperty('value');
    privacy.maskSelector = [];
    privacy.unmaskSelector = [];
    input.parentElement!.className = 'amp-unmask';
    dispatch(input, 'change');
    expect(h.emitted[2].payload).toHaveProperty('value', 'allowed');
    input.className = 'amp-mask';
    dispatch(input, 'change');
    expect(h.emitted[3].payload).not.toHaveProperty('value');
    input.className = '';
    input.parentElement!.className = '';
    privacy.urlMaskLevels = [{ match: '*', maskLevel: 'light' }];
    dispatch(input, 'change');
    expect(h.emitted[4].payload).toHaveProperty('value', 'allowed');
    privacy.urlMaskLevels = [{ match: '*', maskLevel: 'medium' }];
    dispatch(input, 'change');
    expect(h.emitted[5].payload).not.toHaveProperty('value');
  });

  it('excludes passwords, revealed passwords, hidden fields, files and non-scalar values even when unmasked', () => {
    document.body.innerHTML =
      '<div class="amp-unmask"><input type="password"><input data-rr-is-password type="text"><input type="hidden"><input type="file"><input type="checkbox" value="SECRET"><input type="radio" value="SECRET"><select><option value="SECRET">Public</option></select><div contenteditable>SECRET</div><input class="amp-block"></div>';
    const h = harness();
    cleanup = h.start();
    document.querySelectorAll('input,select,[contenteditable]').forEach((element) => dispatch(element, 'focusout'));
    expect(h.emitted).toHaveLength(5);
    h.emitted.forEach((entry) => expect(entry.payload).not.toHaveProperty('value'));
    expect(JSON.stringify(h.emitted)).not.toContain('SECRET');
  });

  it('masks light-level sensitive inputs unless explicitly unmasked by policy', () => {
    document.body.innerHTML = '<input type="email"><input type="tel"><input autocomplete="cc-number">';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.querySelectorAll('input').forEach((input) => {
      input.value = 'sensitive';
      dispatch(input, 'change');
    });
    h.emitted.forEach((entry) => expect(entry.payload).not.toHaveProperty('value'));
    const input = document.querySelector('input')!;
    input.className = 'amp-unmask';
    dispatch(input, 'change');
    expect(h.emitted[3].payload).toHaveProperty('value', 'sensitive');
  });

  it('emits fresh field states and consistent ARIA validity without requiring a value change', () => {
    document.body.innerHTML = '<input aria-label="Notes" required readonly aria-expanded="false">';
    const h = harness({ defaultMaskLevel: 'light' });
    h.context.helpers = createHelpers(h.context.host);
    cleanup = h.start();
    const input = document.querySelector('input')!;
    input.value = 'same value';
    dispatch(input, 'change');
    expect(h.emitted[0].payload).toMatchObject({
      name: 'Notes',
      name_source: 'aria-label',
      states: ['required', 'collapsed', 'readonly'],
      valid: true,
    });
    input.setAttribute('aria-invalid', 'grammar');
    input.setAttribute('aria-expanded', 'true');
    dispatch(input, 'focusout');
    expect(h.emitted[1].payload).toMatchObject({
      states: ['required', 'invalid', 'expanded', 'readonly'],
      valid: false,
      validity: ['ariaInvalid'],
    });
    input.setAttribute('aria-invalid', 'spelling');
    dispatch(input, 'focusout');
    expect(h.emitted).toHaveLength(2);
    input.setAttribute('aria-invalid', 'false');
    dispatch(input, 'focusout');
    expect(h.emitted[2].payload).toMatchObject({
      valid: true,
      validity: [],
      states: ['required', 'expanded', 'readonly'],
    });
  });

  it('preserves field name provenance for labels, fallback, masked and unnamed controls', () => {
    document.body.innerHTML =
      '<label for="labelled">Name</label><input id="labelled"><input placeholder="Hint"><input aria-label="PRIVATE" class="amp-mask"><input><div contenteditable role="textbox">PRIVATE</div><div contenteditable role="button">PRIVATE</div>';
    const h = harness({ defaultMaskLevel: 'light' });
    h.context.helpers = createHelpers(h.context.host);
    cleanup = h.start();
    document.querySelectorAll('input,[contenteditable]').forEach((element) => dispatch(element, 'focusout'));
    expect(h.emitted.map((entry) => (entry.payload as SemanticPayloads['field']).name_source)).toEqual([
      'label-for',
      'placeholder',
      'masked',
      'unnamed',
      'unnamed',
      'masked',
    ]);
    expect(JSON.stringify(h.emitted)).not.toContain('PRIVATE');
  });

  it('deduplicates unchanged field events and reports a changed state immediately', () => {
    document.body.innerHTML = '<input aria-label="Name">';
    const h = harness();
    cleanup = h.start();
    const input = document.querySelector('input') as HTMLInputElement;
    dispatch(input, 'change');
    dispatch(input, 'focusout');
    dispatch(input, 'change');
    expect(h.emitted).toHaveLength(1);
    input.value = 'private';
    dispatch(input, 'focusout');
    expect(h.emitted).toHaveLength(2);
    h.setClock(2000);
    dispatch(input, 'focusout');
    expect(h.emitted).toHaveLength(2);
    dispatch(input, 'change');
    expect(h.emitted).toHaveLength(3);
  });

  it.each(['checkbox', 'radio'])('captures both %s states even when labels are masked', (type) => {
    document.body.innerHTML = `<input type="${type}" value="PRIVATE_VALUE" aria-label="PRIVATE_LABEL">`;
    const h = harness({ defaultMaskLevel: 'conservative' });
    cleanup = h.start();
    const input = document.querySelector('input') as HTMLInputElement;
    dispatch(input, 'change');
    input.checked = true;
    dispatch(input, 'change');
    dispatch(input, 'focusout');
    input.checked = false;
    dispatch(input, 'change');
    expect(h.emitted.map((entry) => (entry.payload as SemanticPayloads['field']).checked)).toEqual([
      false,
      true,
      false,
    ]);
    expect(h.emitted.map((entry) => (entry.payload as SemanticPayloads['field']).value_state)).toEqual([
      'empty',
      'filled',
      'empty',
    ]);
    expect(JSON.stringify(h.emitted)).not.toContain('PRIVATE');
  });

  it('omits checked from non-checkable fields and skips blocked checkboxes', () => {
    document.body.innerHTML =
      '<input><select><option>A</option></select><textarea></textarea><div class="amp-block"><input type="checkbox"></div>';
    const h = harness();
    cleanup = h.start();
    document.querySelectorAll('input,select,textarea').forEach((element) => dispatch(element, 'change'));
    expect(h.emitted).toHaveLength(3);
    h.emitted.forEach((entry) => expect(entry.payload).not.toHaveProperty('checked'));
  });

  it('keeps distinct unknown nodes separate when deduplicating', () => {
    document.body.innerHTML = '<input><input>';
    const h = harness();
    h.context.helpers.id = () => null;
    cleanup = h.start();
    document.querySelectorAll('input').forEach((element) => dispatch(element, 'change'));
    expect(h.emitted).toHaveLength(2);
  });

  it('masks selected options and labels at their source element', () => {
    document.body.innerHTML =
      '<select><option class="amp-mask">PRIVATE_OPTION</option></select><input type="checkbox" aria-labelledby="label" checked><span id="label" class="amp-mask">PRIVATE_LABEL</span>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.querySelectorAll('select, input').forEach((element) => dispatch(element, 'change'));
    expect(h.emitted.map((entry) => (entry.payload as SemanticPayloads['field']).option_label)).toEqual([null, null]);
    expect(JSON.stringify(h.emitted)).not.toMatch(/PRIVATE/);
  });

  it('fails closed when field URL or privacy lookup throws', () => {
    document.body.innerHTML = '<input aria-label="Account" value="PRIVATE_VALUE">';
    const h = harness({ defaultMaskLevel: 'light' });
    h.context.host.getUrl = () => {
      throw new Error('URL unavailable');
    };
    h.context.helpers = createHelpers(h.context.host);
    cleanup = h.start();
    dispatch(document.querySelector('input') as HTMLInputElement, 'change');
    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0].payload).toMatchObject({ masked: true });
    expect(JSON.stringify(h.emitted)).not.toContain('PRIVATE_VALUE');
    h.context.host.getPrivacy = () => {
      throw new Error('Privacy unavailable');
    };
    dispatch(document.querySelector('input') as HTMLInputElement, 'change');
    expect(h.emitted).toHaveLength(1);
  });

  it('emits submits before the next task and reads defaultPrevented after form handlers', () => {
    document.body.innerHTML = '<form aria-label="Create"><button>Save</button></form>';
    const h = harness();
    cleanup = h.start();
    const form = document.querySelector('form') as HTMLFormElement;
    form.addEventListener('submit', (event) => event.preventDefault());
    dispatch(form, 'submit');
    expect(h.emitted[0]).toMatchObject({
      family: 'submit',
      payload: { valid: true, prevented: true, form: { name: 'Create' } },
    });
    expect(h.emitted).toHaveLength(1);
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(1);
    cleanup();
    dispatch(form, 'submit');
    expect(h.emitted).toHaveLength(1);
  });

  it('emits an uncanceled native submit before navigation can discard the fallback task', () => {
    document.body.innerHTML = '<form><button>Save</button></form>';
    const h = harness();
    cleanup = h.start();
    dispatch(document.querySelector('form') as HTMLFormElement, 'submit');
    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0].payload).toMatchObject({ prevented: false });
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(1);
  });

  it('reports invalid controls on a submit that bypasses browser validation', () => {
    document.body.innerHTML =
      '<form novalidate><input type="email" required aria-label="Email"><button>Save</button></form>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    const input = document.querySelector('input') as HTMLInputElement;
    Object.defineProperty(input, 'validationMessage', {
      get: () => {
        throw new Error('must not read');
      },
    });
    dispatch(document.querySelector('form') as HTMLFormElement, 'submit');
    expect(h.emitted[0].payload).toMatchObject({
      valid: false,
      invalid_fields: [{ name: null, validity: ['valueMissing'] }],
    });
  });

  it('skips valid controls and caps invalid details on a submitted form', () => {
    document.body.innerHTML =
      '<form novalidate><input aria-label="Complete" required value="done">' +
      '<fieldset></fieldset>' +
      Array.from({ length: 11 }, (_, i) => `<input aria-label="Missing ${i}" required>`).join('') +
      '<button>Save</button></form>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();

    dispatch(document.querySelector('form') as HTMLFormElement, 'submit');

    expect((h.emitted[0].payload as SemanticPayloads['submit']).valid).toBe(false);
    expect((h.emitted[0].payload as SemanticPayloads['submit']).invalid_fields).toHaveLength(10);
  });

  it('coalesces validation events dispatched by a real submit handler', () => {
    document.body.innerHTML = '<form novalidate><input required><button>Save</button></form>';
    const h = harness();
    cleanup = h.start();
    const form = document.querySelector('form') as HTMLFormElement;
    form.addEventListener('submit', () => form.checkValidity());

    dispatch(form, 'submit');
    jest.runOnlyPendingTimers();

    expect(h.emitted.filter((event) => event.family === 'submit')).toHaveLength(1);
    expect((h.emitted[0].payload as SemanticPayloads['submit']).valid).toBe(false);
  });

  it('uses a deferred fallback when a submit handler stops propagation', () => {
    document.body.innerHTML = '<form><button>Save</button></form>';
    const h = harness();
    cleanup = h.start();
    const form = document.querySelector('form') as HTMLFormElement;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    dispatch(form, 'submit');
    expect(h.emitted).toHaveLength(0);
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0].payload).toMatchObject({ prevented: true });
  });

  it('flushes a stopped-propagation native submit before page navigation', () => {
    document.body.innerHTML = '<form><button>Save</button></form>';
    const h = harness();
    cleanup = h.start();
    const form = document.querySelector('form') as HTMLFormElement;
    form.addEventListener('submit', (event) => event.stopPropagation());
    dispatch(form, 'submit');
    expect(h.emitted).toHaveLength(0);

    window.dispatchEvent(new Event('pagehide'));

    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0].payload).toMatchObject({ prevented: false });
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(1);
  });

  it('batches invalid fields from submit attempts per form and caps at ten', () => {
    document.body.innerHTML =
      '<form aria-label="First">' +
      '<input type="email" required>'.repeat(12) +
      '</form><form aria-label="Second"><input required></form>';
    const h = harness();
    cleanup = h.start();
    for (const form of Array.from(document.querySelectorAll('form'))) {
      form.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    }
    for (const input of Array.from(document.querySelectorAll('input'))) {
      Object.defineProperty(input, 'validationMessage', {
        get: () => {
          throw new Error('must not read');
        },
      });
      dispatch(input, 'invalid');
    }
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(2);
    expect((h.emitted[0].payload as SemanticPayloads['submit']).invalid_fields).toHaveLength(10);
    expect(h.emitted[0].payload).toMatchObject({ valid: false, prevented: true });
    expect((h.emitted[1].payload as SemanticPayloads['submit']).invalid_fields).toHaveLength(1);
  });

  it('does not classify standalone validation as a submit', () => {
    document.body.innerHTML = '<form><input required></form>';
    const h = harness();
    cleanup = h.start();
    document.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    (document.querySelector('form') as HTMLFormElement).checkValidity();
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(0);
  });

  it('captures a blocked submit after clicking a submit button with click capture disabled', () => {
    document.body.innerHTML = '<form><input required><button>Save</button></form>';
    const h = harness({}, ['click']);
    cleanup = h.start();
    const button = document.querySelector('button')!;
    button.addEventListener('click', (event) => event.preventDefault());
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    dispatch(document.querySelector('input')!, 'invalid');
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(1);
    expect(h.emitted[0]).toMatchObject({ family: 'submit', payload: { valid: false, prevented: true } });
  });

  it('honors attribute masking for stable keys and avoids generated IDs', () => {
    document.body.innerHTML = '<button data-testid="PRIVATE_KEY" id="item1234">Save</button>';
    const h = harness({ defaultMaskLevel: 'conservative', maskAttributes: ['data-testid'] });
    cleanup = h.start();
    (document.querySelector('button') as HTMLButtonElement).click();
    expect(h.emitted[0].payload).toMatchObject({ key: null, name: null, name_source: 'masked', selector: '#fallback' });
    expect(JSON.stringify(h.emitted)).not.toContain('PRIVATE_KEY');
  });

  it('omits blocked fields and reports unmasked selected labels', () => {
    document.body.innerHTML =
      '<div class="amp-block"><input></div><select><option value="SECRET_VALUE">Visible label</option></select><input type="checkbox" aria-label="Agree" checked>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.querySelectorAll('input, select').forEach((element) => dispatch(element, 'change'));
    expect(h.emitted).toHaveLength(2);
    expect((h.emitted[0].payload as SemanticPayloads['field']).option_label).toBe('Visible label');
    expect((h.emitted[1].payload as SemanticPayloads['field']).option_label).toBe('Agree');
    expect(JSON.stringify(h.emitted)).not.toContain('SECRET_VALUE');
  });

  it('rechecks privacy after submit handlers and before the emit', () => {
    document.body.innerHTML =
      '<form aria-label="PRIVATE_FORM"><button aria-label="PRIVATE_BUTTON">Save</button></form>';
    const h = harness();
    cleanup = h.start();
    const form = document.querySelector('form') as HTMLFormElement;
    const event = new Event('submit', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'submitter', { value: form.querySelector('button') });
    form.addEventListener('submit', () => form.classList.add('amp-mask'));
    form.dispatchEvent(event);
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(1);
    expect(JSON.stringify(h.emitted)).not.toMatch(/PRIVATE/);
    const payload = h.emitted[0].payload as SemanticPayloads['submit'];
    expect(Object.keys(payload.submitter ?? {}).sort()).toEqual(['id', 'name', 'role']);
  });

  it('does not attach listeners for disabled families', () => {
    const h = harness({}, ['click', 'field', 'submit']);
    const add = jest.spyOn(document, 'addEventListener');
    cleanup = h.start();
    expect(add).not.toHaveBeenCalled();
  });

  it('removes all listeners and pending invalid batches during teardown', () => {
    document.body.innerHTML = '<form><input required></form><button>Click</button>';
    const h = harness();
    cleanup = h.start();
    const input = document.querySelector('input') as Element;
    enterToSubmit(input);
    dispatch(input, 'invalid');
    cleanup();
    jest.runOnlyPendingTimers();
    dispatch(document.querySelector('input') as Element, 'change');
    (document.querySelector('button') as HTMLButtonElement).click();
    expect(h.emitted).toHaveLength(0);
  });

  it('handles text node clicks, modifiers, long keys, blocked ancestors, and missing targets', () => {
    document.body.innerHTML = '<button><span>Continue</span></button>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    const button = document.querySelector('button')!;
    button.firstChild!.firstChild!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, altKey: true, metaKey: true, shiftKey: true }),
    );
    expect(h.emitted[0].payload).toMatchObject({ modifiers: ['alt', 'meta', 'shift'] });
    button.setAttribute('data-amp-key', 'x'.repeat(100));
    dispatch(button, 'click');
    expect(h.emitted[1].payload).toMatchObject({ key: 'x'.repeat(100) });
    const blocked = document.createElement('button');
    blocked.className = 'amp-block';
    h.context.helpers.actionable = () => blocked;
    dispatch(button, 'click');
    expect(h.emitted).toHaveLength(2);
    cleanup();
    const forwarded = harness();
    forwarded.context.host.externalClicks = true;
    cleanup = forwarded.start();
    forwarded.signals.get('click')!(new MouseEvent('click'));
    expect(forwarded.emitted).toHaveLength(0);
  });

  it('handles empty and blocked selections, editable fields, and failed emissions', () => {
    document.body.innerHTML =
      '<select></select><select><option class="amp-block">Private</option></select>' +
      '<select><option label="Gold">A</option></select><div contenteditable="true"></div>';
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.querySelectorAll('select, div').forEach((el) => dispatch(el, 'focusout'));
    expect(h.emitted.map((e) => (e.payload as SemanticPayloads['field']).option_label)).toEqual([
      null,
      null,
      'Gold',
      null,
    ]);
    const editable = document.querySelector('div')!;
    Object.defineProperty(editable, 'textContent', { configurable: true, value: null });
    dispatch(editable, 'change');
    expect(h.emitted).toHaveLength(4);
    h.context.emit = () => false;
    dispatch(editable, 'focusout');
    const input = document.createElement('input');
    document.body.append(input);
    dispatch(input, 'change');
    dispatch(input, 'change');
    expect(h.emitted).toHaveLength(4);
    h.context.enabled = () => false;
    dispatch(input, 'change');
    expect(h.emitted).toHaveLength(4);
  });

  it('uses submit controls as fallback names and rechecks deferred capacity and privacy', () => {
    document.body.innerHTML = '<form><button aria-label="Save"></button><input required></form>';
    const h = harness({ defaultMaskLevel: 'light' });
    const originalName = h.context.helpers.name;
    h.context.helpers.name = (element) =>
      element.tagName === 'FORM' ? { name: null, source: 'unnamed' } : originalName(element);
    const originalDescribe = h.context.helpers.describe;
    h.context.helpers.describe = (element) =>
      element.tagName === 'FORM'
        ? { id: h.context.helpers.id(element), role: 'form', name: null, name_source: 'unnamed' }
        : originalDescribe(element);
    cleanup = h.start();
    const form = document.querySelector('form')!;
    const button = form.querySelector('button')!;
    const submit = new Event('submit', { bubbles: true });
    Object.defineProperty(submit, 'submitter', { value: button });
    form.dispatchEvent(submit);
    jest.runOnlyPendingTimers();
    expect((h.emitted[0].payload as SemanticPayloads['submit']).form.name).toBe('Save');
    dispatch(form, 'submit');
    jest.runOnlyPendingTimers();
    expect((h.emitted[1].payload as SemanticPayloads['submit']).form.name).toBe('Save');
    button.className = 'amp-block';
    dispatch(form, 'submit');
    jest.runOnlyPendingTimers();
    expect((h.emitted[2].payload as SemanticPayloads['submit']).form.name).toBeNull();
    h.context.canEmit = () => false;
    dispatch(form, 'submit');
    dispatch(form.querySelector('input')!, 'invalid');
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(3);
    h.context.canEmit = () => true;
    dispatch(form.querySelector('input')!, 'invalid');
    form.className = 'amp-block';
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(3);
  });

  it('ignores document targets and disabled families after listeners were installed', () => {
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.dispatchEvent(new MouseEvent('click'));
    document.dispatchEvent(new Event('focusout'));
    document.dispatchEvent(new Event('submit'));
    document.dispatchEvent(new Event('invalid'));
    document.body.innerHTML = '<button>Go</button><input><form><input required></form>';
    h.context.enabled = () => false;
    dispatch(document.querySelector('button')!, 'click');
    dispatch(document.querySelector('input')!, 'change');
    dispatch(document.querySelector('form')!, 'submit');
    dispatch(document.querySelector('form input')!, 'invalid');
    expect(h.emitted).toHaveLength(0);
  });

  it('rechecks disabled submit and invalid batches after they are queued', () => {
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.body.innerHTML = '<form><input required></form>';
    const form = document.querySelector('form')!;
    const input = form.querySelector('input')!;
    form.addEventListener('submit', (event) => event.stopPropagation());
    dispatch(form, 'submit');
    enterToSubmit(input);
    dispatch(input, 'invalid');
    h.context.enabled = () => false;
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(0);
  });

  it('drops invalid batches when the form is blocked or capacity is exhausted', () => {
    const h = harness({ defaultMaskLevel: 'light' });
    cleanup = h.start();
    document.body.innerHTML = '<form><input required></form>';
    const form = document.querySelector('form')!;
    const input = form.querySelector('input')!;
    enterToSubmit(input);
    dispatch(input, 'invalid');
    form.className = 'amp-block';
    jest.runOnlyPendingTimers();
    form.className = '';
    enterToSubmit(input);
    dispatch(input, 'invalid');
    h.context.canEmit = () => false;
    jest.runOnlyPendingTimers();
    expect(h.emitted).toHaveLength(0);
  });

  it('uses the browser URL fallback and ignores invalid controls outside forms', () => {
    const h = harness({ defaultMaskLevel: 'light' });
    h.context.host.getUrl = undefined;
    cleanup = h.start();
    document.body.innerHTML = '<input><form><input required></form>';
    dispatch(document.querySelector('input')!, 'change');
    dispatch(document.querySelector('input')!, 'invalid');
    expect(h.emitted).toHaveLength(1);
  });
});
