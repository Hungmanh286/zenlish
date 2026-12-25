/**
 * Đoạn văn Reading (Part 6/7).
 *
 * Part 6 có chỗ trống viết là `___131___` trong body: ta đổi thành một nút
 * nhỏ ghi số câu, tô đậm nút của câu đang làm; bấm vào nút thì chuyển sang câu đó.
 * Part 7 đoạn đôi/ba nằm chung một body (không tách từng văn bản).
 */
import React from 'react';
import type { Passage } from '../../lib/api';

interface Props {
  passages: Passage[];
  /** Số câu đang làm (vd '131'), để tô chỗ trống tương ứng. */
  activeLabel?: string;
  onBlankClick?: (label: string) => void;
  /** Hiện ghi chú phân tích của giáo trình (chỉ sau khi nộp bài). */
  showNotes: boolean;
}

function renderBody(body: string, activeLabel: string | undefined, onBlankClick?: (label: string) => void) {
  // split với nhóm bắt (\d+): các phần tử ở vị trí lẻ là số câu của chỗ trống.
  // Vd 'ký với ___131___ guard' -> ['ký với ', '131', ' guard'].
  return body.split(/_{2,}(\d+)_{2,}/g).map((part, i) => {
    if (i % 2 === 0) return <React.Fragment key={i}>{part}</React.Fragment>;
    const active = part === activeLabel;
    return (
      <button
        key={i}
        onClick={() => onBlankClick?.(part)}
        className={`inline-block mx-0.5 px-3 rounded-md font-sans text-sm font-bold align-baseline border ${
          active
            ? 'bg-brand text-white border-brand'
            : 'bg-brand-soft text-brand border-brand/40 hover:border-brand'
        }`}
      >
        {part}
      </button>
    );
  });
}

export function PassageView({ passages, activeLabel, onBlankClick, showNotes }: Props) {
  return (
    <div className="space-y-4">
      {passages.map((p, i) => (
        <div key={i} className="rounded-xl bg-surface p-5 sm:p-7 space-y-3">
          {p.title && <div className="text-sm font-semibold text-ink-3">{p.title}</div>}
          {/* whitespace-pre-line: giữ xuống dòng như trong đề. */}
          <div className="font-reading text-[17px] leading-[1.75] whitespace-pre-line">
            {renderBody(p.body, activeLabel, onBlankClick)}
          </div>
          {showNotes && p.notes && p.notes.length > 0 && (
            <ul className="mt-4 list-disc pl-5 text-sm text-ink-2 space-y-1 border-t border-line pt-4">
              {p.notes.map((n, j) => (
                <li key={j}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
