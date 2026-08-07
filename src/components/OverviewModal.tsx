import React from 'react';
import { TOEIC_PARTS_OVERVIEW, COMMON_TOEIC_TOPICS } from '../data/overviewData';
import { X, Award, CheckCircle2, PieChart, Briefcase } from 'lucide-react';

interface OverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OverviewModal: React.FC<OverviewModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full p-6 sm:p-8 space-y-6 relative animate-in fade-in duration-200 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <PieChart className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900">Tổng Quan Cấu Trúc Đề Thi TOEIC (990 Points)</h2>
            <p className="text-xs text-slate-500 font-medium">Bảng mục tiêu điểm số khóa học TOEIC Submarine (Zenlish)</p>
          </div>
        </div>

        {/* TOEIC Parts Table */}
        <div className="space-y-3">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            <span>1. Cấu Trúc Đề Thi & Target Mục Tiêu Từng Phần (Submarine Target)</span>
          </h3>

          <div className="overflow-x-auto border border-slate-200 rounded-2xl">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Kỹ năng / Part</th>
                  <th className="px-3 py-2.5">Số câu</th>
                  <th className="px-3 py-2.5">Mục tiêu Submarine</th>
                  <th className="px-3 py-2.5">Thời gian & Mô tả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {TOEIC_PARTS_OVERVIEW.map((item, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                    <td className="px-3 py-2.5 font-bold text-indigo-900">{item.part}: {item.name}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800">{item.questionCount} câu</td>
                    <td className="px-3 py-2.5 font-extrabold text-emerald-700 bg-emerald-50/50">
                      {item.submarineTargetCount} / {item.questionCount} câu
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 leading-normal">{item.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Common Topics List */}
        <div className="space-y-3">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-indigo-600" />
            <span>2. 10+ Chủ Đề Thường Gặp Trong Đề Thi TOEIC</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {COMMON_TOEIC_TOPICS.map((topic) => (
              <div key={topic.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <div className="font-extrabold text-indigo-950">
                  {topic.id}. {topic.name} ({topic.englishName})
                </div>
                <p className="text-[11px] text-slate-600">{topic.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {topic.vocabSample.map((v, vIdx) => (
                    <span key={vIdx} className="bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[10px] text-indigo-700 font-mono">
                      {v}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-right">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all cursor-pointer"
          >
            ĐÃ HÌNH DUNG
          </button>
        </div>
      </div>
    </div>
  );
};
