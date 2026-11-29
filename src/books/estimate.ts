/** Цена за миллион токенов, $ (ввод / вывод). Примерная — для оценки до запуска. */
const PRICES: Record<string, [number, number]> = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
  'deepseek-chat': [0.28, 0.42],
  'deepseek-reasoner': [0.28, 0.42],
};

export interface Estimate {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  /** null — для этой модели цена неизвестна. */
  dollars: number | null;
  minutes: number;
}

/** Русский текст: примерно 1 токен на 2,6 знака. На каждую часть — около 1 500 токенов ответа. */
export function estimateAnalysis(chars: number, parts: number, model: string): Estimate {
  const inputTokens = Math.round(chars / 2.6 + parts * 900 + 3000);
  const outputTokens = parts * 1500 + 1500;
  const price = PRICES[model];
  return {
    requests: parts + 1,
    inputTokens,
    outputTokens,
    dollars: price ? (inputTokens * price[0] + outputTokens * price[1]) / 1_000_000 : null,
    minutes: Math.max(1, Math.round((parts / 3) * 0.8)),
  };
}

export function formatDollars(d: number): string {
  if (d < 0.01) return 'меньше 1 цента';
  if (d < 1) return `≈ ${Math.max(1, Math.round(d * 100))} ¢`;
  return `≈ $${d.toFixed(2).replace('.', ',')}`;
}
