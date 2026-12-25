/**
 * Làm một bộ đề (mọi Part dùng chung màn này).
 *
 * Luồng:
 *   1. Tải bộ đề (api.set) -> chia thành các trang (units.ts).
 *   2. Học viên chọn A–D; câu trả lời nằm trong state, và được chép vào sessionStorage
 *      (bản nháp, xem draft.ts) để không mất khi phiên hết hạn hay lỡ bấm sang trang khác.
 *   3. "Nộp bài" -> gửi tất cả lên server (api.submitAttempt), server chấm và lưu.
 *   4. Hiện màn kết quả; từ đó xem lại câu sai hoặc mọi câu, kèm đáp án, lời giải, video, bản dịch.
 * Hai chế độ (xem Mode trong draft.ts): Thi thử như trên; Luyện tập thì bước 2 hiện đáp án
 * từng câu ngay khi chọn. Cả hai đều nộp lên server để lưu điểm.
 * Phím tắt: A–D chọn đáp án (UnitView), ← → chuyển trang.
 *   "Làm lại" xoá câu trả lời và bắt đầu lần làm mới.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, LayoutGrid, Loader2, X } from 'lucide-react';
import { api, type AttemptResult, type Choice, type SetDetail } from '../../lib/api';
import { useShortcuts } from '../../lib/keyboard';
import { SKILL_LABEL, percent, partsLabel } from '../../lib/labels';
import type { Route } from '../../lib/route';
import { reportError, useApi } from '../../lib/useApi';
import { Button, ErrorBox, Loading, Meter } from '../ui';
import { AudioPlayer } from './AudioPlayer';
import { ResultSummary } from './ResultSummary';
import { UnitView } from './UnitView';
import { buildUnits } from './units';
import { type Mode, clearDraft, loadDraft, loadMode, saveDraft, saveMode } from './draft';

/** Giống MAX_TIME_MS trong server/progress.ts. */
const MAX_TIME_MS = 3 * 3600 * 1000;

const MODE_INFO: Record<Mode, { label: string; hint: string }> = {
  exam: { label: 'Thi thử', hint: 'Nộp bài xong mới xem được đáp án.' },
  practice: { label: 'Luyện tập', hint: 'Chọn câu nào xem ngay đáp án và lời giải câu đó.' },
};

interface Props {
  id: string;
  /** Gọi sau khi nộp thành công (Shell tải lại tiến độ). */
  onSubmitted: () => void;
  navigate: (route: Route) => void;
}

export function SetPlayer({ id, onSubmitted, navigate }: Props) {
  const { data, error, loading, reload } = useApi(() => api.set(id), [id]);

  if (loading) return <Loading />;
  if (error || !data) return <div className="p-6"><ErrorBox message={error ?? 'Không tải được bộ đề.'} onRetry={reload} /></div>;
  if (data.questions.length === 0) return <div className="p-6 text-sm text-ink-3">Bộ đề này chưa có câu hỏi.</div>;
  // Tách phần làm bài ra component riêng để bên trong chắc chắn đã có dữ liệu.
  return <Player detail={data} onSubmitted={onSubmitted} navigate={navigate} />;
}

