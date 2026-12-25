/**
 * Trang một lesson, chia tab: Lý thuyết / Slide / Luyện tập.
 * Tab không có nội dung thì không hiện. Lý thuyết đọc từng mục một, có mục lục.
 */
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { api, type LessonMedia, type LessonSection } from '../../lib/api';
import { SKILL_COLOR, SKILL_LABEL, tidyTitle, partsLabel } from '../../lib/labels';
import { Markdown } from '../../lib/markdown';
import type { Route } from '../../lib/route';
import { type DoneMap, sortSets } from '../../lib/study';
import { useApi } from '../../lib/useApi';
import { AudioPlayer } from '../practice/AudioPlayer';
import { Button, EmptyState, ErrorBox, Loading, Page } from '../ui';
import { SetList } from './SetList';

function formatDuration(sec: number | null): string {
  if (!sec) return '';
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Hiện một file media theo loại của nó. */
function MediaItem({ media }: { media: LessonMedia }) {
  let body: React.ReactNode;
  switch (media.kind) {
    case 'video':
      // preload="metadata": chỉ tải thông tin (độ dài), chưa tải cả video.
      body = <video controls preload="metadata" src={media.url} className="w-full rounded-lg bg-black" />;
      break;
    case 'audio':
      body = <AudioPlayer src={media.url} />;
      break;
    case 'image':
      body = <img src={media.url} alt={media.title} className="max-w-full rounded-lg" />;
      break;
    case 'pdf':
    case 'slide':
      body = (
        <div className="space-y-2">
          <iframe src={media.url} title={media.title} className="w-full h-[75vh] rounded-lg bg-paper" />
          <a href={media.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand underline underline-offset-4">
            Mở trong tab mới
          </a>
        </div>
      );
      break;
  }
  return (
    <div className="rounded-xl bg-surface p-4 sm:p-6 space-y-3">
      <h2 className="font-semibold">
        {media.title}
        {media.duration_sec ? <span className="ml-2 text-sm font-normal text-ink-3">{formatDuration(media.duration_sec)}</span> : null}
      </h2>
      {body}
    </div>
  );
}

/** Lý thuyết: mục lục + một mục đang đọc + nút sang mục kế. */
function Theory({ sections, onPractice }: { sections: LessonSection[]; onPractice: () => void }) {
  const [index, setIndex] = useState(0);
  const section = sections[index];
  const open = (i: number) => {
    setIndex(i);
    document.getElementById('main-scroll')?.scrollTo(0, 0);
  };

  return (
    <div className="grid lg:grid-cols-[15rem_minmax(0,1fr)] gap-6 items-start">
      <ol className="lg:sticky lg:top-6 space-y-1">
        {sections.map((s, i) => (
          <li key={s.position}>
            <button
              onClick={() => open(i)}
              aria-current={i === index ? 'true' : undefined}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm leading-snug ${
                i === index ? 'bg-brand-soft text-brand font-semibold' : 'text-ink-2 hover:bg-surface hover:text-ink'
              }`}
            >
              {tidyTitle(s.title)}
            </button>
          </li>
        ))}
      </ol>

      <article className="rounded-xl bg-surface p-5 sm:p-8">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">{tidyTitle(section.title)}</h2>
        {/* max-w-[68ch]: dòng quá dài thì mắt khó dò sang dòng sau. */}
        <Markdown text={section.body_md} className="mt-5 max-w-[68ch] leading-[1.75]" />
        <div className="mt-8 pt-5 border-t border-line flex justify-between gap-2">
          <Button variant="ghost" onClick={() => open(index - 1)} disabled={index === 0}>
            <ArrowLeft className="w-4 h-4" /> Mục trước
          </Button>
          {index < sections.length - 1 ? (
            <Button onClick={() => open(index + 1)}>Mục tiếp <ArrowRight className="w-4 h-4" /></Button>
          ) : (
            <Button onClick={onPractice}>Sang luyện tập <ArrowRight className="w-4 h-4" /></Button>
          )}
        </div>
      </article>
    </div>
  );
}

type Tab = 'theory' | 'media' | 'practice';

interface Props {
  id: string;
  done: DoneMap;
  navigate: (route: Route) => void;
}

export function LessonPage({ id, done, navigate }: Props) {
  const { data, error, loading, reload } = useApi(() => api.lesson(id), [id]);
  /** null = chưa bấm tab nào, dùng tab đầu tiên có nội dung. */
  const [picked, setPicked] = useState<Tab | null>(null);

  if (loading) return <Loading />;
  if (error || !data) return <div className="p-6"><ErrorBox message={error ?? 'Không tải được lesson.'} onRetry={reload} /></div>;

  const { lesson, sections, media } = data;
  const sets = sortSets(lesson.sets);
  const classSets = sets.filter((s) => s.kind !== 'homework');
  const homeworkSets = sets.filter((s) => s.kind === 'homework');

  const tabs: { id: Tab; label: string }[] = [];
  if (sections.length > 0) tabs.push({ id: 'theory', label: 'Lý thuyết' });
  if (media.length > 0) tabs.push({ id: 'media', label: media.every((m) => m.kind === 'slide') ? 'Slide' : 'Slide và video' });
  tabs.push({ id: 'practice', label: `Luyện tập (${sets.length})` });
  const tab = picked ?? tabs[0].id;

  const openTab = (next: Tab) => {
    setPicked(next);
    document.getElementById('main-scroll')?.scrollTo(0, 0);
  };

  return (
    <Page
      title={tidyTitle(lesson.title)}
      subtitle={
        <>
          <span className={`font-semibold ${SKILL_COLOR[lesson.skill].text}`}>{SKILL_LABEL[lesson.skill]}</span>
          {`, Lesson ${lesson.number}, ${partsLabel(lesson.parts)}`}
        </>
      }
    >
      <div className="flex gap-6 border-b border-line overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => openTab(t.id)}
            aria-pressed={t.id === tab}
            className={`h-11 shrink-0 border-b-2 font-semibold ${
              t.id === tab ? 'border-brand text-brand' : 'border-transparent text-ink-3 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'theory' && <Theory sections={sections} onPractice={() => openTab('practice')} />}
      {tab === 'media' && <div className="space-y-4">{media.map((m) => <MediaItem key={m.url} media={m} />)}</div>}
      {tab === 'practice' && (
        <div className="space-y-8">
          {sets.length === 0 && <EmptyState text="Lesson này chưa có bộ đề nào." />}
          {classSets.length > 0 && <SetList sets={classSets} done={done} navigate={navigate} />}
          {homeworkSets.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold">Bài tập về nhà</h2>
              <SetList sets={homeworkSets} done={done} navigate={navigate} />
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
