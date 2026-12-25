/**
 * Trang chủ, trả lời câu hỏi "hôm nay học gì":
 *   1. Khối lớn: bài nên làm ngay (bài đang làm dở, nếu không có thì bài kế tiếp).
 *   2. Từ vựng đến hạn ôn.
 *   3. Lộ trình Listening và Reading, thấy được đã làm tới đâu.
 */
import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { api, type LessonsResponse, type ProgressResponse, type SetSummary, type Skill, type User } from '../lib/api';
import { SKILL_COLOR, SKILL_LABEL, percent, shortSetTitle, tidyTitle, partsLabel } from '../lib/labels';
import type { Route } from '../lib/route';
import { type DoneMap, nextStep, sortSets } from '../lib/study';
import { type ApiState, useApi } from '../lib/useApi';
import { listDrafts } from './practice/draft';
import { Button, ErrorBox, Loading, Meter } from './ui';

interface Props {
  user: User;
  lessons: ApiState<LessonsResponse>;
  done: DoneMap;
  progress: ApiState<ProgressResponse>;
  navigate: (route: Route) => void;
}

export function HomePage({ user, lessons, done, progress, navigate }: Props) {
  // Đợi cả tiến độ: chưa biết đã làm gì mà gợi ý bài thì sẽ gợi ý sai rồi nhảy sang bài khác.
  if ((lessons.loading && !lessons.data) || (progress.loading && !progress.data)) return <Loading />;
  if (!lessons.data) {
    return <div className="p-6"><ErrorBox message={lessons.error ?? 'Không tải được bài học.'} onRetry={lessons.reload} /></div>;
  }
  const data = lessons.data;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-10">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Chào {user.name || user.username}</h1>
      {progress.error && <ErrorBox message={`Chưa tải được tiến độ của bạn. ${progress.error}`} onRetry={progress.reload} />}

      <div className="grid lg:grid-cols-[2fr_1fr] gap-4">
        <NextUp data={data} done={done} navigate={navigate} />
        <VocabCard navigate={navigate} />
      </div>

      <div className="grid lg:grid-cols-2 gap-x-10 gap-y-10 items-start">
        <SkillPath skill="LC" data={data} done={done} navigate={navigate} />
        <SkillPath skill="RC" data={data} done={done} navigate={navigate} />
      </div>
    </div>
  );
}

/** Khối "học tiếp": một việc duy nhất, bấm là vào làm ngay. */
function NextUp({ data, done, navigate }: { data: LessonsResponse; done: DoneMap; navigate: Props['navigate'] }) {
  const allSets = [...data.lessons.flatMap((l) => l.sets), ...data.other_sets];
  const draft = listDrafts()
    .map((d) => ({ ...d, set: allSets.find((s) => s.id === d.setId) }))
    .find((d) => d.set);

  // Kỹ năng vừa học gần nhất; học viên mới thì bắt đầu từ Listening.
  const recentSkill = [...done.values()][0]?.skill ?? 'LC';
  const next = nextStep(data, done, recentSkill) ?? nextStep(data, done, recentSkill === 'LC' ? 'RC' : 'LC');

  const set: SetSummary | undefined = draft?.set ?? next?.set;
  if (!set) {
    return (
      <Hero label="Đã xong lộ trình" title="Bạn đã làm hết các bài trong lesson" detail="Xem lại những bộ điểm còn thấp để củng cố.">
        <Button variant="light" onClick={() => navigate({ page: 'progress' })}>Xem tiến độ</Button>
      </Hero>
    );
  }

  const lesson = data.lessons.find((l) => l.id === set.lesson_id);
  const detail = `${SKILL_LABEL[set.skill]}, ${partsLabel(set.parts)}, ${set.question_count} câu`;
  return (
    <Hero
      label={draft ? `Đang làm dở, đã trả lời ${draft.answered}/${set.question_count} câu` : done.size > 0 ? 'Học tiếp' : 'Bắt đầu từ đây'}
      title={lesson ? tidyTitle(lesson.title) : set.title}
      detail={lesson ? `Lesson ${lesson.number}, ${shortSetTitle(set.title)}. ${detail}` : detail}
    >
      <Button variant="light" onClick={() => navigate({ page: 'set', id: set.id })}>
        {draft ? 'Làm tiếp' : 'Vào làm bài'} <ArrowRight className="w-4 h-4" />
      </Button>
      {lesson && (
        <button
          onClick={() => navigate({ page: 'lesson', id: lesson.id })}
          className="min-h-11 px-3 text-sm font-semibold text-white/90 hover:text-white underline underline-offset-4 decoration-white/40"
        >
          Xem lý thuyết trước
        </button>
      )}
    </Hero>
  );
}

