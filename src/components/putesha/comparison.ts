import type { Offer } from './putesha-inline';
export const meals: Record<string, string> = {
  RO: 'Без питания',
  BB: 'Завтраки',
  HB: 'Завтрак и ужин',
  FB: 'Полный пансион',
  AI: 'Всё включено',
  UAI: 'Ультра всё включено',
};
export const money = (o: Offer) => o.price.toLocaleString('ru-RU') + ' ₽';

const comparisonPrompt =
  'Сравни только выбранные отели из подборки по цене, рейтингу и условиям. Какой выбрать и почему? Используй только известные данные без повторного поиска.';
export function comparisonQuestion(offers: Offer[], picked: number[]) {
  const rows = picked.map((i) => {
    const o = offers[i];
    return [
      '№' + (i + 1) + ' ' + o.name,
      money(o),
      o.rating && 'оценка ' + o.rating,
      o.meal && (meals[o.meal] || o.meal),
      o.date,
      o.nights && o.nights + ' ноч.',
      o.searchType === 'package' ? 'тур' : 'проживание',
    ]
      .filter(Boolean)
      .join(' · ');
  });
  return comparisonPrompt + '\n' + rows.join('\n');
}
export function userText(text: string) {
  const [question, ...rows] = text.split('\n');
  if (question !== comparisonPrompt || rows.length < 2 || !rows.every((row) => /^№\d+ .+ · /.test(row)))
    return text;
  return 'Сравни отели и помоги выбрать\n' + rows.map((row) => row.split(' · ')[0]).join('\n');
}
