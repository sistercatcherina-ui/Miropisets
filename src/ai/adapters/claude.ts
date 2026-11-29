import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { AiError, type AiAdapter, type AiJsonRequest, type AiTextRequest } from '../types';

/**
 * Адаптер Claude (Anthropic). Вызывается прямо из браузера: ключ хранится только на устройстве
 * пользователя, поэтому разрешаем браузерный режим библиотеки (dangerouslyAllowBrowser).
 */
const MAX_TOKENS = 16000;
/** Модели, для которых сервер сам повторит запрос на запасной модели, если основная откажется отвечать. */
const SERVER_FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export class ClaudeAdapter implements AiAdapter {
  private client: Anthropic;

  constructor(
    apiKey: string,
    private model: string,
  ) {
    this.client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  }

  private common() {
    const fallback = SERVER_FALLBACK_MODELS.has(this.model);
    return {
      model: this.model,
      max_tokens: MAX_TOKENS,
      ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: 'default' as const } : {}),
    };
  }

  async text({ system, messages, onText, signal }: AiTextRequest): Promise<string> {
    try {
      const stream = this.client.beta.messages.stream(
        {
          ...this.common(),
          system,
          messages,
          output_config: { effort: 'medium' },
          // Сводка проекта в начале запроса повторяется от сообщения к сообщению — кэш делает чат дешевле.
          cache_control: { type: 'ephemeral' },
        },
        { signal },
      );
      if (onText) stream.on('text', onText);
      const msg = await stream.finalMessage();
      if (msg.stop_reason === 'refusal') throw new AiError('refusal');
      return msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    } catch (e) {
      throw toAiError(e);
    }
  }

  async json<T>({ system, messages, schema, signal }: AiJsonRequest<T>): Promise<T> {
    try {
      const msg = await this.client.beta.messages.parse(
        {
          ...this.common(),
          system,
          messages,
          output_config: { effort: 'medium', format: betaZodOutputFormat(schema) },
        },
        { signal },
      );
      if (msg.stop_reason === 'refusal') throw new AiError('refusal');
      if (msg.stop_reason === 'max_tokens') throw new AiError('too-long');
      if (msg.parsed_output == null) throw new AiError('bad-response');
      return msg.parsed_output as T;
    } catch (e) {
      throw toAiError(e);
    }
  }
}

function toAiError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.APIUserAbortError) return new AiError('aborted');
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return new AiError('auth', e.message);
  }
  if (e instanceof Anthropic.RateLimitError) return new AiError('rate', e.message);
  if (e instanceof Anthropic.BadRequestError) {
    // Закончились деньги на счёте Anthropic — сервис отвечает ошибкой 400 с таким текстом.
    if (/credit balance/i.test(e.message)) return new AiError('credits', e.message);
    if (/prompt is too long|too many tokens/i.test(e.message)) return new AiError('too-long', e.message);
    return new AiError('unknown', e.message);
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new AiError(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'network', e.message);
  }
  if (e instanceof Anthropic.APIError && (e.status === 529 || (e.status ?? 0) >= 500)) {
    return new AiError('overloaded', e.message);
  }
  if (e instanceof Error && e.name === 'AbortError') return new AiError('aborted');
  return new AiError('unknown', e instanceof Error ? e.message : String(e));
}
