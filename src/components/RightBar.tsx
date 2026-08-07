import React from 'react';
import { DailyReminderConfig, UserProgress } from '../types';
import { Bell, Clock, Edit2, Zap, Target, TrendingUp, CheckCircle, Flame } from 'lucide-react';

interface RightBarProps {
  reminderConfig: DailyReminderConfig;
  userProgress: UserProgress;
  onToggleReminder: () => void;
  onOpenReminderModal: () => void;
  onStartQuickPractice: () => void;
}

export const RightBar: React.FC<RightBarProps> = ({
  reminderConfig,
  userProgress,
  onToggleReminder,
  onOpenReminderModal,
  onStartQuickPractice,
}) => {
  const totalAnswered = userProgress.questionsAnswered;
  const accuracy = totalAnswered > 0 ? Math.round((userProgress.correctAnswers / totalAnswered) * 100) : 0;

  return (
    <aside className="w-72 bg-slate-50 border-l border-slate-200 shrink-0 flex flex-col p-4 gap-5 overflow-y-auto">
      {/* Widget 1: Nhắc nhở hàng ngày */}
      <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Bell className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-800 text-sm">Nhắc Nhở Hàng Ngày</h3>
          </div>
          {/* Toggle Switch */}
          <button
            onClick={onToggleReminder}
            className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
              reminderConfig.enabled ? 'bg-indigo-600' : 'bg-slate-300'
            }`}
            title="Bật/Tắt nhắc nhở"
          >
            <div
              className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all shadow-xs ${
                reminderConfig.enabled ? 'right-0.5' : 'left-0.5'
              }`}
            ></div>
          </button>
        </div>

        {/* Schedule box */}
        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
          <div className="text-indigo-600 font-extrabold text-2xl tracking-tight">
            {reminderConfig.time}
          </div>
          <div className="flex-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">LỊCH HỌC TỐI NAY</p>
            <p className="text-xs font-semibold text-slate-700">
              {reminderConfig.enabled ? `${reminderConfig.dailyQuestionGoal} câu bài tập TOEIC` : 'Đã tắt nhắc nhở'}
            </p>
          </div>
          <button
            onClick={onOpenReminderModal}
            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
            title="Sửa giờ nhắc nhở"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-[11px] text-slate-400 text-center font-medium italic leading-relaxed">
          "Học ít nhưng đều đặn là chìa khóa đạt 750+ TOEIC Submarine"
        </p>
      </div>

      {/* Widget 2: Thống kê học tập hôm nay */}
      <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-200 space-y-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <span>Thống Kê Tiến Độ</span>
          </h3>
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
            Hôm nay
          </span>
        </div>

        {/* Bar chart representation */}
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-2">
          <div className="text-[10px] font-bold text-slate-400 uppercase">Hoạt động tuần này</div>
          <div className="flex items-end gap-1.5 h-20 pt-2">
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-indigo-200 w-full rounded-t-xs h-[40%]"></div>
              <span className="text-[9px] text-slate-400">T2</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-indigo-200 w-full rounded-t-xs h-[65%]"></div>
              <span className="text-[9px] text-slate-400">T3</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-indigo-300 w-full rounded-t-xs h-[50%]"></div>
              <span className="text-[9px] text-slate-400">T4</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-indigo-600 w-full rounded-t-xs h-[90%]"></div>
              <span className="text-[9px] font-bold text-indigo-600">T5</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-slate-200 w-full rounded-t-xs h-[20%]"></div>
              <span className="text-[9px] text-slate-400">T6</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-slate-200 w-full rounded-t-xs h-[15%]"></div>
              <span className="text-[9px] text-slate-400">T7</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="bg-slate-200 w-full rounded-t-xs h-[10%]"></div>
              <span className="text-[9px] text-slate-400">CN</span>
            </div>
          </div>
        </div>

        {/* Numbers grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 text-center">
            <div className="text-xl font-black text-indigo-700">{totalAnswered}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Câu đã hoàn thành</div>
          </div>
          <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-center">
            <div className="text-xl font-black text-emerald-700">{accuracy}%</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Tỉ lệ chính xác</div>
          </div>
        </div>

        {/* Mastered lessons pill */}
        <div className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600">
          <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
          <span className="text-[11px] leading-tight">
            Đã hoàn thành <strong className="text-slate-800">{userProgress.completedLessons.length} / 16</strong> bài học
          </span>
        </div>

        {/* Quick Launch Test Button */}
        <button
          onClick={onStartQuickPractice}
          className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-extrabold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer mt-auto"
        >
          <Zap className="w-4 h-4 fill-white text-white" />
          <span>VÀO LUYỆN ĐỀ NHANH</span>
        </button>
      </div>
    </aside>
  );
};
