import { AiError, type AiAdapter, type AiJsonRequest, type AiTextRequest } from '../types';

/**
 * Адаптер DeepSeek. Сервис принимает запросы в формате «chat completions»;
 * обращаемся к нему обычным fetch без сторонних библиотек.
 */
const URL = 'https://api.deepseek.com/chat/completions';
const MAX_TOKENS = 8000;

export class DeepSeekAdapter implements AiAdapter {
  constructor(
    private apiKey: string,
    private model: string,
  ) {}

  private async request(body: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({ model: this.model, max_tokens: MAX_TOKENS, ...body }),
        signal,
      });
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw new AiError('aborted');
      throw new AiError(navigator.onLine ? 'network' : 'offline', String(e));
    }
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      if (res.status === 401 || res.status === 403) throw new AiError('auth', detail);
      if (res.status === 402) throw new AiError('credits', detail);
      if (res.status === 429) throw new AiError('rate', detail);
      if (res.status >= 500) throw new AiError('overloaded', detail);
      if (/context length|too long/i.test(detail)) throw new AiError('too-long', detail);
      throw new AiError('unknown', `${res.status} ${detail}`);
    }
    return res;
  }

  private toMessages(system: string, messages: AiTextRequest['messages']) {
    return [{ role: 'system', content: system }, ...messages];
  }

  async text({ system, messages, onText, signal }: AiTextRequest): Promise<string> {
    const res = await this.request({ messages: this.toMessages(system, messages), stream: true }, signal);
    // Ответ приходит по кусочкам в формате «server-sent events»: строки вида «data: {...}».
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    let full = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          const data = line.trim().replace(/^data:\s*/, '');
          if (!data || data === '[DONE]' || !line.trim().startsWith('data:')) continue;
          try {
            const delta: string = JSON.parse(data).choices?.[0]?.delta?.content ?? '';
            if (delta) {
              full += delta;
              onText?.(delta);
            }
          } catch {
            /* неполная строка — пропускаем */
          }
        }
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') throw new AiError('aborted');
      throw new AiError('network', String(e));
    }
    return full;
  }

  async json<T>({ system, messages, schema, shapeExample, signal }: AiJsonRequest<T>): Promise<T> {
    // У DeepSeek нет строгой схемы ответа: просим JSON, показываем пример формата и проверяем ответ сами.
    const sys = `${system}\n\nОтветь строго одним объектом JSON такого вида (без пояснений вокруг):\n${shapeExample}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.request(
        { messages: this.toMessages(sys, messages), response_format: { type: 'json_object' } },
        signal,
      );
      const data = await res.json();
      const content: string = data.choices?.[0]?.message?.content ?? '';
      try {
        const parsed = schema.safeParse(JSON.parse(content));
        if (parsed.success) return parsed.data;
      } catch {
        /* не JSON — попробуем ещё раз */
      }
    }
    throw new AiError('bad-response');
  }
}
