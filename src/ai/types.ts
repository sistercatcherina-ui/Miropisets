import type { z } from 'zod';

export type AiProvider = 'claude' | 'deepseek';

/** Одна реплика разговора с ИИ. */
export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiTextRequest {
  system: string;
  messages: AiMessage[];
  /** Получать текст по кусочкам, пока ИИ пишет (для чата). */
  onText?: (delta: string) => void;
  signal?: AbortSignal;
}

export interface AiJsonRequest<T> {
  system: string;
  messages: AiMessage[];
  schema: z.ZodType<T>;
  /** Пример формата ответа — нужен сервисам без строгой схемы (DeepSeek). */
  shapeExample: string;
  signal?: AbortSignal;
}

/**
 * Адаптер — «переводчик» к конкретному сервису ИИ.
 * Чтобы добавить новый сервис, достаточно написать ещё один адаптер с этими двумя методами.
 */
export interface AiAdapter {
  text(req: AiTextRequest): Promise<string>;
  json<T>(req: AiJsonRequest<T>): Promise<T>;
}

export type AiErrorCode =
  | 'no-key'
  | 'auth'
  | 'offline'
  | 'network'
  | 'credits'
  | 'rate'
  | 'overloaded'
  | 'refusal'
  | 'bad-response'
  | 'too-long'
  | 'aborted'
  | 'unknown';

/** Ошибка ИИ с понятным кодом — по нему интерфейс показывает сообщение по-русски. */
export class AiError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}
