import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { callbackNumber, editCallbackPhone, formatCallbackPhone } from './callback-phone';

test('local, national and international formats have the same wire value', () => {
  for (const raw of ['9991234567', '8 (999) 123-45-67', '79991234567', '+7 999 123 45 67']) {
    const value = formatCallbackPhone(raw);
    assert.equal(value, '+7 (999) 123-45-67');
    assert.equal(callbackNumber(value), '+79991234567');
  }
  assert.equal(callbackNumber(formatCallbackPhone('8121234567')), '+78121234567');
});

test('rejects incomplete or unsupported numbers and ignores letters', () => {
  for (const raw of [
    '',
    '=2345678рпав',
    '+7 999 123 45 67 доб. 22',
    '+49 123 456 78',
    '+7 (111) 123-45-67',
    '+7 999 123',
  ]) {
    assert.equal(callbackNumber(formatCallbackPhone(raw)), null);
  }
  assert.equal(formatCallbackPhone('abc!'), '');
});

test('typing, replacing and erasing digits across separators', () => {
  let value = '';
  for (const ch of '89991234567') value = formatCallbackPhone(value + ch);
  assert.equal(value, '+7 (999) 123-45-67');
  assert.deepEqual(editCallbackPhone(value, '+7 (999) 823-45-67', 10, 'insertText'), {
    value: '+7 (999) 823-45-67',
    pos: 10,
  });
  assert.equal(
    editCallbackPhone(value, '+7 (999) 12345-67', 12, 'deleteContentBackward').value,
    '+7 (999) 124-56-7',
  );
  while (value) value = formatCallbackPhone(value.slice(0, -1));
  assert.equal(value, '');
});
