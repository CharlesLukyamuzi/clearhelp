// Validates and formats an ephemeral support draft; never sends it or stores it.
export const supportCategories = Object.freeze({
  account: 'Account & sign-in', verification: 'Verification email or code',
  ai: 'AI availability', billing: 'Billing & usage', security: 'Privacy & permissions', other: 'Other technical problem',
});
export const supportFields = Object.freeze({
  description: { label: 'Problem description', max: 1000, required: true },
  expected: { label: 'Expected behaviour', max: 600, required: true },
  actual: { label: 'Actual behaviour', max: 600, required: true },
  device: { label: 'Device and browser', max: 160, required: true },
  time: { label: 'Date, approximate time and time zone', max: 160, required: true },
  attempted: { label: 'Troubleshooting already attempted', max: 1000, required: false },
});

export function buildSupportSummary(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Provide support details.');
  if (!Object.hasOwn(supportCategories, input.category)) throw new TypeError('Choose a valid problem category.');
  const lines = ['CLEARHELP — DEMONSTRATION SUPPORT SUMMARY', 'Prepared locally. Not sent; no ticket created.',
    'Use fictional details only. Review for sensitive information before copying.', '',
    `Problem category: ${supportCategories[input.category]}`];
  for (const [name, field] of Object.entries(supportFields)) {
    const raw = input[name] ?? '';
    if (typeof raw !== 'string') throw new TypeError(`${field.label} must be text.`);
    if (raw.length > field.max) throw new RangeError(`${field.label}: use ${field.max} characters or fewer.`);
    const value = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (field.required && !value) throw new TypeError(`${field.label} is required.`);
    lines.push('', `${field.label}:`, value || 'Not specified.');
  }
  return lines.join('\n');
}

export function setupEscalation() {
  const form = document.querySelector('#support-form');
  const output = document.querySelector('#support-output');
  const summary = document.querySelector('#support-summary');
  const status = document.querySelector('#support-status');
  const copy = document.querySelector('#copy-summary');
  const invalidate = () => {
    if (!output.hidden) status.textContent = 'Details changed. Prepare a new summary when you are ready.';
    output.hidden = true;
    summary.value = '';
  };
  form.addEventListener('input', invalidate);
  form.addEventListener('change', invalidate);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      summary.value = buildSupportSummary(Object.fromEntries(new FormData(form)));
      output.hidden = false;
      status.textContent = 'Summary prepared on this page. Nothing has been submitted.';
      summary.focus();
    } catch (error) {
      output.hidden = true;
      status.textContent = error.message;
    }
  });
  form.addEventListener('reset', () => {
    output.hidden = true;
    summary.value = '';
    status.textContent = 'The page’s draft is cleared. Your clipboard has not been changed.';
  });
  copy.addEventListener('click', async () => {
    copy.disabled = true;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable.');
      await navigator.clipboard.writeText(summary.value);
      status.textContent = 'Summary copied. Nothing was sent and no ticket was created.';
    } catch {
      summary.focus();
      summary.select();
      status.textContent = 'Clipboard access is unavailable. The summary is selected; use your device’s Copy command.';
    } finally {
      copy.disabled = false;
    }
  });
  // Enable only after the submit handler is attached; a JS failure cannot fall back to a GET submission.
  document.querySelector('#support-fields').disabled = false;
}
