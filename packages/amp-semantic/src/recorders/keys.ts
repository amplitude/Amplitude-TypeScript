import { getHelpers } from '../helpers';
import type { SemanticRecorder } from '../types';

const NON_CHARACTER =
  /^(Escape|Enter|Tab|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|F[1-9]|F1[0-2])$/;
const SHORTCUT = /^[kpf]$/i;

/** Explicit allowlists, never a stream of typed characters or input contents. */
export const keysRecorder: SemanticRecorder = {
  families: ['keys'],
  setup(context) {
    const { document } = context.host;
    const helpers = context.helpers ?? getHelpers(context.host);
    const onKey = (event: KeyboardEvent) => {
      if (
        !context.enabled('keys') ||
        event.repeat ||
        event.isComposing ||
        event.keyCode === 229 ||
        event.getModifierState('AltGraph')
      )
        return;
      let key = event.key;
      if (!NON_CHARACTER.test(key)) {
        // Alt/AltGraph can produce characters; accept only deliberate Ctrl/Meta commands.
        if (event.altKey || event.ctrlKey === event.metaKey || !SHORTCUT.test(key)) return;
        key = key.toUpperCase();
      }
      const path = event.composedPath();
      const elements = path.filter((node): node is Element => (node as Node).nodeType === 1);
      const target = elements[0];
      if (!target || elements.some((element) => helpers.blocked(element))) return;
      if (target.matches('input[type="password"], input[type="hidden"], input[data-rr-is-password]')) return;
      if (!context.canEmit('keys')) return;
      const description = helpers.name(target);
      // The composed path crosses shadow hosts; closest() does not. The first
      // contenteditable value on that path determines whether editing is inherited.
      const editableAncestor = elements.find((element) => element.hasAttribute('contenteditable'));
      const editable = editableAncestor !== undefined && editableAncestor.getAttribute('contenteditable') !== 'false';
      // Exclude editable contents and input/button values from target names.
      const suppressName =
        description.source === 'value' ||
        (description.source === 'text' &&
          (editable || elements.some((element) => element.matches('input,textarea,select'))));
      context.emit('keys', {
        key: [
          event.ctrlKey ? 'Ctrl' : '',
          event.metaKey ? 'Meta' : '',
          event.altKey ? 'Alt' : '',
          event.shiftKey ? 'Shift' : '',
          key,
        ]
          .filter(Boolean)
          .join('+'),
        target: {
          id: helpers.id(target),
          role: helpers.role(target),
          name: suppressName ? null : description.name,
          name_source: suppressName ? 'masked' : description.source,
          states: helpers.states(target),
        },
      });
    };
    const cleanup = () => document.removeEventListener('keydown', onKey, true);
    document.addEventListener('keydown', onKey, true);
    return cleanup;
  },
};
