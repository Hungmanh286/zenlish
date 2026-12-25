/** Màn kết quả sau khi nộp bài (do server chấm): điểm, điểm từng Part, và việc nên làm tiếp. */
import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { AttemptResult } from '../../lib/api';
import { percent } from '../../lib/labels';
import { Button, Meter } from '../ui';

interface Props {
  result: AttemptResult;
  wrongCount: number;
  onReviewWrong: () => void;
  onReviewAll: () => void;
  onRetry: () => void;
  /** Về lesson; bộ đề không thuộc lesson nào thì không có. */
  onBack?: () => void;
}

export function ResultSummary({ result, wrongCount, onReviewWrong, onReviewAll, onRetry, onBack }: Props) {
  const ungraded = result.total - result.graded;
  const skipped = result.answers.filter((a) => a.chosen === null).length;
  const score = percent(result.score, result.graded);

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-6">
      {result.graded > 0 ? (
        <div>
          <h2 className="font-semibold text-ink-2">Kết quả của bạn</h2>
          <div className="mt-2 flex items-baseline gap-4 tabular-nums">
            <span className="text-7xl font-bold tracking-tight text-brand-deep">
              {result.score}
              <span className="text-3xl text-ink-3">/{result.graded}</span>
            </span>
            <span className="text-2xl font-semibold text-brand">{score}%</span>
          </div>
          <p className="mt-3 text-ink-2">
            {wrongCount === 0
              ? 'Bạn đúng tất cả các câu được chấm.'
              : `Còn ${wrongCount} câu chưa đúng. Đọc lời giải ngay lúc này là dễ nhớ nhất.`}
          </p>
        </div>
      ) : (
        <h2 className="text-2xl font-bold">Đã nộp bài. Bộ này chưa có đáp án để chấm.</h2>
      )}

      {(skipped > 0 || ungraded > 0) && (
        <p className="text-sm text-ink-3">
          {skipped > 0 && `Bỏ trống ${skipped} câu. `}
          {ungraded > 0 && `${ungraded} câu chưa có đáp án nên không tính điểm.`}
        </p>
      )}

      {result.parts.length > 1 && result.graded > 0 && (
        <div className="space-y-4">
          {result.parts.map((p) => (
            <div key={p.part} className="grid grid-cols-[4rem_1fr_4rem] items-center gap-3 text-sm">
              <span className="font-semibold">Part {p.part}</span>
              <Meter value={percent(p.correct, p.graded)} label={`Tỉ lệ đúng Part ${p.part}`} />
              <span className="text-right tabular-nums text-ink-2">{p.correct}/{p.graded}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {wrongCount > 0 && <Button onClick={onReviewWrong}>Xem {wrongCount} câu chưa đúng</Button>}
        <Button variant={wrongCount > 0 ? 'secondary' : 'primary'} onClick={onReviewAll}>Xem tất cả lời giải</Button>
        <Button variant="ghost" onClick={onRetry}><RotateCcw className="w-4 h-4" /> Làm lại</Button>
        {onBack && <Button variant="ghost" onClick={onBack}>Về lesson</Button>}
      </div>
    </div>
  );
}
