import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button, IconButton } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { SendIcon, SparkleIcon, StopIcon, TrashIcon } from '../../components/Icons';
import { addChatMessage, clearChat, useChat } from '../../storage/chat';
import type { ChatMessage } from '../../storage/types';
import { hasAiKey } from '../settings';
import { AiError, type AiErrorCode } from '../types';
import { AiErrorView } from './AiStatus';
import { RichText } from './RichText';
import { t } from '../../i18n';

/** Боковая панель «ИИ-редактор»: переписка хранится в проекте. */
export function ChatPanel({ open, projectId, onClose }: { open: boolean; projectId: string; onClose: () => void }) {
  const messages = useChat(projectId);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages?.length, streaming, error, open]);
  useEffect(() => () => ctrl.current?.abort(), []);

  const reply = async (history: Pick<ChatMessage, 'role' | 'content'>[]) => {
    setError(null);
    if (!hasAiKey()) return setError('no-key');
    const c = new AbortController();
    ctrl.current = c;
    let partial = '';
    setStreaming('');
    try {
      const { chatReply } = await import('../features');
      const full = await chatReply(
        projectId,
        history,
        (s) => {
          partial = s;
          setStreaming(s);
        },
        c.signal,
      );
      await addChatMessage(projectId, 'assistant', full);
    } catch (e) {
      const code = e instanceof AiError ? e.code : 'unknown';
      // Если остановили на полуслове — сохраняем то, что ИИ успел написать.
      if (code === 'aborted' || c.signal.aborted) {
        if (partial.trim()) await addChatMessage(projectId, 'assistant', partial);
      } else setError(code);
    } finally {
      setStreaming(null);
    }
  };

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || streaming !== null) return;
    if (!hasAiKey()) return setError('no-key');
    setInput('');
    const msg = await addChatMessage(projectId, 'user', q);
    await reply([...(messages ?? []), msg]);
  };

  const list = messages ?? [];
  return (
    <Modal open={open} title={t.ai.chatTitle} onClose={onClose} side bare>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2 rounded-xl bg-accent-soft p-3 text-ink">
              <SparkleIcon className="mt-0.5 shrink-0 text-accent-text" />
              <p>{t.ai.chatHello}</p>
            </div>
            {list.length === 0 && streaming === null && (
              <div className="flex flex-wrap gap-2">
                {t.ai.chatSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="min-h-11 rounded-full border border-line bg-surface-2 px-3 text-left text-ink hover:border-accent"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {list.map((m) => (
              <Bubble key={m.id} role={m.role} text={m.content} />
            ))}
            {streaming !== null && (
              <Bubble role="assistant" text={streaming || t.ai.thinking} pending={!streaming} />
            )}
            {error && (
              <AiErrorView code={error} onRetry={list.at(-1)?.role === 'user' ? () => void reply(list) : undefined} />
            )}
            {list.length > 0 && streaming === null && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-10 items-center gap-2 self-center rounded-full px-3 text-sm text-muted hover:text-ink"
              >
                <TrashIcon width={18} height={18} />
                {t.ai.clearChat}
              </button>
            )}
            <div ref={bottom} />
          </div>
        </div>

        <form
          className="flex items-end gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <textarea
            aria-label={t.ai.chatPlaceholder}
            value={input}
            rows={Math.min(5, Math.max(1, input.split('\n').length))}
            placeholder={t.ai.chatPlaceholder}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            className="min-h-12 flex-1 resize-none rounded-xl border border-line bg-surface px-4 py-3 text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none"
          />
          {streaming !== null ? (
            <IconButton label={t.ai.cancel} onClick={() => ctrl.current?.abort()} className="border border-line">
              <StopIcon />
            </IconButton>
          ) : (
            <IconButton
              label={t.ai.send}
              type="submit"
              disabled={!input.trim()}
              className="bg-accent text-white hover:bg-accent-hover disabled:opacity-40"
            >
              <SendIcon />
            </IconButton>
          )}
        </form>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title={t.ai.clearChatTitle}
        text={t.ai.clearChatText}
        confirmLabel={t.ai.clearChat}
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          await clearChat(projectId);
        }}
      />
    </Modal>
  );
}

function Bubble({ role, text, pending }: { role: 'user' | 'assistant'; text: string; pending?: boolean }) {
  if (role === 'user') {
    return (
      <div className="max-w-[85%] self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2 text-white">
        {text}
      </div>
    );
  }
  return (
    <div
      className={`max-w-[95%] self-start rounded-2xl rounded-bl-md border border-line bg-surface-2 px-4 py-3 text-ink ${
        pending ? 'animate-pulse text-muted' : ''
      }`}
    >
      <RichText text={text} />
    </div>
  );
}

/** Кнопка в шапке, открывающая ИИ-редактора. */
export function ChatButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ai" icon={<SparkleIcon className="shrink-0" />} onClick={onClick} aria-label={t.ai.chat} title={t.ai.chat} className="size-12 px-0 sm:size-auto sm:px-4">
      <span className="hidden sm:inline">{t.ai.chat}</span>
    </Button>
  );
}
