/** Lời thoại LC Part 3/4: từng lượt nói, phần in đậm (chứa đáp án) được tô màu. */
import React from 'react';
import type { TranscriptTurn } from '../../lib/api';
import { ACCENT_LABEL } from '../../lib/labels';

interface Props {
  turns: TranscriptTurn[];
  /** false = không tô phần chứa đáp án (dùng khi chưa nộp bài). */
  highlight: boolean;
}

export function Transcript({ turns, highlight }: Props) {
  return (
    <div className="space-y-4 leading-relaxed">
      {turns.map((turn, i) => (
        <div key={i} className="sm:flex gap-4">
          <span
            className={`block sm:w-24 shrink-0 pt-0.5 text-sm font-semibold ${
              turn.gender === 'M' ? 'text-lc' : 'text-rc'
            }`}
            title={`Giọng ${ACCENT_LABEL[turn.accent] ?? turn.accent}`}
          >
            {turn.gender === 'M' ? 'Nam' : 'Nữ'}, {ACCENT_LABEL[turn.accent] ?? turn.accent}
          </span>
          <p>
            {turn.runs.map((run, j) =>
              run.b && highlight ? (
                <mark key={j} className="bg-warn-soft text-ink font-semibold rounded px-0.5">
                  {run.t}
                </mark>
              ) : (
                <React.Fragment key={j}>{run.t}</React.Fragment>
              ),
            )}
          </p>
        </div>
      ))}
    </div>
  );
}
