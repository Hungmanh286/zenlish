import React from 'react';
import { BookOpen, Flame, Bell, Award, Target, RotateCcw } from 'lucide-react';
import { UserTarget, DailyReminderConfig } from '../types';

interface HeaderProps {
  streakDays: number;
  userTarget: UserTarget;
  reminderConfig: DailyReminderConfig;
  onOpenCommitmentModal: () => void;
  onOpenReminderModal: () => void;
  onResetProgress: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  streakDays,
  userTarget,
  reminderConfig,
  onOpenCommitmentModal,
  onOpenReminderModal,
  onResetProgress,
}) => {
  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 shrink-0 z-20">
      {/* App Logo & Title */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-sm shrink-0">
          <BookOpen className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-lg tracking-tight uppercase text-indigo-950">
              TOEIC MASTER
            </span>
            <span className="text-indigo-600 font-bold text-xs bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
              SUBMARINE ZENLISH
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-medium hidden sm:block">
            Giáo trình Luyện thi TOEIC Chuẩn Quốc Tế
          </p>
        </div>
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Daily Streak */}
        <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 rounded-full border border-amber-200 text-xs font-bold shadow-xs">
          <Flame className="w-4 h-4 text-amber-500 fill-amber-500 animate-pulse" />
          <span>{streakDays} Ngày Liên Tục</span>
        </div>

        {/* Target Goal Button */}
        <button
          onClick={onOpenCommitmentModal}
          className="hidden md:flex items-center gap-2 px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-full border border-indigo-200 text-xs font-bold transition-colors cursor-pointer"
          title="Bản Cam Kết Mục Tiêu Điểm Số"
        >
          <Target className="w-3.5 h-3.5 text-indigo-600" />
          <span>Mục tiêu: {userTarget.targetScore}+ TOEIC</span>
        </button>

        {/* Daily Reminder Bell */}
        <button
          onClick={onOpenReminderModal}
          className={`relative p-2 rounded-lg border transition-all cursor-pointer ${
            reminderConfig.enabled
              ? 'bg-indigo-50 text-indigo-600 border-indigo-200 hover:bg-indigo-100'
              : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'
          }`}
          title="Nhắc nhở học tập hàng ngày"
        >
          <Bell className="w-4 h-4" />
          {reminderConfig.enabled && (
            <span className="absolute top-1 right-1 w-2 h-2 bg-indigo-600 rounded-full ring-2 ring-white"></span>
          )}
        </button>

        {/* Reset Progress button */}
        <button
          onClick={onResetProgress}
          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          title="Đặt lại tiến độ học"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        {/* User Badge Avatar */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-extrabold text-xs shadow-xs">
            {userTarget.studentName ? userTarget.studentName.slice(0, 2).toUpperCase() : 'TO'}
          </div>
          <div className="hidden lg:block text-left leading-none">
            <div className="text-xs font-bold text-slate-800">{userTarget.studentName || 'Học Viên'}</div>
            <span className="text-[10px] text-emerald-600 font-semibold">Submarine Member</span>
          </div>
        </div>
      </div>
    </header>
  );
};
