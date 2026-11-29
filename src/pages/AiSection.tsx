import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { SparkleIcon } from '../components/Icons';
import { FindingsDialog } from '../ai/ui/FindingsDialog';
import { PlotAdvisorDialog } from '../ai/ui/PlotAdvisorDialog';
import { useCards } from '../storage/cards';
import { t } from '../i18n';

/** Блок «ИИ-помощник» на странице проекта. */
export function AiSection({ projectId, onOpenChat }: { projectId: string; onOpenChat: () => void }) {
  const cards = useCards(projectId);
  const navigate = useNavigate();
  const [findings, setFindings] = useState<'missing' | 'contradictions' | null>(null);
  const [plot, setPlot] = useState(false);

  return (
    <section aria-labelledby="ai-title" className="px-2">
      <h2 id="ai-title" className="flex items-center gap-2 text-2xl font-semibold">
        <SparkleIcon className="text-accent-text" /> {t.ai.name}
      </h2>
      <p className="text-muted">{t.ai.explain}</p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button variant="ai" onClick={() => setFindings('missing')} className="justify-start">
          {t.ai.missingProject}
        </Button>
        <Button variant="ai" onClick={() => setFindings('contradictions')} className="justify-start">
          {t.ai.contradictions}
        </Button>
        <Button variant="ai" onClick={() => setPlot(true)} className="justify-start">
          {t.ai.plot}
        </Button>
        <Button variant="ai" onClick={onOpenChat} className="justify-start">
          {t.ai.chat}
        </Button>
      </div>
      <FindingsDialog
        open={!!findings}
        kind={findings ?? 'missing'}
        projectId={projectId}
        allCards={cards ?? []}
        onOpenCard={(id) => navigate(`/project/${projectId}/card/${id}`)}
        onClose={() => setFindings(null)}
      />
      <PlotAdvisorDialog open={plot} projectId={projectId} onClose={() => setPlot(false)} />
    </section>
  );
}
