import React, { useState } from 'react';
import { UserTarget } from '../types';
import { X, Award, Target, CheckCircle2, ShieldCheck, PenTool } from 'lucide-react';

interface CommitmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  userTarget: UserTarget;
  onSaveTarget: (updated: UserTarget) => void;
}

export const CommitmentModal: React.FC<CommitmentModalProps> = ({
  isOpen,
  onClose,
  userTarget,
  onSaveTarget,
}) => {
  if (!isOpen) return null;

  const [studentName, setStudentName] = useState<string>(userTarget.studentName || 'Học Viên Submarine');
  const [targetScore, setTargetScore] = useState<number>(userTarget.targetScore || 750);
  const [minimumScore, setMinimumScore] = useState<number>(userTarget.minimumScore || 650);

  const handleSave = () => {
    onSaveTarget({
      ...userTarget,
      studentName,
      targetScore,
      minimumScore,
      signedDate: new Date().toLocaleDateString('vi-VN'),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 sm:p-8 space-y-6 relative animate-in fade-in duration-200">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-1.5 border-b border-slate-100 pb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full border border-indigo-100 uppercase tracking-wider">
            <Award className="w-4 h-4 text-amber-500" />
            BẢN CAM KẾT MỤC TIÊU ZENLISH SUBMARINE
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Cam Kết Chinh Phục Chứng Chỉ TOEIC
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Thiết lập mục tiêu điểm số và tuân thủ các hành vi then chốt để đạt kết quả tối ưu.
          </p>
        </div>

        {/* Form Controls */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Họ và Tên Học Viên:
            </label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:border-indigo-600 focus:bg-white transition-all"
              placeholder="Nhập họ và tên..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Mục Tiêu Mong Muốn (Score Goal):
              </label>
              <select
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-indigo-700 focus:outline-none focus:border-indigo-600 focus:bg-white transition-all cursor-pointer"
              >
                <option value={550}>550+ Điểm TOEIC</option>
                <option value={650}>650+ Điểm TOEIC</option>
                <option value={750}>750+ Điểm TOEIC (Khuyên dùng)</option>
                <option value={850}>850+ Điểm TOEIC (Bứt phá)</option>
                <option value={900}>900+ Điểm TOEIC (Chuyên nghiệp)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Mục Tiêu Tối Thiểu Cần Đạt:
              </label>
              <select
                value={minimumScore}
                onChange={(e) => setMinimumScore(Number(e.target.value))}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-emerald-700 focus:outline-none focus:border-indigo-600 focus:bg-white transition-all cursor-pointer"
              >
                <option value={500}>500 Điểm</option>
                <option value={600}>600 Điểm</option>
                <option value={650}>650 Điểm</option>
                <option value={700}>700 Điểm</option>
              </select>
            </div>
          </div>
        </div>

        {/* Commitment Terms (According to Page 4 of the book) */}
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-2 text-xs text-slate-700 font-medium">
          <div className="font-bold text-slate-900 text-xs uppercase flex items-center gap-1.5 text-indigo-900">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            Các hành vi then chốt cam kết thực hiện:
          </div>
          <ul className="space-y-1.5 pl-4 list-disc text-slate-600">
            <li>Hoàn thành 100% bài tập về nhà trong giáo trình 16 bài học Submarine.</li>
            <li>Học đúng và đủ lịch học hàng ngày được nhắc nhở.</li>
            <li>Hỏi giáo viên hoặc nhóm hỗ trợ tới khi thực sự hiểu bản chất bài học.</li>
            <li>Luyện làm bài tập cho tới khi ĐẠT TIÊU CHUẨN tổi thiểu 80% độ chính xác.</li>
          </ul>
        </div>

        {/* Signature Box */}
        <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase">Xác nhận ký tên:</span>
            <div className="text-base font-black text-indigo-950 italic flex items-center gap-2">
              <PenTool className="w-4 h-4 text-indigo-600" />
              <span>{studentName}</span>
            </div>
          </div>
          <div className="text-right text-[11px] font-semibold text-slate-500">
            Ngày ký: <strong className="text-slate-800">{userTarget.signedDate || new Date().toLocaleDateString('vi-VN')}</strong>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Hủy Bỏ
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>LƯU BẢN CAM KẾT</span>
          </button>
        </div>
      </div>
    </div>
  );
};
