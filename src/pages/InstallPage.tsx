import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { ArrowLeftIcon, DownloadIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { detectPlatform, isInstalled, promptInstall, useCanInstall, type Platform } from '../pwa/install';
import { t } from '../i18n';

const ORDER: Platform[] = ['ios', 'android', 'desktop'];

/** Как поставить Мирописец иконкой на экран — для iPad, iPhone, Android и компьютера. */
export function InstallPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const canInstall = useCanInstall();
  const mine = detectPlatform();
  const installed = isInstalled();
  const platforms = [mine, ...ORDER.filter((p) => p !== mine)];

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
        <h1 className="text-3xl font-semibold">{t.install.title}</h1>

        {installed ? (
          <p className="rounded-xl bg-primary-soft px-4 py-3 text-ink">{t.install.already}</p>
        ) : (
          <p className="text-ink">{t.install.why}</p>
        )}

        {canInstall && !installed && (
          <Button
            variant="accent"
            icon={<DownloadIcon />}
            className="self-start"
            onClick={async () => {
              if (await promptInstall()) toast(t.install.done);
            }}
          >
            {t.install.button}
          </Button>
        )}

        {platforms.map((p, i) => (
          <section
            key={p}
            className={`flex flex-col gap-3 rounded-2xl border p-5 ${i === 0 ? 'border-accent bg-surface shadow-card' : 'border-line bg-surface'}`}
          >
            <h2 className="text-xl font-semibold">
              {t.install.platforms[p].name}
              {p === mine && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 align-middle text-sm font-normal text-accent-text">{t.install.yourDevice}</span>}
            </h2>
            <ol className="flex list-decimal flex-col gap-2 pl-6 text-ink">
              {t.install.platforms[p].steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {t.install.platforms[p].note && <p className="text-sm text-muted">{t.install.platforms[p].note}</p>}
          </section>
        ))}

        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-2 p-5">
          <h2 className="text-xl font-semibold">{t.install.goodToKnow}</h2>
          <ul className="flex list-disc flex-col gap-2 pl-6 text-ink">
            {t.install.facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
