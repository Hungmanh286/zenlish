/** Danh sách bộ đề của lesson, kèm điểm cao nhất nếu đã làm. */
import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { SetSummary } from '../../lib/api';
import { SET_KIND_LABEL, shortSetTitle, partsLabel } from '../../lib/labels';
import type { Route } from '../../lib/route';
import type { DoneMap } from '../../lib/study';

export function SetList({ sets, done, navigate }: { sets: SetSummary[]; done: DoneMap; navigate: (route: Route) => void }) {
  return (
    <ul className="rounded-xl bg-surface divide-y divide-line overflow-hidden">
      {sets.map((s) => {
        const ungraded = s.question_count - s.graded_count;
        const result = done.get(s.id);
        const title = shortSetTitle(s.title);
        const kind = SET_KIND_LABEL[s.kind];
        return (
          <li key={s.id}>
            <button
              onClick={() => navigate({ page: 'set', id: s.id })}
              className="group w-full flex items-center gap-4 px-4 sm:px-6 py-4 text-left hover:bg-brand-soft/50"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold group-hover:text-brand">{title}</span>
                <span className="block mt-0.5 text-sm text-ink-3">
                  {!title.startsWith(kind) && s.kind !== 'homework' && `${kind}, `}{partsLabel(s.parts)}, {s.question_count} câu
                </span>
                {ungraded > 0 && <span className="block mt-0.5 text-sm text-warn">{ungraded} câu chưa có đáp án, không chấm điểm</span>}
              </span>
              {result && (
                <span className="shrink-0 flex items-center gap-1.5 text-sm font-semibold text-ok tabular-nums">
                  <Check className="w-4 h-4" /> {result.best_score}/{result.best_graded}
                </span>
              )}
              <ArrowRight className="w-4 h-4 shrink-0 text-ink-3 group-hover:text-brand" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