function Player({ detail, onSubmitted, navigate }: { detail: SetDetail } & Omit<Props, 'id'>) {
  const { set, questions } = detail;
  const units = useMemo(() => buildUnits(detail), [detail]);

  const [unitIndex, setUnitIndex] = useState(0);
  // Bản nháp đọc 1 lần lúc mở bộ đề (hàm trong useState chỉ chạy lần đầu).
  const [draft] = useState(() => loadDraft(set.id));
  const [mode, setMode] = useState<Mode>(() => (draft ? draft.mode ?? 'exam' : loadMode()));
  const [answers, setAnswers] = useState<Record<string, Choice>>(draft?.answers ?? {});
  /** Thời gian (ms) từ lúc mở trang tới lần chọn đáp án cuối cùng của mỗi câu. */
  const [times, setTimes] = useState<Record<string, number>>(draft?.times ?? {});
  const [startedAt, setStartedAt] = useState(() => draft?.startedAt ?? new Date().toISOString());
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  /** Sau khi nộp: màn kết quả, xem câu chưa đúng, hoặc xem tất cả. */
  const [review, setReview] = useState<'result' | 'wrong' | 'all'>('result');
  const [showMap, setShowMap] = useState(false);
  const confirmRef = useRef<HTMLDialogElement>(null);
  /** Lần làm thứ mấy: đổi số này thì UnitView được tạo lại từ đầu (câu đang làm, video đang mở). */
  const [attempt, setAttempt] = useState(0);
  const switchRef = useRef<HTMLDialogElement>(null);

  // Lúc trang hiện tại được mở. Dùng useRef vì đổi giá trị này không cần vẽ lại màn hình.
  const shownAt = useRef(Date.now());
  useEffect(() => {
    shownAt.current = Date.now();
    document.getElementById('main-scroll')?.scrollTo(0, 0);
  }, [unitIndex, review]);

  // Câu hỏi -> số thứ tự trang chứa nó (để bấm số câu ở thanh điều hướng thì nhảy tới).
  const unitOf = useMemo(() => {
    const m = new Map<string, number>();
    units.forEach((u, i) => u.questions.forEach((q) => m.set(q.id, i)));
    return m;
  }, [units]);

  // Mỗi lần chọn đáp án thì lưu lại bản nháp (chưa nộp mới cần lưu).
  useEffect(() => {
    if (!result && Object.keys(answers).length > 0) saveDraft(set.id, { mode, answers, times, startedAt });
  }, [set.id, mode, answers, times, startedAt, result]);

  const resultById = useMemo(() => new Map(result?.answers.map((a) => [a.question_id, a]) ?? []), [result]);

  const hasSetAudio = Boolean(set.full_audio_url);
  const isListening = set.skill === 'LC';
  const hasUnitAudio = questions.some((q) => q.audio_url) || detail.groups.some((g) => g.audio_url);
  const hasAnyAudio = hasSetAudio || hasUnitAudio;
  const answeredCount = questions.filter((q) => answers[q.id]).length;
  const unit = units[unitIndex];

  const correctOf = useMemo(() => new Map(questions.map((q) => [q.id, q.correct])), [questions]);

  /** Luyện tập và chưa nộp: hiện đáp án từng câu ngay khi chọn. */
  const instant = mode === 'practice' && !result;
  // Câu chưa có đáp án thì không có gì để hiện, nên không khoá: chọn nhầm vẫn sửa được.
  const isRevealed = (questionId: string) =>
    result !== null || (instant && answers[questionId] !== undefined && correctOf.get(questionId) !== null);
  const correctSoFar = questions.filter((q) => q.correct !== null && answers[q.id] === q.correct).length;

  const choose = (questionId: string, choice: Choice) => {
    if (isRevealed(questionId)) return; // đã thấy đáp án thì không đổi được
    if (result || submitting) return; // đã nộp / đang gửi thì không đổi được (kẻo lệch với điểm server chấm)
    setAnswers((prev) => ({ ...prev, [questionId]: choice }));
    // Server từ chối time_ms > 3 giờ (coi là số sai), nên chặn trên ở đây:
    // để tab mở qua đêm không làm hỏng cả lần nộp bài.
    const elapsed = Math.min(Date.now() - shownAt.current, MAX_TIME_MS);
    setTimes((prev) => ({ ...prev, [questionId]: elapsed }));
  };

  /** Bấm "Nộp bài": còn câu trống thì hỏi lại, đủ thì nộp luôn. */
  const requestSubmit = () => {
    if (answeredCount < questions.length) confirmRef.current?.showModal();
    else void submit();
  };

  const submit = async () => {
    confirmRef.current?.close();
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await api.submitAttempt({
        set_id: set.id,
        started_at: startedAt,
        // Gửi mọi câu, câu chưa chọn thì chosen = null (bỏ trống).
        answers: questions.map((q) => ({
          question_id: q.id,
          chosen: answers[q.id] ?? null,
          time_ms: times[q.id],
        })),
      });
      // Màn kết quả không có trình phát, nên dừng audio đang nghe dở.
      document.querySelectorAll('audio').forEach((audio) => audio.pause());
      setResult(res);
      setReview('result');
      setShowMap(false);
      clearDraft(set.id);
      onSubmitted();
      document.getElementById('main-scroll')?.scrollTo(0, 0);
    } catch (err) {
      setSubmitError(reportError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const retry = () => {
    setAttempt((n) => n + 1);
    setSubmitError('');
    setAnswers({});
    setTimes({});
    setResult(null);
    setStartedAt(new Date().toISOString());
    setUnitIndex(0);
    shownAt.current = Date.now(); // đang ở trang 1 thì effect theo unitIndex không chạy lại
    clearDraft(set.id);
  };

  const applyMode = (next: Mode) => {
    setMode(next);
    saveMode(next);
  };

  /** Đang làm dở mà đổi chế độ thì phải làm lại từ đầu, để điểm không lẫn hai cách làm. */
  const requestMode = (next: Mode) => {
    if (next === mode) return;
    if (answeredCount > 0) switchRef.current?.showModal();
    else applyMode(next);
  };
  const otherMode: Mode = mode === 'exam' ? 'practice' : 'exam';

  const isWrong = (questionId: string) => resultById.get(questionId)?.is_correct === false;
  const wrongCount = questions.filter((q) => isWrong(q.id)).length;

  // Các trang đang được xem: mọi trang, hoặc chỉ những trang có câu chưa đúng.
  const visible = units.map((_, i) => i).filter((i) => !(result && review === 'wrong') || units[i].questions.some((q) => isWrong(q.id)));
  const at = visible.indexOf(unitIndex);
  const previous = visible[at - 1];
  const next = visible[at + 1];
  const onResultScreen = result !== null && review === 'result';

  const openReview = (mode: 'wrong' | 'all') => {
    const first = mode === 'wrong' ? units.findIndex((u) => u.questions.some((q) => isWrong(q.id))) : 0;
    setReview(mode);
    setUnitIndex(first);
  };

  useShortcuts((e) => {
    if (onResultScreen) return;
    const target = e.key === 'ArrowLeft' ? previous : e.key === 'ArrowRight' ? next : undefined;
    if (target !== undefined) setUnitIndex(target);
  });

  /** Màu ô số câu trong danh sách câu. */
  const mapClass = (questionId: string) => {
    if (!result && !answers[questionId]) return 'bg-paper text-ink-2 hover:bg-brand-soft';
    if (!isRevealed(questionId)) return 'bg-brand text-white'; // đã trả lời, chưa biết đúng sai
    const ok = result ? resultById.get(questionId)?.is_correct : answers[questionId] === correctOf.get(questionId);
    if (ok === true) return 'bg-ok-soft text-ok';
    if (ok === false) return 'bg-bad text-white';
    return 'bg-paper text-ink-3'; // chưa có đáp án
  };

  const submitLabel = instant ? 'Hoàn thành' : 'Nộp bài';
  const backToLesson = set.lesson_id ? () => navigate({ page: 'lesson', id: set.lesson_id! }) : undefined;
  const firstLabel = unit.questions[0].display_label;
  const lastLabel = unit.questions[unit.questions.length - 1].display_label;
  const position = firstLabel === lastLabel ? `Câu ${firstLabel}` : `Câu ${firstLabel} đến ${lastLabel}`;

  return (
    <div className="min-h-full flex flex-col">
      {/* Thanh trên: tên bộ đề, đã làm tới đâu, nộp bài. Dính ở đầu khi cuộn. */}
      <div className="sticky top-0 z-10 bg-paper border-b border-line">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center gap-3">
          <button
            onClick={backToLesson ?? (() => navigate({ page: 'home' }))}
            aria-label={backToLesson ? 'Về lesson' : 'Về trang chủ'}
            className="w-11 h-11 shrink-0 grid place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-bold leading-tight truncate">{set.title}</h1>
            <div className="text-sm text-ink-3 truncate">
              {SKILL_LABEL[set.skill]}, {partsLabel(set.parts)}
            </div>
          </div>
          {result ? (
            !onResultScreen && (
              <Button variant="secondary" onClick={() => setReview('result')}>
                Kết quả {result.score}/{result.graded}
              </Button>
            )
          ) : (
            <Button onClick={requestSubmit} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />} {submitLabel}
            </Button>
          )}
        </div>
        {!result && (
          <div className="max-w-6xl mx-auto px-3 sm:px-6 pb-3 flex items-center gap-3">
            <div role="group" aria-label="Chế độ làm bài" className="shrink-0 flex p-1 rounded-lg bg-line/60">
              {(['exam', 'practice'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => requestMode(m)}
                  disabled={submitting}
                  aria-pressed={m === mode}
                  title={MODE_INFO[m].hint}
                  className={`h-9 px-3 rounded-md text-sm font-semibold ${
                    m === mode ? 'bg-surface text-brand shadow-sm' : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {MODE_INFO[m].label}
                </button>
              ))}
            </div>
            <Meter value={percent(answeredCount, questions.length)} label="Số câu đã trả lời" />
            <span className="shrink-0 text-sm tabular-nums text-ink-2">{answeredCount}/{questions.length}</span>
            {instant && answeredCount > 0 && (
              <span className="hidden sm:inline shrink-0 text-sm font-semibold tabular-nums text-ok">Đúng {correctSoFar}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-5 space-y-4">
        {isListening && !hasAnyAudio && !onResultScreen && (
          <div className="text-sm text-warn bg-warn-soft rounded-lg px-3 py-2">
            Bộ đề này chưa có file nghe. Bạn vẫn làm được bằng cách đọc nội dung.
          </div>
        )}
        {/* Chỉ ẩn bằng CSS ở màn kết quả: gỡ hẳn ra thì audio mất vị trí đang nghe. */}
        {set.full_audio_url && (
          // Từng đoạn đã có audio riêng thì audio cả bộ chỉ là lựa chọn thêm: gập lại cho gọn.
          <details open={!hasUnitAudio} className={onResultScreen ? 'hidden' : 'max-w-3xl mx-auto'}>
            <summary className="w-fit cursor-pointer py-2 text-sm font-semibold text-lc">Nghe cả bộ liên tục như thi thật</summary>
            <AudioPlayer src={set.full_audio_url} />
          </details>
        )}

        {result && onResultScreen ? (
          <ResultSummary
            result={result}
            wrongCount={wrongCount}
            onReviewWrong={() => openReview('wrong')}
            onReviewAll={() => openReview('all')}
            onRetry={retry}
            onBack={backToLesson}
          />
        ) : (
          // key: mỗi trang là một UnitView mới (câu đang chọn, bật/tắt bản dịch về mặc định).
          <UnitView
            key={`${attempt}-${unit.key}`}
            unit={unit}
            answers={answers}
            onChoose={choose}
            isRevealed={isRevealed}
            instant={instant}
            hasSetAudio={hasSetAudio}
          />
        )}
        {!result && (
          <p className="hidden md:block text-center text-sm text-ink-3">Phím tắt: A, B, C, D chọn đáp án, ← → chuyển câu</p>
        )}
      </div>

      {/* Thanh dưới: chuyển trang và danh sách câu. Luôn nằm trong tầm tay. */}
      {!onResultScreen && (
        <div className="sticky bottom-0 z-10 bg-surface border-t border-line">
          {/* Đặt ở thanh dưới để đang cuộn ở đâu cũng thấy: bài CHƯA được nộp. */}
          {submitError && (
            <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-3"><ErrorBox message={`Chưa nộp được bài. ${submitError}`} /></div>
          )}
          {showMap && (
            <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 max-h-[45vh] overflow-y-auto">
              <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
                {questions.map((q) => {
                  const i = unitOf.get(q.id) ?? 0;
                  return (
                    <button
                      key={q.id}
                      onClick={() => {
                        // Đang lọc câu chưa đúng mà bấm câu khác thì chuyển sang xem tất cả.
                        if (review === 'wrong' && !visible.includes(i)) setReview('all');
                        setUnitIndex(i);
                        setShowMap(false);
                      }}
                      aria-current={i === unitIndex ? 'true' : undefined}
                      className={`h-11 rounded-md text-sm font-semibold tabular-nums ${mapClass(q.id)} ${
                        i === unitIndex ? 'ring-2 ring-inset ring-ink' : ''
                      }`}
                    >
                      {q.display_label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
            <Button variant="secondary" onClick={() => setUnitIndex(previous)} disabled={previous === undefined}>
              <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Trước</span>
            </Button>
            <button
              onClick={() => setShowMap((s) => !s)}
              aria-expanded={showMap}
              className="min-h-11 px-3 flex items-center gap-2 rounded-lg text-sm font-semibold text-ink-2 hover:bg-brand-soft hover:text-brand"
            >
              {showMap ? <X className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
              {position}
              {result && review === 'wrong' && <span className="font-normal text-ink-3">({at + 1}/{visible.length})</span>}
            </button>
            {next !== undefined ? (
              <Button variant={result ? 'primary' : 'secondary'} onClick={() => setUnitIndex(next)}>
                <span className="hidden sm:inline">Tiếp</span> <ArrowRight className="w-4 h-4" />
              </Button>
            ) : result ? (
              <Button onClick={() => setReview('result')}>Xong</Button>
            ) : (
              <Button onClick={requestSubmit} disabled={submitting}>{submitLabel}</Button>
            )}
          </div>
        </div>
      )}

      <dialog ref={switchRef} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-surface text-ink p-6 backdrop:bg-ink/50">
        <h2 className="text-lg font-bold">Chuyển sang {MODE_INFO[otherMode].label}?</h2>
        <p className="mt-2 text-ink-2">
          {MODE_INFO[otherMode].hint} Bạn sẽ làm lại từ đầu, {answeredCount} câu đã trả lời sẽ bị xoá.
        </p>
        <div className="mt-6 flex flex-row-reverse gap-2">
          <Button onClick={() => switchRef.current?.close()}>Làm tiếp</Button>
          <Button
            variant="ghost"
            onClick={() => {
              switchRef.current?.close();
              applyMode(otherMode);
              retry();
            }}
          >
            Xoá và chuyển
          </Button>
        </div>
      </dialog>

      {/* <dialog> có sẵn của trình duyệt: tự giữ focus bên trong và đóng bằng phím Esc. */}
      <dialog ref={confirmRef} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-surface text-ink p-6 backdrop:bg-ink/50">
        <h2 className="text-lg font-bold">Còn {questions.length - answeredCount} câu chưa trả lời</h2>
        <p className="mt-2 text-ink-2">Câu bỏ trống được tính là sai. Bạn muốn làm nốt hay nộp luôn?</p>
        {/* "Làm tiếp" đứng trước trong code để được focus sẵn: lỡ bấm Enter không bị nộp bài. */}
        <div className="mt-6 flex flex-row-reverse gap-2">
          <Button onClick={() => confirmRef.current?.close()}>Làm tiếp</Button>
          <Button variant="ghost" onClick={() => void submit()}>Nộp luôn</Button>
        </div>
      </dialog>
    </div>
  );
}
