/**
 * Một câu hỏi: số câu, audio/ảnh (Part 1/2), đề, các lựa chọn.
 * Sau khi nộp bài (`revealed`): tô đáp án đúng/sai, hiện phân tích từng lựa chọn,
 * lời giải và video chữa bài (nếu câu có video).
 */
import React, { useState } from 'react';
import { Check, PlayCircle, X } from 'lucide-react';
import type { Choice, Question } from '../../lib/api';
import { Markdown } from '../../lib/markdown';
import { AudioPlayer } from './AudioPlayer';

interface Props {
  q: Question;
  chosen: Choice | undefined;
  onChoose: (choice: Choice) => void;
  revealed: boolean;
  /** Bộ đề có file nghe chung không (để biết câu LC có nghe được không). */
  hasSetAudio: boolean;
  /** Câu đang làm trong nhóm (Part 6 tô chỗ trống tương ứng; phím A–D áp vào câu này). */
  active?: boolean;
  onActivate?: () => void;
}

export function QuestionView({ q, chosen, onChoose, revealed, hasSetAudio, active, onActivate }: Props) {
  const [showVideo, setShowVideo] = useState(false);
  const isListening = q.part <= 4;
  const canListen = Boolean(q.audio_url) || hasSetAudio;
  // Part 1/2: lựa chọn (và câu hỏi Part 2) là phần được đọc trong audio, đề thi
  // không in ra. Có audio thì giấu chữ tới khi nộp bài; không có audio thì
  // phải hiện chữ, nếu không học viên không làm được.
  const hideText = !revealed && (q.part === 1 || q.part === 2) && canListen;
  const ungraded = q.correct === null;

  /** Màu của một lựa chọn: [khung, ô chữ cái]. */
  const optionStyle = (label: Choice): [string, string] => {
    const picked: [string, string] = ['border-brand bg-brand-soft', 'bg-brand text-white'];
    if (!revealed) {
      return label === chosen ? picked : ['border-line bg-surface hover:border-brand', 'bg-paper text-ink-2'];
    }
    if (label === q.correct) return ['border-ok bg-ok-soft', 'bg-ok text-white'];
    if (label === chosen) return ungraded ? picked : ['border-bad bg-bad-soft', 'bg-bad text-white'];
    return ['border-line bg-surface', 'bg-paper text-ink-3'];
  };

  return (
    <div
      id={`q-${q.id}`}
      onClick={onActivate}
      className={`rounded-xl bg-surface p-4 sm:p-6 space-y-4 scroll-mt-32 scroll-mb-24 ${active ? 'ring-2 ring-brand/50' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-bold text-brand">Câu {q.display_label}</span>
        {ungraded && <span className="text-sm text-warn">Chưa có đáp án</span>}
        {revealed && !ungraded && (
          chosen === q.correct ? (
            <span className="flex items-center gap-1 text-sm font-semibold text-ok"><Check className="w-4 h-4" /> Đúng</span>
          ) : (
            <span className="flex items-center gap-1 text-sm font-semibold text-bad">
              <X className="w-4 h-4" /> {chosen ? 'Sai' : 'Bỏ trống'}, đáp án là {q.correct}
            </span>
          )
        )}
      </div>

      {q.image_url && <img src={q.image_url} alt={`Ảnh câu ${q.display_label}`} className="mx-auto max-h-[34vh] rounded-lg" />}
      {q.audio_url && <AudioPlayer src={q.audio_url} />}
      {isListening && !canListen && (
        <div className="text-sm text-warn bg-warn-soft rounded-lg px-3 py-2">
          Câu này chưa có file nghe. Bạn đọc nội dung để làm nhé.
        </div>
      )}

      {q.stem && !hideText && <p className="text-lg font-medium leading-relaxed">{q.stem}</p>}
      {revealed && q.stem_vi && <p className="text-ink-2">{q.stem_vi}</p>}
      {hideText && <p className="text-sm text-ink-3">Nghe audio rồi chọn đáp án.</p>}

      {/* Lựa chọn chỉ có chữ cái (Part 1/2) thì xếp ngang cho gọn. */}
      <div className={hideText ? 'grid grid-flow-col auto-cols-fr gap-2' : 'space-y-2'}>
        {q.options.map((o) => {
          const [box, badge] = optionStyle(o.label);
          return (
            <button
              key={o.label}
              disabled={revealed}
              aria-pressed={chosen === o.label}
              onClick={(e: React.MouseEvent) => {
                // Không để cú bấm lan ra khung câu hỏi (onActivate): chọn xong thì
                // UnitView đã chuyển "câu đang làm" sang câu kế tiếp.
                e.stopPropagation();
                onChoose(o.label);
              }}
              className={`w-full flex items-start gap-3 text-left rounded-lg border p-3 transition-colors ${box} ${hideText ? 'justify-center' : ''}`}
            >
              <span className={`w-7 h-7 shrink-0 grid place-items-center rounded-full text-sm font-bold ${badge}`}>{o.label}</span>
              {!hideText && (
                <span className="flex-1 min-w-0 pt-0.5 space-y-1">
                  <span className="block leading-relaxed">{o.text}</span>
                  {revealed && o.text_vi && <span className="block text-sm text-ink-2">{o.text_vi}</span>}
                  {revealed && o.analysis_vi && <span className="block text-sm text-ink-2 leading-relaxed">{o.analysis_vi}</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {revealed && q.video_url && (
        showVideo ? (
          <video controls autoPlay src={q.video_url} className="w-full rounded-lg bg-black" />
        ) : (
          <button
            onClick={() => setShowVideo(true)}
            className="w-full min-h-12 flex items-center justify-center gap-2 rounded-lg bg-brand-soft text-brand text-sm font-semibold hover:bg-brand hover:text-white transition-colors"
          >
            <PlayCircle className="w-5 h-5" /> Xem video chữa câu này
          </button>
        )
      )}

      {revealed && q.explanation_md && (
        <div className="border-t border-line pt-4">
          <h3 className="font-semibold mb-2">Lời giải</h3>
          <Markdown text={q.explanation_md} className="text-ink-2" />
        </div>
      )}
    </div>
  );
}
