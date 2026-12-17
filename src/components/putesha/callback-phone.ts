/** Keep the country code in the displayed value. A pasted ten-digit number is national. */
export function formatCallbackPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  const prefix = /^[78]/.test(digits) && (digits.length !== 10 || raw.trimStart().startsWith('+'));
  const local = prefix ? digits.slice(1) : digits;
  if (local.length > 10 || (raw.trimStart().startsWith('+') && digits[0] !== '7')) return '';
  return (
    '+7' +
    (local ? ' (' + local.slice(0, 3) : '') +
    (local.length > 3 ? ') ' + local.slice(3, 6) : '') +
    (local.length > 6 ? '-' + local.slice(6, 8) : '') +
    (local.length > 8 ? '-' + local.slice(8) : '')
  );
}

export function callbackNumber(display: string): string | null {
  const phone = display.replace(/[ ()-]/g, '');
  return /^\+7[3489]\d{9}$/.test(phone) ? phone : null;
}

// Deleting a separator in the middle must remove a digit rather than restoring the separator.
export function editCallbackPhone(previous: string, raw: string, cursor: number, direction: string) {
  if (previous.length === 18 && raw.replace(/\D/g, '').length > 11 && direction === 'insertText') {
    return { value: previous, pos: cursor - 1 };
  }
  let before = raw.slice(0, cursor);
  let after = raw.slice(cursor);
  if (previous.length === raw.length + 1 && previous.replace(/\D/g, '') === raw.replace(/\D/g, '')) {
    if (direction === 'deleteContentBackward') before = before.replace(/\d\D*$/, '');
    if (direction === 'deleteContentForward') after = after.replace(/^\D*\d/, '');
  }
  const value = formatCallbackPhone(before + after);
  const count = value.replace(/\D/g, '').length - after.replace(/\D/g, '').length;
  let pos = 0;
  let seen = 0;
  while (pos < value.length && seen < count) {
    if (/\d/.test(value[pos])) seen++;
    pos++;
  }
  return { value, pos: value ? Math.max(2, pos) : 0 };
}
