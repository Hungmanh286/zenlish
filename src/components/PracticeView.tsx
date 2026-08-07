import React, { useState } from 'react';
import { Lesson, Question } from '../types';
import { CheckCircle2, XCircle, Bookmark, ArrowRight, ArrowLeft, RotateCcw, Sparkles, Check, FileText } from 'lucide-react';
import confetti from 'canvas-confetti';

interface PracticeViewProps {
  lesson: Lesson;
  userAnswers: Record<number, string>;
  onAnswerQuestion: (questionId: number, optionId: string, isCorrect: boolean) => void;
  bookmarkedIds: number[];
  onToggleBookmark: (questionId: number) => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  lesson,
  userAnswers,
  onAnswerQuestion,
  bookmarkedIds,
  onToggleBookmark,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [showExplanation, setShowExplanation] = useState<boolean>(true);

  const questions = lesson.questions;
  const currentQ: Question | undefined = questions[currentIndex];

  if (!currentQ) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
        <p className="text-slate-500 font-medium">Chưa có bài tập cho bài học này.</p>
      </div>
    );
  }

  const selectedAnswer = userAnswers[currentQ.id];
  const isAnswered = selectedAnswer !== undefined;
  const isCorrect = selectedAnswer === currentQ.correctAnswer;
  const isBookmarked = bookmarkedIds.includes(currentQ.id);

  const handleSelectOption = (optionId: string) => {
    if (isAnswered) return; // Prevent re-answering
    const correct = optionId === currentQ.correctAnswer;
    onAnswerQuestion(currentQ.id, optionId, correct);

    if (correct) {
      confetti({
        particleCount: 30,
        spread: 60,
        origin: { y: 0.8 },
      });
    }
  };

  const answeredCount = questions.filter((q) => userAnswers[q.id] !== undefined).length;
  const correctCount = questions.filter((q) => userAnswers[q.id] === q.correctAnswer).length;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      {/* Header bar for practice */}
      <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 bg-indigo-600 text-white rounded-lg flex items-center justify-center font-bold text-xs">
            {lesson.id}
          </span>
          <div>
            <h2 className="font-extrabold text-slate-800 text-base leading-none">
              Bài tập: {lesson.title}
            </h2>
            <span className="text-[11px] font-semibold text-slate-400">
              {questions.length} câu hỏi chuẩn đề thi TOEIC Submarine
            </span>
          </div>
        </div>

        {/* Progress pills */}
        <div className="flex items-center gap-4 text-xs font-bold">
          <div className="flex items-center gap-1.5 text-slate-600">
            <span>Tiến độ:</span>
            <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
              {answeredCount}/{questions.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Đúng: {correctCount}/{answeredCount}</span>
          </div>
        </div>
      </div>

      {/* Question Navigation Bar */}
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-tight mr-2">Câu hỏi:</span>
        {questions.map((q, idx) => {
          const ans = userAnswers[q.id];
          const isQAnswered = ans !== undefined;
          const isQCorrect = ans === q.correctAnswer;
          const isCurrent = idx === currentIndex;

          let btnClass = 'bg-white text-slate-600 border-slate-200 hover:border-indigo-400';
          if (isCurrent) {
            btnClass = 'bg-indigo-600 text-white font-extrabold ring-2 ring-indigo-300 border-transparent';
          } else if (isQAnswered) {
            btnClass = isQCorrect
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
              : 'bg-rose-100 text-rose-800 border-rose-300 font-bold';
          }

          return (
            <button
              key={q.id}
              onClick={() => setCurrentIndex(idx)}
              className={`w-7 h-7 rounded-lg text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center ${btnClass}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Main Question Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
        {/* Context Text for Part 6/7 Reading */}
        {currentQ.contextText && (
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs text-slate-800 font-serif leading-relaxed space-y-2 max-h-60 overflow-y-auto">
            <div className="font-sans font-bold text-indigo-900 text-xs flex items-center gap-1.5 uppercase tracking-wider mb-1">
              <FileText className="w-4 h-4 text-indigo-600" />
              <span>Văn Bản Đọc Hiểu (Reading Passages)</span>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 leading-relaxed">
              {currentQ.contextText}
            </pre>
          </div>
        )}

        {/* Question Text */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-100">
              {currentQ.part} {currentQ.grammarCategory ? `• ${currentQ.grammarCategory}` : ''}
            </span>

            <button
              onClick={() => onToggleBookmark(currentQ.id)}
              className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'bg-amber-50 text-amber-700 border-amber-300'
                  : 'text-slate-400 border-slate-200 hover:text-slate-600'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>{isBookmarked ? 'Đã Lưu' : 'Lưu Câu Hỏi'}</span>
            </button>
          </div>

          <h3 className="text-lg font-bold text-slate-900 leading-relaxed">
            Câu {currentIndex + 1}. {currentQ.questionText}
          </h3>
        </div>

        {/* Options List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {currentQ.options.map((opt) => {
            const isOptSelected = selectedAnswer === opt.id;
            const isOptCorrect = opt.id === currentQ.correctAnswer;

            let optionStyle = 'bg-white border-slate-200 text-slate-800 hover:border-indigo-500 hover:bg-indigo-50/50';

            if (isAnswered) {
              if (isOptCorrect) {
                optionStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold ring-2 ring-emerald-400';
              } else if (isOptSelected && !isOptCorrect) {
                optionStyle = 'bg-rose-50 border-rose-500 text-rose-950 font-bold ring-2 ring-rose-400';
              } else {
                optionStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60';
              }
            }

            return (
              <button
                key={opt.id}
                onClick={() => handleSelectOption(opt.id)}
                disabled={isAnswered}
                className={`text-left p-3.5 rounded-xl border text-sm font-medium transition-all flex items-start gap-3 cursor-pointer ${optionStyle}`}
              >
                <span
                  className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${
                    isAnswered && isOptCorrect
                      ? 'bg-emerald-600 text-white'
                      : isAnswered && isOptSelected && !isOptCorrect
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {opt.id}
                </span>
                <span className="flex-1 leading-snug">{opt.text}</span>
                {isAnswered && isOptCorrect && <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>

        {/* Answer Explanation & Translation Box */}
        {isAnswered && (
          <div className="space-y-3 pt-2">
            <div
              className={`p-4 rounded-xl border space-y-3 text-xs ${
                isCorrect ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950' : 'bg-slate-50 border-indigo-200 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between border-b pb-2 border-slate-200/60">
                <div className="flex items-center gap-2 font-bold text-sm">
                  {isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-800">Chính xác! Đáp án đúng là {currentQ.correctAnswer}</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-600" />
                      <span className="text-rose-800">Rất tiếc! Đáp án đúng là {currentQ.correctAnswer}</span>
                    </>
                  )}
                </div>
                <span className="font-semibold text-slate-500 uppercase text-[10px]">Chữa bài chi tiết</span>
              </div>

              {/* Giải thích ngữ pháp */}
              <div>
                <strong className="text-indigo-900 block mb-1">💡 Giải thích ngữ pháp / từ vựng:</strong>
                <p className="text-slate-700 leading-relaxed">{currentQ.explanation}</p>
              </div>

              {/* Dịch nghĩa Tiếng Việt */}
              <div className="pt-1">
                <strong className="text-indigo-900 block mb-1">🇻🇳 Dịch nghĩa câu hoàn chỉnh:</strong>
                <p className="text-slate-700 font-medium italic leading-relaxed">"{currentQ.translation}"</p>
              </div>
            </div>
          </div>
        )}

        {/* Previous / Next Controls */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <button
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="px-4 py-2 rounded-lg border border-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Câu Trước</span>
          </button>

          <span className="text-xs font-bold text-slate-400">
            {currentIndex + 1} / {questions.length}
          </span>

          <button
            onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
            disabled={currentIndex === questions.length - 1}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          >
            <span>Câu Tiếp</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
