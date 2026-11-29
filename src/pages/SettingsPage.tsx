import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { Field, TextInput } from '../components/Field';
import { ArrowLeftIcon, CheckIcon, EyeIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { MODEL_OPTIONS, saveAiSettings, useAiSettings } from '../ai/settings';
import type { AiProvider } from '../ai/types';
import { AiErrorView, AiLoading } from '../ai/ui/AiStatus';
import { useAiRun } from '../ai/ui/useAiRun';
import { t } from '../i18n';

const KEY_URLS: Record<AiProvider, string> = {
  claude: 'https://console.anthropic.com/settings/keys',
  deepseek: 'https://platform.deepseek.com/api_keys',
};

/** Настройки ИИ: сервис, ключ (только на устройстве), модель, проверка связи. */
export function SettingsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const s = useAiSettings();
  const [show, setShow] = useState(false);
  const p = s.provider;
  const options = MODEL_OPTIONS[p];
  const isCustom = !options.some((o) => o.id === s.models[p]);
  const [custom, setCustom] = useState(isCustom);
  const test = useAiRun<string>();

  const update = (patch: Partial<typeof s>) => {
    saveAiSettings({ ...s, ...patch });
    test.reset();
  };

  return (
    <>
      <AppHeader>
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2"
        >
          <ArrowLeftIcon />
          <span>{t.common.goBack}</span>
        </button>
      </AppHeader>
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <h1 className="text-3xl font-semibold">{t.settings.title}</h1>

        <section className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
          <div>
            <h2 className="text-2xl font-semibold">{t.settings.aiTitle}</h2>
            <p className="mt-1 text-muted">{t.settings.aiExplain}</p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-medium text-heading">{t.settings.provider}</span>
            <div role="radiogroup" aria-label={t.settings.provider} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(['claude', 'deepseek'] as AiProvider[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={p === k}
                  onClick={() => {
                    update({ provider: k });
                    setCustom(!MODEL_OPTIONS[k].some((o) => o.id === s.models[k]));
                  }}
                  className={`flex min-h-16 flex-col items-start rounded-xl border-2 p-3 text-left ${
                    p === k ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2'
                  }`}
                >
                  <span className="font-semibold text-heading">{t.settings.providers[k].name}</span>
                  <span className="text-sm text-muted">{t.settings.providers[k].about}</span>
                </button>
              ))}
            </div>
          </div>

          <Field label={t.settings.key} hint={t.settings.keyHint[p]}>
            <div className="flex gap-2">
              <TextInput
                type={show ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={s.keys[p]}
                placeholder={t.settings.keyPlaceholder}
                onChange={(e) => update({ keys: { ...s.keys, [p]: e.target.value.trim() } })}
                className="font-mono"
              />
              <button
                type="button"
                aria-label={show ? t.settings.hideKey : t.settings.showKey}
                title={show ? t.settings.hideKey : t.settings.showKey}
                aria-pressed={show}
                onClick={() => setShow((v) => !v)}
                className="grid size-12 shrink-0 place-items-center rounded-xl border border-line text-muted hover:text-ink"
              >
                <EyeIcon />
              </button>
            </div>
          </Field>
          <a
            href={KEY_URLS[p]}
            target="_blank"
            rel="noreferrer"
            className="-mt-3 self-start text-accent-text underline"
          >
            {t.settings.getKey[p]}
          </a>

          <div className="flex flex-col gap-2">
            <span className="font-medium text-heading">{t.settings.model}</span>
            <div role="radiogroup" aria-label={t.settings.model} className="flex flex-col gap-2">
              {options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={!custom && s.models[p] === o.id}
                  onClick={() => {
                    setCustom(false);
                    update({ models: { ...s.models, [p]: o.id } });
                  }}
                  className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border-2 px-4 text-left ${
                    !custom && s.models[p] === o.id ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2'
                  }`}
                >
                  <span className="font-mono text-ink">{o.id}</span>
                  <span className="text-sm text-muted">{o.note}</span>
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={custom}
                onClick={() => setCustom(true)}
                className={`flex min-h-12 items-center rounded-xl border-2 px-4 text-left ${
                  custom ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2'
                }`}
              >
                {t.settings.customModel}
              </button>
              {custom && (
                <TextInput
                  aria-label={t.settings.customModel}
                  value={s.models[p]}
                  spellCheck={false}
                  onChange={(e) => update({ models: { ...s.models, [p]: e.target.value.trim() } })}
                  className="font-mono"
                />
              )}
            </div>
            <span className="text-sm text-muted">{t.settings.modelHint}</span>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              disabled={test.state.status === 'loading'}
              onClick={() =>
                test.run(async (signal) => {
                  const { getAdapter } = await import('../ai');
                  const a = await getAdapter();
                  return a.text({
                    system: 'Ты проверяешь связь. Отвечай одним словом.',
                    messages: [{ role: 'user', content: 'Скажи «работает».' }],
                    signal,
                  });
                })
              }
            >
              {test.state.status === 'loading' ? t.settings.testing : t.settings.test}
            </Button>
            {s.keys[p] && (
              <Button
                variant="ghost"
                onClick={() => {
                  update({ keys: { ...s.keys, [p]: '' } });
                  toast(t.settings.keyCleared);
                }}
              >
                {t.settings.clearKey}
              </Button>
            )}
          </div>
          {test.state.status === 'loading' && <AiLoading onCancel={test.cancel} />}
          {test.state.status === 'error' && <AiErrorView code={test.state.error} />}
          {test.state.status === 'done' && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-primary-soft px-4 py-3 text-ink">
              <CheckIcon /> {t.settings.testOk}
            </p>
          )}

          <p className="text-sm text-muted">{t.settings.costNote}</p>
          {p === 'claude' && <p className="text-sm text-muted">{t.settings.fallbackNote}</p>}
        </section>

        <Link
          to="/library"
          className="inline-flex min-h-12 items-center justify-center self-start rounded-xl border border-line bg-surface px-5 font-medium text-ink hover:bg-surface-2"
        >
          {t.guides.title}
        </Link>
        <Link
          to="/install"
          className="inline-flex min-h-12 items-center justify-center self-start rounded-xl border border-line bg-surface px-5 font-medium text-ink hover:bg-surface-2"
        >
          {t.install.link}
        </Link>
      </main>
    </>
  );
}
