import React from 'react';
import { SUBMARINE_LESSONS } from '../data/toeicCourseData';
import { Lesson, UserTarget } from '../types';
import { CheckCircle2, BookOpen, Layers, Award, Sparkles, PieChart } from 'lucide-react';

interface SidebarProps {
  selectedLessonId: number;
  onSelectLesson: (id: number) => void;
  completedLessons: number[];
  userTarget: UserTarget;
  onOpenCommitmentModal: () => void;
  onOpenOverviewModal: () => void;
  onOpenFlashcards: () => void;
  activeMainMode: 'course' | 'flashcards' | 'mocktest';
  setActiveMainMode: (mode: 'course' | 'flashcards' | 'mocktest') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  selectedLessonId,
  onSelectLesson,
  completedLessons,
  userTarget,
  onOpenCommitmentModal,
  onOpenOverviewModal,
  onOpenFlashcards,
  activeMainMode,
  setActiveMainMode,
}) => {
  const totalLessons = SUBMARINE_LESSONS.length;
  const completedCount = completedLessons.length;
  const completionPercent = Math.round((completedCount / totalLessons) * 100);

  return (
    <aside className="w-64 border-r border-slate-200 bg-white flex flex-col shrink-0 overflow-y-auto px-2 py-4 gap-3 text-sm">
      {/* Quick Navigation Modes */}
      <div className="px-2 space-y-1">
        <button
          onClick={() => setActiveMainMode('course')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeMainMode === 'course'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Lộ trình Submarine</span>
        </button>

        <button
          onClick={onOpenFlashcards}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-bold transition-all cursor-pointer ${
            activeMainMode === 'flashcards'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4 text-amber-500" />
          <span>Thẻ từ vựng & Ngữ pháp</span>
        </button>

        <button
          onClick={onOpenOverviewModal}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-semibold text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
        >
          <PieChart className="w-4 h-4 text-indigo-500" />
          <span>Cấu trúc Đề thi TOEIC</span>
        </button>
      </div>

      <hr className="border-slate-100 my-1" />

      {/* Curriculum Section Header */}
      <div className="flex items-center justify-between px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
        <span>Lộ trình 16 Bài học</span>
        <span className="text-[11px] font-bold text-indigo-600">{completedCount}/{totalLessons}</span>
      </div>

      {/* Course Overall Progress Bar */}
      <div className="px-3">
        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
          <div
            className="bg-indigo-600 h-full rounded-full transition-all duration-500"
            style={{ width: `${completionPercent}%` }}
          ></div>
        </div>
      </div>

      {/* Lesson List */}
      <div className="flex-1 overflow-y-auto px-1 space-y-1 pr-1">
        {SUBMARINE_LESSONS.map((lesson: Lesson) => {
          const isSelected = selectedLessonId === lesson.id && activeMainMode === 'course';
          const isCompleted = completedLessons.includes(lesson.id);

          return (
            <button
              key={lesson.id}
              onClick={() => {
                setActiveMainMode('course');
                onSelectLesson(lesson.id);
              }}
              className={`w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-xs transition-all cursor-pointer ${
                isSelected
                  ? 'bg-indigo-50 text-indigo-900 border border-indigo-200 font-bold shadow-xs'
                  : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${
                  isCompleted
                    ? 'bg-emerald-100 text-emerald-700'
                    : isSelected
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : String(lesson.id).padStart(2, '0')}
              </span>
              <div className="truncate flex-1">
                <div className="truncate font-semibold">{lesson.title.replace(/^Lesson \d+:\s*/, '')}</div>
                <div className="text-[10px] text-slate-400 font-normal truncate">{lesson.grammarFocus}</div>
              </div>
            </button>
          );
        })}
      </div>

      <hr className="border-slate-100 my-1" />

      {/* Skill Breakdown Indicator */}
      <div className="px-3 space-y-2">
        <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Phân loại kỹ năng
        </div>
        <div>
          <div className="flex justify-between text-[11px] font-medium text-slate-600 mb-1">
            <span>Listening LC (Part 1-4)</span>
            <span className="font-bold text-blue-600">80/100 (405đ)</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div className="bg-blue-500 h-1.5 rounded-full" style={{ width: '80%' }}></div>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-medium text-slate-600 mb-1">
            <span>Reading RC (Part 5-7)</span>
            <span className="font-bold text-indigo-600">72/100 (350đ)</span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: '72%' }}></div>
          </div>
        </div>
      </div>

      {/* Target Commitment Widget at Sidebar Bottom */}
      <div className="p-3 bg-indigo-900 rounded-xl text-white shadow-md mt-1 relative overflow-hidden">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-300" /> Cam kết Submarine
          </span>
          <span className="bg-amber-400 text-indigo-950 font-extrabold text-[10px] px-1.5 py-0.5 rounded">
            {userTarget.targetScore}+ ĐIỂM
          </span>
        </div>
        <p className="text-[11px] text-indigo-100 font-medium leading-tight mb-2">
          "Đã ký cam kết đạt mục tiêu tối thiểu {userTarget.minimumScore} điểm TOEIC"
        </p>
        <button
          onClick={onOpenCommitmentModal}
          className="w-full py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-indigo-500"
        >
          <Award className="w-3.5 h-3.5 text-amber-300" />
          <span>Xem Bản Cam Kết</span>
        </button>
      </div>
    </aside>
  );
};
