import React from 'react';
import { Lesson } from '../types';
import { BookOpen, CheckCircle, ArrowRight, Lightbulb, Sparkles, HelpCircle } from 'lucide-react';

interface TheoryViewProps {
  lesson: Lesson;
  onGoToPractice: () => void;
  isCompleted: boolean;
  onMarkCompleted: () => void;
}

export const TheoryView: React.FC<TheoryViewProps> = ({
  lesson,
  onGoToPractice,
  isCompleted,
  onMarkCompleted,
}) => {
  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-8">
      {/* Lesson Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-950 p-6 rounded-2xl text-white shadow-md relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <span className="px-2.5 py-1 bg-indigo-700/80 text-amber-300 text-xs font-bold rounded-md uppercase tracking-wider border border-indigo-500/50 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {lesson.pageRange}
          </span>
          <button
            onClick={onMarkCompleted}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              isCompleted
                ? 'bg-emerald-500 text-white'
                : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
            }`}
          >
            <CheckCircle className="w-3.5 h-3.5" />
            <span>{isCompleted ? 'Đã Học Xong' : 'Đánh Dấu Đã Học'}</span>
          </button>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black tracking-tight mb-2">
          {lesson.title}
        </h1>
        <p className="text-sm text-indigo-100 font-medium leading-relaxed max-w-2xl">
          {lesson.subtitle}
        </p>

        <div className="mt-4 pt-4 border-t border-indigo-700/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-indigo-200">
            <strong>Trọng tâm ngữ pháp:</strong>
            <span className="bg-indigo-950 px-2 py-0.5 rounded text-amber-300 font-mono">
              {lesson.grammarFocus}
            </span>
          </div>
          <button
            onClick={onGoToPractice}
            className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-indigo-950 font-extrabold rounded-lg shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span>Vào Làm Bài Tập ({lesson.questions.length})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary Box */}
      <div className="bg-amber-50/80 border border-amber-200 p-4 rounded-xl text-slate-800 text-xs leading-relaxed space-y-1.5">
        <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
          <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Tóm tắt cốt lõi bài học</span>
        </div>
        <p className="text-slate-700 font-medium">{lesson.summary}</p>
      </div>

      {/* 3 Steps Practice Method if available */}
      {lesson.threeStepsGuide && (
        <div className="bg-white border border-indigo-100 p-5 rounded-2xl shadow-xs space-y-3">
          <h3 className="font-bold text-indigo-950 text-base flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center">3</span>
            <span>3 Bước Luyện Tập & Giải Đề Thi (Phương Pháp Submarine)</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {lesson.threeStepsGuide.map((step, idx) => (
              <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="text-xs font-extrabold text-indigo-600 uppercase">Bước {idx + 1}</div>
                <p className="text-xs text-slate-700 leading-normal">{step}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Theory Sections */}
      <div className="space-y-6">
        {lesson.theorySections.map((sec, sIdx) => (
          <div key={sIdx} className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-4">
            <h3 className="font-bold text-slate-800 text-lg border-b border-slate-100 pb-2">
              {sec.title}
            </h3>

            <p className="text-sm text-slate-600 leading-relaxed font-normal">{sec.content}</p>

            {/* Table if present */}
            {sec.tableHeaders && sec.tableRows && (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-100/80 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      {sec.tableHeaders.map((h, hIdx) => (
                        <th key={hIdx} className="px-3 py-2.5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sec.tableRows.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2.5 font-medium text-slate-700">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Bullet Points */}
            {sec.bulletPoints && (
              <ul className="space-y-1.5 text-xs text-slate-700 pl-4 list-disc font-medium">
                {sec.bulletPoints.map((bp, bIdx) => (
                  <li key={bIdx}>{bp}</li>
                ))}
              </ul>
            )}

            {/* Examples */}
            {sec.examples && (
              <div className="space-y-2 pt-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ví dụ minh họa:</span>
                <div className="space-y-2">
                  {sec.examples.map((ex, eIdx) => (
                    <div key={eIdx} className="p-3 bg-indigo-50/40 border border-indigo-100 rounded-xl text-xs space-y-0.5">
                      <div className="font-bold text-indigo-900 font-mono">{ex.sentence}</div>
                      <div className="text-slate-600 font-medium">{ex.translation}</div>
                      {ex.note && <div className="text-indigo-600 font-semibold italic text-[11px]">{ex.note}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Bottom Practice Prompt */}
      <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-xs text-center space-y-3">
        <h4 className="font-bold text-slate-800 text-base">Bạn đã nắm chắc lý thuyết bài học này?</h4>
        <p className="text-xs text-slate-500">Hãy bắt đầu giải các bài tập thực hành từ cuốn sách TOEIC Submarine ngay bây giờ.</p>
        <button
          onClick={onGoToPractice}
          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm rounded-xl shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Luyện Tập Bài Tập ({lesson.questions.length} câu)</span>
        </button>
      </div>
    </div>
  );
};
