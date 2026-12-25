/**
 * Thanh bên trái: Trang chủ, Từ vựng, Tiến độ, rồi cây bài học của MỘT kỹ năng
 * (bấm Listening / Reading để đổi):
 *   lesson -> các bộ đề của lesson
 *   Bài tập về nhà -> các bộ không thuộc lesson nào (`other_sets`)
 *
 * Lesson đang xem (hoặc chứa bộ đề đang làm) tự mở ra. Bộ đã làm có dấu tích.
 */
import React, { useState } from 'react';
import { BarChart3, Check, ChevronDown, ChevronRight, Home, Layers } from 'lucide-react';
import type { LessonWithSets, LessonsResponse, SetSummary, Skill } from '../lib/api';
import { SKILL_COLOR, SKILL_LABEL, shortSetTitle, tidyTitle } from '../lib/labels';
import type { Route } from '../lib/route';
import { type DoneMap, sortSets } from '../lib/study';
import { ErrorBox, Loading } from './ui';

interface Props {
  lessons: LessonsResponse | undefined;
  loading: boolean;
  error: string | undefined;
  onRetry: () => void;
  done: DoneMap;
  route: Route;
  navigate: (route: Route) => void;
}

const HOMEWORK_KEY = '__homework__';

export function Sidebar({ lessons, loading, error, onRetry, done, route, navigate }: Props) {
  // Lesson nào người dùng tự bấm mở/đóng. Chưa bấm thì theo mặc định (xem isOpen).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // Kỹ năng người dùng tự chọn, kèm trang lúc chọn: sang trang khác thì lại đi theo trang đó.
  const [picked, setPicked] = useState<{ skill: Skill; route: Route } | null>(null);

  const currentSetId = route.page === 'set' ? route.id : null;
  const currentLessonId = route.page === 'lesson' ? route.id : null;

  const others = lessons?.other_sets ?? [];
  const routeSkill =
    lessons?.lessons.find((l) => l.id === currentLessonId || l.sets.some((s) => s.id === currentSetId))?.skill ??
    others.find((s) => s.id === currentSetId)?.skill;
  const skill: Skill = (picked && (picked.route === route || !routeSkill) ? picked.skill : routeSkill) ?? 'LC';

  // Mặc định: mở lesson đang xem, hoặc nhóm chứa bộ đề đang làm.
  const isOpen = (key: string, sets: SetSummary[]) =>
    toggled[key] ?? (key === currentLessonId || sets.some((s) => s.id === currentSetId));
  const toggle = (key: string, sets: SetSummary[]) =>
    setToggled((prev) => ({ ...prev, [key]: !isOpen(key, sets) }));

  const navItem = (label: string, Icon: typeof Home, target: Route, active: boolean) => (
    <button
      onClick={() => navigate(target)}
      aria-current={active ? 'page' : undefined}
      className={`w-full flex items-center gap-3 px-3 h-11 rounded-lg text-sm font-semibold transition-colors ${
        active ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-paper hover:text-ink'
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );

  const setLinks = (sets: SetSummary[]) => (
    <div className="ml-4 pl-3 border-l border-line pb-2">
      {sortSets(sets).map((s) => {
        const active = s.id === currentSetId;
        return (
          <button
            key={s.id}
            onClick={() => navigate({ page: 'set', id: s.id })}
            aria-current={active ? 'page' : undefined}
            className={`w-full flex items-center gap-2 text-left px-2 min-h-9 rounded-md text-sm ${
              active ? 'bg-brand-soft text-brand font-semibold' : 'text-ink-2 hover:bg-paper hover:text-ink'
            }`}
          >
            <span className="flex-1">{shortSetTitle(s.title)}</span>
            {done.has(s.id) && <Check className="w-4 h-4 text-ok" aria-label="Đã làm" />}
          </button>
        );
      })}
    </div>
  );

  const lessonItem = (lesson: LessonWithSets) => {
    const open = isOpen(lesson.id, lesson.sets);
    const active = lesson.id === currentLessonId;
    return (
      <div key={lesson.id}>
        <div className={`flex items-start rounded-lg ${active ? 'bg-brand-soft text-brand' : 'text-ink hover:bg-paper'}`}>
          <button
            onClick={() => navigate({ page: 'lesson', id: lesson.id })}
            aria-current={active ? 'page' : undefined}
            className="flex-1 flex gap-2 text-left py-2.5 pl-3 text-sm font-medium leading-snug"
          >
            <span className={`w-5 shrink-0 font-bold tabular-nums ${SKILL_COLOR[lesson.skill].text}`}>{lesson.number}</span>
            {tidyTitle(lesson.title)}
          </button>
          <button
            onClick={() => toggle(lesson.id, lesson.sets)}
            className="w-9 h-10 shrink-0 grid place-items-center text-ink-3 hover:text-ink"
            aria-expanded={open}
            aria-label={`${open ? 'Thu gọn' : 'Mở'} các bộ đề của lesson ${lesson.number}`}
          >
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
        {open && setLinks(lesson.sets)}
      </div>
    );
  };

  const homework = others.filter((s) => s.skill === skill);
  const homeworkOpen = isOpen(HOMEWORK_KEY, homework);

  return (
    <nav className="px-3 py-4 space-y-5">
      <div className="space-y-1">
        {navItem('Trang chủ', Home, { page: 'home' }, route.page === 'home')}
        {navItem('Từ vựng', Layers, { page: 'vocab' }, ['vocab', 'vocabList', 'review'].includes(route.page))}
        {navItem('Tiến độ', BarChart3, { page: 'progress' }, route.page === 'progress')}
      </div>

      {loading && !lessons && <Loading />}
      {error && <ErrorBox message={error} onRetry={onRetry} />}

      {lessons && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-paper">
            {(['LC', 'RC'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setPicked({ skill: s, route })}
                aria-pressed={s === skill}
                className={`h-9 rounded-md text-sm font-semibold ${
                  s === skill ? `bg-surface shadow-sm ${SKILL_COLOR[s].text}` : 'text-ink-3 hover:text-ink'
                }`}
              >
                {SKILL_LABEL[s]}
              </button>
            ))}
          </div>

          <div>{lessons.lessons.filter((l) => l.skill === skill).map(lessonItem)}</div>

          {homework.length > 0 && (
            <div>
              <button
                onClick={() => toggle(HOMEWORK_KEY, homework)}
                aria-expanded={homeworkOpen}
                className="w-full flex items-center px-3 h-10 rounded-lg text-sm font-medium hover:bg-paper"
              >
                <span className="flex-1 text-left">Bài tập về nhà</span>
                {homeworkOpen ? <ChevronDown className="w-4 h-4 text-ink-3" /> : <ChevronRight className="w-4 h-4 text-ink-3" />}
              </button>
              {homeworkOpen && setLinks(homework)}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
