/** Một danh sách từ vựng: bảng các từ kèm hộp Leitner của học viên. */
import React from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import type { Route } from '../../lib/route';
import { useApi } from '../../lib/useApi';
import { Button, EmptyState, ErrorBox, Loading, Page, buttonClass } from '../ui';

/** due_at là giờ UTC 'YYYY-MM-DD HH:MM:SS' (xem lib/labels.ts formatDateTime). */
function isDue(dueAt: string | null): boolean {
  return dueAt !== null && new Date(dueAt.replace(' ', 'T') + 'Z').getTime() <= Date.now();
}

export function VocabListPage({ id, navigate }: { id: string; navigate: (route: Route) => void }) {
  const { data, error, loading, reload } = useApi(() => api.vocabList(id), [id]);

  if (loading) return <Loading />;
  if (error || !data) return <div className="p-6"><ErrorBox message={error ?? 'Không tải được danh sách.'} onRetry={reload} /></div>;

  const { list, entries } = data;
  const newCount = entries.filter((e) => e.box === null).length;
  const dueCount = entries.filter((e) => isDue(e.due_at)).length;

  return (
    <Page
      title={list.name}
      subtitle={`${entries.length} từ, ${newCount} từ mới, ${dueCount} từ đến hạn ôn`}
      actions={
        <>
          <Button variant="ghost" onClick={() => navigate({ page: 'vocab' })}><ArrowLeft className="w-4 h-4" /> Tất cả danh sách</Button>
          {list.quizlet_url && (
            <a href={list.quizlet_url} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
              Quizlet <ExternalLink className="w-4 h-4" />
            </a>
          )}
          <Button onClick={() => navigate({ page: 'review', listId: list.id })} disabled={newCount + dueCount === 0}>
            Học bằng thẻ
          </Button>
        </>
      }
    >
      {entries.length === 0 ? (
        <EmptyState text="Danh sách này chưa có từ nào." />
      ) : (
        <ul className="rounded-xl bg-surface divide-y divide-line">
          {entries.map((e) => (
            <li key={e.id} className="px-4 sm:px-6 py-3 grid sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_7rem] gap-x-6 gap-y-1 items-baseline">
              <div>
                <span className="font-semibold">{e.term}</span>
                {e.pos && <span className="ml-1.5 text-sm text-ink-3">({e.pos})</span>}
                {e.ipa && <span className="block text-sm text-ink-3">{e.ipa}</span>}
              </div>
              <div className="text-ink-2">{e.meaning_vi}</div>
              <BoxLevel box={e.box} due={isDue(e.due_at)} />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

/** Mức nhớ của một từ: 5 vạch = 5 hộp Leitner. */
function BoxLevel({ box, due }: { box: number | null; due: boolean }) {
  if (box === null) return <span className="text-sm text-ink-3">Từ mới</span>;
  return (
    <span className="flex items-center gap-2 text-sm" title={`Hộp ${box}/5`}>
      <span className="flex gap-0.5" role="img" aria-label={`Mức nhớ ${box} trên 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`w-2 h-3 rounded-sm ${n <= box ? 'bg-brand' : 'bg-line'}`} />
        ))}
      </span>
      {due && <span className="font-semibold text-warn">Cần ôn</span>}
    </span>
  );
}