function Hero({ label, title, detail, children }: { label: string; title: string; detail: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-brand-deep text-white p-6 sm:p-8 flex flex-col justify-between gap-8">
      <div>
        <div className="text-sm text-white/75">{label}</div>
        <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-balance">{title}</h2>
        <p className="mt-3 text-white/85">{detail}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </section>
  );
}

function VocabCard({ navigate }: { navigate: Props['navigate'] }) {
  // limit 1: chỉ cần tổng số từ đến hạn.
  const due = useApi(() => api.dueReviews({ limit: 1 }), []);
  const total = due.data?.total_due;
  return (
    <section className="rounded-2xl bg-surface p-6 flex flex-col justify-between gap-6">
      <div>
        <h2 className="font-semibold">Từ vựng cần ôn</h2>
        <div className="mt-3 text-5xl font-bold tracking-tight tabular-nums">{total ?? '–'}</div>
        <p className="mt-2 text-sm text-ink-2">
          {due.error ?? (total === 0 ? 'Không có từ nào đến hạn. Bạn có thể học thêm từ mới.' : 'từ đã đến hạn hôm nay')}
        </p>
      </div>
      {total ? (
        <Button variant="secondary" onClick={() => navigate({ page: 'review' })}>Ôn ngay</Button>
      ) : (
        <Button variant="secondary" onClick={() => navigate({ page: 'vocab' })}>Mở danh sách từ</Button>
      )}
    </section>
  );
}

/** Lộ trình một kỹ năng: % đã làm, từng lesson, rồi các BTVN không thuộc lesson nào. */
function SkillPath({ skill, data, done, navigate }: { skill: Skill; data: LessonsResponse; done: DoneMap; navigate: Props['navigate'] }) {
  const lessons = data.lessons.filter((l) => l.skill === skill);
  const others = sortSets(data.other_sets.filter((s) => s.skill === skill));
  const all = [...lessons.flatMap((l) => l.sets), ...others];
  const doneCount = all.filter((s) => done.has(s.id)).length;
  const color = SKILL_COLOR[skill];

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={`text-xl font-bold ${color.text}`}>{SKILL_LABEL[skill]}</h2>
        <span className="text-sm text-ink-2 tabular-nums">Đã làm {doneCount}/{all.length} bộ</span>
      </div>
      <div className="mt-3">
        <Meter value={percent(doneCount, all.length)} color={color.bg} label={`Tiến độ ${SKILL_LABEL[skill]}`} />
      </div>

      <ol className="mt-4 divide-y divide-line">
        {lessons.map((l) => {
          const sets = sortSets(l.sets);
          const finished = sets.length > 0 && sets.every((s) => done.has(s.id));
          return (
            <li key={l.id}>
              <button
                onClick={() => navigate({ page: 'lesson', id: l.id })}
                className="group w-full flex items-center gap-4 py-3 text-left"
              >
                <span
                  className={`w-9 h-9 shrink-0 rounded-full grid place-items-center text-sm font-bold tabular-nums ${
                    finished ? `${color.bg} text-white` : `${color.soft} ${color.text}`
                  }`}
                >
                  {finished ? <Check className="w-4 h-4" /> : l.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug group-hover:text-brand">{tidyTitle(l.title)}</span>
                  {/* Mỗi vạch là một bộ đề của lesson; vạch tô màu là đã làm. */}
                  <span className="mt-2 flex items-center gap-1">
                    {sets.map((s) => (
                      <span key={s.id} className={`h-1.5 w-6 rounded-full ${done.has(s.id) ? color.bg : 'bg-line'}`} />
                    ))}
                    <span className="ml-2 text-xs text-ink-3 tabular-nums">
                      {sets.filter((s) => done.has(s.id)).length}/{sets.length} bộ
                    </span>
                  </span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-ink-3 group-hover:text-brand" />
              </button>
            </li>
          );
        })}
      </ol>

      {others.length > 0 && (
        <div className="mt-6">
          <h3 className="font-semibold">Bài tập về nhà</h3>
          <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2">
            {others.map((s) => (
              <button
                key={s.id}
                onClick={() => navigate({ page: 'set', id: s.id })}
                title={`${s.title}, ${partsLabel(s.parts)}, ${s.question_count} câu`}
                aria-label={`${s.title}${done.has(s.id) ? ', đã làm' : ''}`}
                className={`h-11 rounded-lg text-sm font-semibold tabular-nums transition-colors ${
                  done.has(s.id) ? `${color.bg} text-white` : `bg-surface text-ink-2 hover:text-brand hover:bg-brand-soft`
                }`}
              >
                {s.number ?? s.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
