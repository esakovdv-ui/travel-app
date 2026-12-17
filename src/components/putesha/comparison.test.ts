import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { comparisonQuestion, userText } from './comparison';

test('comparison includes only selected offers with source numbering and prices', () => {
  const offers = [
    { name: 'Ника', price: 11194 },
    { name: 'Ангелина', price: 11749 },
    { name: 'Клен', price: 11896, meal: 'RO' },
  ];
  const q = comparisonQuestion(offers, [2, 0]);
  assert.match(q, /№3 Клен · 11\s896 ₽ · Без питания/);
  assert.doesNotMatch(q, /Ангелина/);
  assert.equal(userText(q), 'Сравни отели и помоги выбрать\n№3 Клен\n№1 Ника');
  assert.equal(userText('Обычный вопрос\n№1 Ника'), 'Обычный вопрос\n№1 Ника');
});
