import React, { useState } from 'react';
import { DailyReminderConfig } from '../types';
import { X, Bell, Clock, Volume2, Sparkles, CheckCircle2 } from 'lucide-react';

interface DailyReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: DailyReminderConfig;
  onSaveConfig: (updated: DailyReminderConfig) => void;
}

export const DailyReminderModal: React.FC<DailyReminderModalProps> = ({
  isOpen,
  onClose,
  config,
  onSaveConfig,
}) => {
  if (!isOpen) return null;

  const [enabled, setEnabled] = useState<boolean>(config.enabled);
  const [time, setTime] = useState<string>(config.time || '20:00');
  const [dailyQuestionGoal, setDailyQuestionGoal] = useState<number>(config.dailyQuestionGoal || 20);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(config.soundEnabled);
  const [testNotificationSent, setTestNotificationSent] = useState<boolean>(false);

  const handleSave = () => {
    onSaveConfig({
      enabled,
      time,
      daysOfWeek: [1, 2, 3, 4, 5, 6, 0], // All days
      dailyQuestionGoal,
      soundEnabled,
    });
    onClose();
  };

  const handleTestNotification = () => {
    if ('Notification' in window) {
      Notification.requestPermission().then((permission) => {
        if (permission === 'granted') {
          new Notification('TOEIC Master - Nhắc nhở học tập!', {
            body: `Đã đến giờ ôn luyện TOEIC (${time}). Hãy hoàn thành ${dailyQuestionGoal} câu bài tập hôm nay!`,
            icon: '/favicon.ico',
          });
          setTestNotificationSent(true);
        } else {
          alert('Vui lòng cấp quyền thông báo trên trình duyệt của bạn.');
        }
      });
    } else {
      alert(`Đã kích hoạt thông báo thử nghiệm! Đã đến giờ học TOEIC lúc ${time}.`);
      setTestNotificationSent(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-6 relative animate-in fade-in duration-200">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">Cấu Hình Nhắc Nhở Hàng Ngày</h2>
            <p className="text-xs text-slate-500 font-medium">Đặt lịch nhắc nhở rèn luyện thói quen tự học TOEIC mỗi ngày</p>
          </div>
        </div>

        {/* Form Body */}
        <div className="space-y-5">
          {/* Toggle Switch */}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
            <div>
              <span className="text-sm font-bold text-slate-800 block">Kích hoạt Báo thức / Nhắc nhở</span>
              <span className="text-[11px] text-slate-500">Tự động báo giờ luyện tập mỗi ngày</span>
            </div>
            <button
              onClick={() => setEnabled(!enabled)}
              className={`w-11 h-6 rounded-full relative transition-colors cursor-pointer ${
                enabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <div
                className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all shadow-xs ${
                  enabled ? 'right-0.5' : 'left-0.5'
                }`}
              ></div>
            </button>
          </div>

          {/* Time Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>Thời Gian Nhắc Nhở Mỗi Tối:</span>
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              disabled={!enabled}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-lg font-black text-indigo-900 focus:outline-none focus:border-indigo-600 focus:bg-white disabled:opacity-50 transition-all"
            />
          </div>

          {/* Daily Goal Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Mục Tiêu Số Câu Bài Tập / Ngày:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[15, 20, 30].map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => setDailyQuestionGoal(goal)}
                  disabled={!enabled}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    dailyQuestionGoal === goal
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {goal} câu
                </button>
              ))}
            </div>
          </div>

          {/* Sound Toggle */}
          <div className="flex items-center justify-between text-xs text-slate-700 font-bold">
            <span className="flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-indigo-600" />
              <span>Âm thanh nhắc nhở</span>
            </span>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
              disabled={!enabled}
              className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
            />
          </div>

          {/* Test Notification Button */}
          <button
            onClick={handleTestNotification}
            type="button"
            className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer border border-slate-200"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Gửi Thông Báo Mẫu Để Kiểm Tra</span>
          </button>

          {testNotificationSent && (
            <p className="text-[11px] text-emerald-600 font-bold text-center">
              ✓ Đã gửi thông báo nhắc nhở mẫu thành công!
            </p>
          )}
        </div>

        {/* Modal Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Hủy Bỏ
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>LƯU CẤU HÌNH</span>
          </button>
        </div>
      </div>
    </div>
  );
};
