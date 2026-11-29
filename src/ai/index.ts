import { getAiSettings, hasAiKey } from './settings';
import { AiError, type AiAdapter } from './types';

export { AiError } from './types';

/**
 * Единая точка входа слоя ИИ: компоненты не знают, какой сервис выбран.
 * Адаптеры загружаются по требованию — без ИИ приложение не скачивает лишнего.
 */
export async function getAdapter(): Promise<AiAdapter> {
  const s = getAiSettings();
  if (!hasAiKey(s)) throw new AiError('no-key');
  const key = s.keys[s.provider].trim();
  const model = s.models[s.provider].trim();
  if (s.provider === 'deepseek') {
    const { DeepSeekAdapter } = await import('./adapters/deepseek');
    return new DeepSeekAdapter(key, model);
  }
  const { ClaudeAdapter } = await import('./adapters/claude');
  return new ClaudeAdapter(key, model);
}
