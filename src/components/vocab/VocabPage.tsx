/** Trang Từ vựng: nút ôn mọi từ đến hạn + các danh sách từ. */
import React from 'react';
import { ExternalLink } from 'lucide-react';
import { api, type VocabList } from '../../lib/api';
import type { Route } from '../../lib/route';
import { useApi } from '../../lib/useApi';
import { Button, EmptyState, ErrorBox, Loading, Page } from '../ui';

export function VocabPage({ navigate }: { navigate: (route: Route) => void }) {
  const lists = useApi(() => api.vocabLists(), []);
  // limit 1: chỉ cần con số total_due, không cần danh sách từ.
  const due = useApi(() => api.dueReviews({ limit: 1 }), []);
  const totalDue = due.data?.total_due ?? 0;

  const all = lists.data?.lists ?? [];
  const byLesson = all.filter((l) => l.name.startsWith('Lesson'));
  const byHomework = all.filter((l) => !l.name.startsWith('Lesson'));

  const group = (title: string, items: VocabList[]) =>
    items.length > 0 && (
      <section>
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {items.map((l) => (
            <div key={l.id} className="flex items-stretch rounded-lg bg-surface">
              <button onClick={() => navigate({ page: 'vocabList', id: l.id })} className="group flex-1 min-w-0 px-4 py-3 text-left">
                <span className="block font-semibold group-hover:text-brand">{l.name}</span>
                <span className="block text-sm text-ink-3">{l.entry_count} từ</span>
              </button>
              {l.quizlet_url && (
                <a
                  href={l.quizlet_url}
                  target="_blank"
                  rel="noreferrer"
                  title="Mở trên Quizlet"
                  aria-label={`Mở ${l.name} trên Quizlet`}
                  className="w-11 grid place-items-center text-ink-3 hover:text-brand"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    );

  return (
    <Page
      title="Từ vựng"
      subtitle="Từ bạn nhớ sẽ lâu hơn mới gặp lại. Từ bạn quên sẽ quay lại vào ngày mai."
      actions={
        <Button onClick={() => navigate({ page: 'review' })} disabled={totalDue === 0}>
          {totalDue > 0 ? `Ôn ${totalDue} từ đến hạn` : 'Chưa có từ đến hạn'}
        </Button>
      }
    >
      {due.error && <ErrorBox message={due.error} onRetry={due.reload} />}
      {lists.loading && <Loading />}
      {lists.error && <ErrorBox message={lists.error} onRetry={lists.reload} />}
      {lists.data && all.length === 0 && <EmptyState text="Chưa có danh sách từ vựng nào." />}
      {group('Theo lesson', byLesson)}
      {group('Theo bài tập về nhà', byHomework)}
    </Page>
  );
}
