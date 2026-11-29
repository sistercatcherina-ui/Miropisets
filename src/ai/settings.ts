import { useSyncExternalStore } from 'react';
import type { AiProvider } from './types';

/**
 * Настройки ИИ хранятся ТОЛЬКО на этом устройстве (localStorage).
 * В резервную копию и в git они не попадают.
 */
export interface AiSettings {
  provider: AiProvider;
  models: Record<AiProvider, string>;
  keys: Record<AiProvider, string>;
}

/** Модели на выбор. Название можно ввести и вручную, если сервис выпустит новую модель. */
export const MODEL_OPTIONS: Record<AiProvider, { id: string; note: string }[]> = {
  claude: [
    { id: 'claude-opus-5-5', note: 'самая умная (рекомендуется)' },
    { id: 'claude-sonnet-5-5', note: 'быстрее и в 2 раза дешевле' },
    { id: 'claude-haiku-5-5', note: 'самая быстрая и дешёвая' },
  ],
  deepseek: [
    { id: 'deepseek-chat', note: 'обычная (рекомендуется)' },
    { id: 'deepseek-reasoner', note: 'дольше думает, глубже рассуждает' },
  ],
};

const KEY = 'miropisets.ai';
const DEFAULTS: AiSettings = {
  provider: 'claude',
  models: { claude: MODEL_OPTIONS.claude[0].id, deepseek: MODEL_OPTIONS.deepseek[0].id },
  keys: { claude: '', deepseek: '' },
};

let cache: AiSettings | null = null;
const listeners = new Set<() => void>();

export function getAiSettings(): AiSettings {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    cache = {
      provider: raw?.provider === 'deepseek' ? 'deepseek' : 'claude',
      models: { ...DEFAULTS.models, ...(raw?.models ?? {}) },
      keys: { ...DEFAULTS.keys, ...(raw?.keys ?? {}) },
    };
  } catch {
    cache = DEFAULTS;
  }
  return cache;
}

export function saveAiSettings(next: AiSettings): void {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* хранилище недоступно — настройки проживут до закрытия страницы */
  }
  listeners.forEach((l) => l());
}

export function useAiSettings(): AiSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getAiSettings,
    getAiSettings,
  );
}

/** Введён ли ключ для выбранного сервиса. */
export function hasAiKey(s: AiSettings = getAiSettings()): boolean {
  return !!s.keys[s.provider].trim();
}
