import assert from 'node:assert/strict';
import { captureDraft, restoreDraft } from '../assets/draft-state.js';
import { isStandaloneAnswerAction } from '../assets/exercise-frame.js';

const control = (tag, type, value = '', opts = {}) => ({
  tagName: tag, type, value, id: opts.id || '', name: opts.name || '', checked: !!opts.checked,
  textContent: opts.text || '', isContentEditable: false, dataset: {}, events: [],
  getAttribute: (key) => opts[key] ?? null,
  classList: { contains: () => false },
  matches(selector) { return selector.includes('input[type=radio]') && ['radio', 'checkbox'].includes(type) || selector.includes('textarea') && tag === 'TEXTAREA'; },
  closest: () => null,
  dispatchEvent(event) { this.events.push(event.type); },
  click() { this.clicked = true; },
});
function mockDoc(fields, choices = [], slots = [], chips = []) {
  return {
    body: {}, defaultView: { Event },
    querySelectorAll(selector) {
      if (selector.startsWith('textarea')) return fields;
      if (selector === '.slot') return slots;
      if (selector === '.chip[data-word]') return chips;
      if (selector.startsWith('button.choice')) return choices;
      return [];
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0]; },
  };
}
const a = control('TEXTAREA', 'textarea', 'An unfinished answer.');
const b = control('INPUT', 'text', 'shall ask');
const radio = control('INPUT', 'radio', 'yes', { name: 'q1', checked: true });
const choice = control('BUTTON', 'button', '', { text: 'B', 'aria-pressed': 'true' });
const slot = control('BUTTON', 'button', '', { id: 'gap1' }); slot.dataset.word = 'get up';
const chip = control('BUTTON', 'button'); chip.dataset.word = 'get up';
const snapshot = captureDraft(mockDoc([a, b, radio], [choice], [slot], [chip]));
assert.equal(snapshot.fields.length, 3);
assert.equal(snapshot.choices.length, 1);
const a2 = control('TEXTAREA', 'textarea');
const b2 = control('INPUT', 'text');
const r2 = control('INPUT', 'radio', 'yes', { name: 'q1' });
const c2 = control('BUTTON', 'button', '', { text: 'B' }); // some exercises add aria-pressed only after the first click
const s2 = control('BUTTON', 'button', '', { id: 'gap1' });
const chip2 = control('BUTTON', 'button'); chip2.dataset.word = 'get up';
assert.equal(restoreDraft(mockDoc([a2, b2, r2], [c2], [s2], [chip2]), [{ draft_state: snapshot }]), true);
assert.equal(a2.value, 'An unfinished answer.');
assert.equal(b2.value, 'shall ask');
assert.equal(r2.checked, true);
assert.deepEqual(a2.events, ['input', 'change']);
assert.equal(c2.clicked, true);
assert.equal(s2.clicked, true);
assert.equal(chip2.clicked, true);
const old = control('TEXTAREA', 'textarea', '', { id: 'writing' });
restoreDraft(mockDoc([old]), [{ field: 'writing', a: 'Older draft' }]);
assert.equal(old.value, 'Older draft');
assert.equal(captureDraft(mockDoc([])), null);
for (const label of ['Download my answers', 'Save my answer', '💾 Save your answers', 'Download answers (TXT)', 'Finish lesson']) assert.equal(isStandaloneAnswerAction(label), true, label);
for (const label of ['Check answers', 'Show answer', 'Clear answers', 'Download', 'Download recording', 'Record your answer', 'Listen', 'Send via WhatsApp']) assert.equal(isStandaloneAnswerAction(label), false, label);
console.log('Duplicate standalone controls recognized; educational and recording controls remain.');
console.log('Draft capture and restore passed (text, anonymous fields, radio, choices, word bank, legacy fields).');
