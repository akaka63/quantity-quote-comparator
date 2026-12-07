export const el = (selector, root = document) => root.querySelector(selector);
export const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function fieldError(input, message) {
  const record = input.closest('label');
  const hint = record.querySelector('.error');
  hint.textContent = message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}
