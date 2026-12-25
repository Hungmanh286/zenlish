/**
 * Một trang làm bài: phần chung của nhóm (audio, ảnh, đoạn văn, lời thoại)
 * hiện một lần ở trên/bên trái, các câu hỏi của nhóm ở dưới/bên phải.
 *
 * Quy tắc "hiện sau khi nộp bài" (`revealed`):
 *   - lời thoại LC Part 3/4 (vì phần in đậm chính là đáp án), trừ khi nhóm không có audio
 *     (khi đó hiện lời thoại không tô màu để học viên vẫn làm được),
 *   - bản dịch, ghi chú của đoạn văn.
 */
import React, { useState } from 'react';
import type { Choice } from '../../lib/api';
import { useShortcuts } from '../../lib/keyboard';
import { AudioPlayer } from './AudioPlayer';
import { PassageView } from './Passage';
import { QuestionView } from './QuestionView';
import { Transcript } from './Transcript';
import type { Unit } from './units';

interface Props {
  unit: Unit;
  answers: Record<string, Choice>;
  onChoose: (questionId: string, choice: Choice) => void;
  revealed: boolean;
  hasSetAudio: boolean;
}

export function UnitView({ unit, answers, onChoose, revealed, hasSetAudio }: Props) {
  const { group, questions } = unit;
  // Câu đang làm trong nhóm: mặc định câu đầu tiên. SetPlayer tạo UnitView mới
  // (key) cho mỗi trang, nên giá trị này tự về mặc định khi sang trang khác.
  const [activeId, setActiveId] = useState(questions[0].id);
  const [showTranslation, setShowTranslation] = useState(false);

  const activeLabel = questions.find((q) => q.id === activeId)?.display_label;

  const scrollToQuestion = (id: string) =>
    document.getElementById(`q-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // Chọn xong (chuột hay phím) thì câu kế thành câu đang làm, để phím A–D tiếp theo
  // không ghi đè lên câu vừa trả lời.
  const choose = (i: number, choice: Choice) => {
    onChoose(questions[i].id, choice);
    setActiveId((questions[i + 1] ?? questions[i]).id);
  };

  // Phím A–D: chọn đáp án cho câu đang làm rồi cuộn tới câu kế.
  useShortcuts((e) => {
    if (revealed) return;
    const i = questions.findIndex((q) => q.id === activeId);
    const option = questions[i].options.find((o) => o.label === e.key.toUpperCase());
    if (!option) return;
    choose(i, option.label);
    if (questions[i + 1]) scrollToQuestion(questions[i + 1].id);
  });

  // Bấm vào chỗ trống ___131___ trong đoạn văn -> chọn câu 131 và cuộn tới nó.
  const handleBlankClick = (label: string) => {
    const q = questions.find((x) => x.display_label === label);
    if (!q) return;
    setActiveId(q.id);
    scrollToQuestion(q.id);
  };

  const questionList = (
    <div className="space-y-3">
      {questions.map((q, i) => (
        <QuestionView
          key={q.id}
          q={q}
          chosen={answers[q.id]}
          onChoose={(c) => choose(i, c)}
          revealed={revealed}
          hasSetAudio={hasSetAudio}
          active={questions.length > 1 && q.id === activeId}
          onActivate={() => setActiveId(q.id)}
        />
      ))}
    </div>
  );

  // Câu đứng riêng: không có phần chung.
  if (!group) return <div className="max-w-3xl mx-auto">{questionList}</div>;

  const canListen = Boolean(group.audio_url) || hasSetAudio;
  const showTranscript = group.transcript && group.transcript.length > 0 && (revealed || !canListen);

  const translation = group.translation_vi && revealed && (
    <div className="rounded-xl bg-surface p-4 sm:p-6">
      <button
        onClick={() => setShowTranslation((s) => !s)}
        className="text-sm font-semibold text-brand underline underline-offset-4"
      >
        {showTranslation ? 'Ẩn bản dịch' : 'Xem bản dịch'}
      </button>
      {showTranslation && (
        <div className="mt-3 text-ink-2 leading-relaxed whitespace-pre-line">{group.translation_vi}</div>
      )}
    </div>
  );

  const shared = (
    <div className="space-y-3">
      {group.audio_url && <AudioPlayer src={group.audio_url} label="Audio của đoạn này" />}
      {group.transcript && !canListen && (
        <div className="text-sm text-warn bg-warn-soft rounded-lg px-3 py-2">
          Đoạn này chưa có file nghe. Bạn đọc lời thoại bên dưới để làm nhé.
        </div>
      )}
      {group.image_url && <img src={group.image_url} alt="Hình của đề" className="max-w-full rounded-lg" />}
      {group.passages && group.passages.length > 0 && (
        <PassageView
          passages={group.passages}
          activeLabel={activeLabel}
          onBlankClick={handleBlankClick}
          showNotes={revealed}
        />
      )}
      {showTranscript && group.transcript && (
        <div className="rounded-xl bg-surface p-4 sm:p-6 space-y-3">
          <div className="font-semibold">Lời thoại</div>
          <Transcript turns={group.transcript} highlight={revealed} />
        </div>
      )}
      {translation}
    </div>
  );

  // Reading (có đoạn văn): 2 cột trên màn hình rộng, đoạn văn đứng yên khi cuộn câu hỏi.
  if (group.passages && group.passages.length > 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="lg:sticky lg:top-28 lg:max-h-[calc(100dvh-16rem)] lg:overflow-y-auto">{shared}</div>
        {questionList}
      </div>
    );
  }
  // Listening: phần chung ở trên, câu hỏi ở dưới.
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {shared}
      {questionList}
    </div>
  );
}
