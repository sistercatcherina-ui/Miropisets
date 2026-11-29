import { useMemo } from 'react';
import { useBookChunks } from '../../storage/books';
import type { Book, BookEntity } from '../../storage/types';
import { countMentions } from '../mentions';
import { t } from '../../i18n';

/** Вкладка «Аналитика»: упоминания персонажей по главам, схема связей, хронология событий. */
export function AnalyticsTab({ book }: { book: Book }) {
  const chunks = useBookChunks(book.id);
  const analysis = book.analysis;

  const mentions = useMemo(() => {
    if (!analysis || !chunks) return [];
    return analysis.entities
      .filter((e) => e.type === 'character')
      .map((e) => {
        const counts = countMentions(e, chunks, book.chapters.length);
        return { e, counts, total: counts.reduce((a, b) => a + b, 0) };
      })
      .sort((a, b) => b.total - a.total);
  }, [analysis, chunks, book.chapters.length]);

  if (!analysis) return <p className="rounded-xl bg-surface-2 p-4 text-ink">{t.books.needAnalysis}</p>;

  const max = Math.max(1, ...mentions.flatMap((m) => m.counts));
  const events = analysis.entities
    .filter((e) => e.type === 'event')
    .sort((a, b) => (a.chapters[0] ?? 999) - (b.chapters[0] ?? 999));

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <h3 className="text-xl font-semibold">{t.books.mentions}</h3>
        <p className="text-sm text-muted">{t.books.mentionsHint}</p>
        {chunks && (
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-surface px-3 py-2 text-left font-medium text-muted">&nbsp;</th>
                  <th className="px-2 py-2 font-medium text-muted">{t.books.total}</th>
                  {book.chapters.map((_, i) => (
                    <th key={i} className="min-w-7 px-0.5 py-2 text-center font-normal text-muted" title={book.chapters[i].title}>
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mentions.map(({ e, counts, total }) => (
                  <tr key={e.id} className="border-t border-line">
                    <th className="sticky left-0 max-w-44 truncate bg-surface px-3 py-1.5 text-left font-medium text-heading">{e.name}</th>
                    <td className="px-2 text-center font-semibold text-ink">{total}</td>
                    {counts.map((n, i) => (
                      <td key={i} className="px-0.5 py-1">
                        <span
                          title={`${e.name}, глава ${i + 1}: ${n}`}
                          className="mx-auto block size-6 rounded"
                          style={{
                            background: n ? `color-mix(in srgb, var(--accent) ${Math.round(15 + (n / max) * 85)}%, transparent)` : 'var(--surface-2)',
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xl font-semibold">{t.books.relations}</h3>
        {analysis.relations.length ? (
          <RelationsGraph entities={analysis.entities} relations={analysis.relations} order={mentions.map((m) => m.e.id)} />
        ) : (
          <p className="text-muted">{t.books.relationsEmpty}</p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xl font-semibold">{t.books.timeline}</h3>
        {events.length ? (
          <ol className="relative flex flex-col gap-3 border-l-2 border-line pl-5">
            {events.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute top-2 -left-[27px] size-3 rounded-full border-2 border-surface bg-accent" aria-hidden />
                <p className="text-sm font-medium text-muted">
                  {e.chapters.length ? t.books.chapter(e.chapters[0], book.chapters[e.chapters[0] - 1]?.title ?? '') : '—'}
                </p>
                <p className="font-semibold text-heading">{e.name}</p>
                <p className="text-ink">{e.description}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">{t.books.timelineEmpty}</p>
        )}
      </section>
    </div>
  );
}

/** Персонажи по кругу и линии отношений с подписями. */
function RelationsGraph({
  entities,
  relations,
  order,
}: {
  entities: BookEntity[];
  relations: { a: string; b: string; label: string }[];
  order: string[];
}) {
  const byId = new Map(entities.map((e) => [e.id, e]));
  const involved = [...new Set(relations.flatMap((r) => [r.a, r.b]))].filter((id) => byId.has(id));
  // Самые упоминаемые — в первую очередь; не больше 14, чтобы схема читалась.
  const ids = involved.sort((a, b) => rank(a) - rank(b)).slice(0, 14);
  function rank(id: string) {
    const i = order.indexOf(id);
    return i < 0 ? 999 : i;
  }
  const size = 640;
  const r = 230;
  const pos = new Map(
    ids.map((id, i) => {
      const angle = (i / ids.length) * Math.PI * 2 - Math.PI / 2;
      return [id, { x: size / 2 + r * Math.cos(angle), y: size / 2 + r * Math.sin(angle) }];
    }),
  );
  const shown = relations.filter((rel) => pos.has(rel.a) && pos.has(rel.b));

  return (
    <div className="rounded-xl border border-line bg-surface p-2">
      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto block w-full max-w-xl" role="img" aria-label={t.books.relations}>
        {shown.map((rel, i) => {
          const a = pos.get(rel.a)!;
          const b = pos.get(rel.b)!;
          return (
            <g key={i}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--edge)" strokeWidth={2} />
              {rel.label && (
                <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} textAnchor="middle" dominantBaseline="middle" fontSize={15} fill="var(--muted)" stroke="var(--surface)" strokeWidth={5} paintOrder="stroke">
                  {rel.label}
                </text>
              )}
            </g>
          );
        })}
        {ids.map((id) => {
          const p = pos.get(id)!;
          const e = byId.get(id)!;
          return (
            <g key={id}>
              <circle cx={p.x} cy={p.y} r={10} fill="var(--accent)" stroke="var(--surface)" strokeWidth={3} />
              <text x={p.x} y={p.y + (p.y > size / 2 ? 28 : -18)} textAnchor="middle" fontSize={17} fontWeight={600} fill="var(--heading)" stroke="var(--surface)" strokeWidth={5} paintOrder="stroke">
                {e.name.length > 22 ? `${e.name.slice(0, 21)}…` : e.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
