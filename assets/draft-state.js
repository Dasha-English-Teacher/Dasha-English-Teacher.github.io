// A draft keeps the actual control values as well as the human-readable answers.
// Use stable IDs where available; anonymous fields are matched by position and signature.
// Only restore via the exercise's own controls/events, never replace its HTML.
const FIELDS = 'textarea, input:not([type]), input[type=text], input[type=search], input[type=email], input[type=number], input[type=range], input[type=radio], input[type=checkbox], select, [contenteditable=true]';
const CHOICES = 'button.choice, button.option, button[data-lesson-answer][aria-pressed], .choice[role=button][aria-pressed]';
const selected = (el) => el.getAttribute('aria-pressed') === 'true' || el.classList.contains('selected') || el.classList.contains('is-selected');
const SLOTS = '.slot';
const available = (doc, selector) => [...doc.querySelectorAll(selector)].filter((el) => !el.closest('[data-story-decision]'));
const sig = (el) => [el.tagName, el.type || '', el.id || '', el.name || '', el.getAttribute('aria-label') || '', el.getAttribute('placeholder') || '',
  el.matches('input[type=radio], input[type=checkbox]') ? el.value : ''].join('|');
const choiceSig = (el) => sig(el) + '|' + el.textContent.trim();
const fieldValue = (el) => el.matches('input[type=radio],input[type=checkbox]') ? el.checked :
  el.isContentEditable ? el.textContent : el.multiple ? [...el.selectedOptions].map((o) => o.value) : el.value;
const entry = (el, i, signature, value) => ({ i, key: signature(el), value });
function matching(list, item, signature) {
  if (list[item.i] && signature(list[item.i]) === item.key) return list[item.i];
  const matches = list.filter((el) => signature(el) === item.key);
  return matches.length === 1 ? matches[0] : null;
}

export function captureDraft(doc) {
  if (!doc?.body) return null;
  const fields = available(doc, FIELDS).map((el, i) => entry(el, i, sig, fieldValue(el)));
  const choices = available(doc, CHOICES).map((el, i) => entry(el, i, choiceSig, selected(el))).filter((x) => x.value);
  const slots = (doc.querySelector('.chip[data-word]') ? available(doc, SLOTS) : []).map((el, i) => entry(el, i, sig, el.dataset.word || ''));
  return fields.length || choices.length || slots.length ? { version: 1, fields, choices, slots } : null;
}

export function restoreDraft(doc, answers = []) {
  const draft = answers.find((a) => a.draft_state?.version === 1)?.draft_state;
  const fields = available(doc, FIELDS);
  const event = (name) => new doc.defaultView.Event(name, { bubbles: true });
  const set = (el, value) => {
    if (el.matches('input[type=radio],input[type=checkbox]')) el.checked = value === true;
    else if (el.isContentEditable) el.textContent = value;
    else if (el.multiple && Array.isArray(value)) [...el.options].forEach((o) => { o.selected = value.includes(o.value); });
    else el.value = value ?? '';
    el.dispatchEvent(event('input'));
    el.dispatchEvent(event('change'));
  };
  if (!draft) {
    // Older saved work has named fields but no full control snapshot.
    let restored = false;
    for (const el of fields) {
      if (!el.matches('textarea, input:not([type]), input[type=text], [contenteditable=true]')) continue;
      const saved = answers.find((a) => a.field && a.field === (el.id || el.name));
      if (saved && saved.a !== undefined) { set(el, saved.a); restored = true; }
    }
    return restored;
  }
  for (const item of draft.fields || []) {
    const el = matching(fields, item, sig);
    if (el) set(el, item.value);
  }
  // Clicking restores the exercise's own closure state, not only its appearance.
  const choices = available(doc, CHOICES);
  for (const item of draft.choices || []) {
    const el = matching(choices, item, choiceSig);
    if (el && !selected(el)) el.click();
  }
  const slots = available(doc, SLOTS);
  for (const item of draft.slots || []) {
    const slot = matching(slots, item, sig);
    if (!slot || slot.dataset.word === item.value) continue;
    if (!item.value) { if (slot.dataset.word) slot.click(); continue; }
    const chip = [...doc.querySelectorAll('.chip[data-word]')].find((el) => el.dataset.word === item.value);
    if (chip) { chip.click(); slot.click(); }
  }
  return true;
}
