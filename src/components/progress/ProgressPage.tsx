/** Trang Tiến độ: tỉ lệ đúng từng kỹ năng + các bộ đề đã làm (từ api.progress()). */
import React from 'react';
import { api, type SetProgress, type Skill } from '../../lib/api';
import { SKILL_COLOR, SKILL_LABEL, formatDateTime, percent } from '../../lib/labels';
import type { Route } from '../../lib/route';
import { useApi } from '../../lib/useApi';
import { Button, EmptyState, ErrorBox, Loading, Meter, Page } from '../ui';

/** Tỉ lệ đúng của một kỹ năng, tính trên lần làm tốt nhất của mỗi bộ. */
function SkillScore({ skill, sets }: { skill: Skill; sets: SetProgress[] }) {
  const mine = sets.filter((s) => s.skill === skill);
  const correct = mine.reduce((n, s) => n + s.best_score, 0);
  const graded = mine.reduce((n, s) => n + s.best_graded, 0);
  const color = SKILL_COLOR[skill];
  return (
    <section>
      <h2 className={`font-bold ${color.text}`}>{SKILL_LABEL[skill]}</h2>
      {graded === 0 ? (
        <p className="mt-3 text-ink-3">Chưa làm bộ nào.</p>
      ) : (
        <>
          <div className="mt-2 text-5xl font-bold tracking-tight tabular-nums">{percent(correct, graded)}%</div>
          <div className="mt-4"><Meter value={percent(correct, graded)} color={color.bg} label={`Tỉ lệ đúng ${SKILL_LABEL[skill]}`} /></div>
          <p className="mt-2 text-sm text-ink-2">Đúng {correct}/{graded} câu trong {mine.length} bộ</p>
        </>
      )}
    </section>
  );
}

export function ProgressPage({ navigate }: { navigate: (route: Route) => void }) {
  const { data, error, loading, reload } = useApi(() => api.progress(), []);

  if (loading) return <Loading />;
  if (error || !data) return <div className="p-6"><ErrorBox message={error ?? 'Không tải được tiến độ.'} onRetry={reload} /></div>;

  const sets = data.sets;
  if (sets.length === 0) {
    return (
      <Page title="Tiến độ" subtitle="Điểm của bạn được lưu mỗi lần nộp bài.">
        <EmptyState text="Bạn chưa nộp bài nào. Làm xong bộ đầu tiên là có điểm ở đây." />
        <Button onClick={() => navigate({ page: 'home' })}>Chọn bài để làm</Button>
      </Page>
    );
  }

  return (
    <Page title="Tiến độ" subtitle="Tính trên lần làm tốt nhất của mỗi bộ đề.">
      <div className="grid sm:grid-cols-2 gap-10">
        <SkillScore skill="LC" sets={sets} />
        <SkillScore skill="RC" sets={sets} />
      </div>

      <section>
        <h2 className="text-lg font-bold">Các bộ đã làm</h2>
        <ul className="mt-3 rounded-xl bg-surface divide-y divide-line overflow-hidden">
          {sets.map((s) => {
            const best = percent(s.best_score, s.best_graded);
            return (
              <li key={s.set_id}>
                <button
                  onClick={() => navigate({ page: 'set', id: s.set_id })}
                  className="group w-full px-4 sm:px-6 py-4 grid sm:grid-cols-[minmax(0,1fr)_14rem] gap-x-6 gap-y-3 items-center text-left hover:bg-brand-soft/50"
                >
                  <span>
                    <span className="block font-semibold group-hover:text-brand">
                      <span className={SKILL_COLOR[s.skill].text}>{SKILL_LABEL[s.skill]}</span> {s.title}
                    </span>
                    <span className="block mt-0.5 text-sm text-ink-3">
                      Làm {s.attempts} lần, gần nhất {formatDateTime(s.last_finished_at)}
                      {s.attempts > 1 && ` được ${s.last_score}/${s.last_graded}`}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <Meter value={best} color={SKILL_COLOR[s.skill].bg} label={`Điểm cao nhất ${s.title}`} />
                    <span className="w-16 shrink-0 text-right font-semibold tabular-nums">{s.best_score}/{s.best_graded}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </Page>
  );
}
