import React, { useState } from 'react';
import { SUBMARINE_LESSONS } from '../data/toeicCourseData';
import { Layers, RotateCcw, ArrowRight, ArrowLeft, Check, Sparkles, Volume2 } from 'lucide-react';

export const FlashcardsView: React.FC = () => {
  // Extract vocabulary / formulas from lessons
  const flashcardList = [
    {
      id: 1,
      term: 'S + have/has + PII (V3/ed)',
      category: 'Cấu trúc Thì',
      definition: 'Thì Hiện tại hoàn thành',
      detail: 'Diễn tả hành động xảy ra trong quá khứ kéo dài đến hiện tại. Dấu hiệu: since + mốc thời gian, for + khoảng thời gian, just, recently, already, yet.',
      example: 'The company has launched a new product line since March.',
    },
    {
      id: 2,
      term: 'Decide / Plan / Expect / Offer + To V',
      category: 'Động từ + To V',
      definition: 'Động từ luôn theo sau bởi To-V',
      detail: 'Các động từ chỉ ý định, quyết định, hứa hẹn hay mong chờ luôn dùng To-V làm tân ngữ.',
      example: 'The board decided to postpone the quarterly meeting.',
    },
    {
      id: 3,
      term: 'Avoid / Consider / Delay / Suggest + V-ing',
      category: 'Động từ + V-ing',
      definition: 'Động từ luôn theo sau bởi V-ing',
      detail: 'Tránh (avoid), cân nhắc (consider), trì hoãn (delay/postpone), đề xuất (suggest) luôn đi kèm Danh động từ.',
      example: 'We should avoid making unnecessary expenditures.',
    },
    {
      id: 4,
      term: 'Because of / Due to / Thanks to + N / V-ing',
      category: 'Giới từ chỉ lý do',
      definition: 'Bởi vì / Nhờ có (+ Cụm danh từ)',
      detail: 'Khác với liên từ "Because + S + V", các giới từ này bắt buộc đứng trước Cụm danh từ hoặc Danh động từ V-ing.',
      example: 'The flight was delayed due to severe weather conditions.',
    },
    {
      id: 5,
      term: 'Although / Even though + S + V',
      category: 'Liên từ chỉ nhượng bộ',
      definition: 'Mặc dù (+ Mệnh đề có S + V)',
      detail: 'Dùng để nối 2 mệnh đề có quan hệ đối lập. Tránh nhầm lẫn với "Despite / In spite of + N".',
      example: 'Although the deadline was tight, the team finished on time.',
    },
    {
      id: 6,
      term: 'Representative (n)',
      category: 'Danh từ đuôi -ive đặc biệt',
      definition: 'Người đại diện / Đại diện kinh doanh',
      detail: 'Dù có đuôi -ive (thường là tính từ), từ này lại là Danh từ chỉ người rất phổ biến trong đề thi TOEIC.',
      example: 'Our customer service representative will assist you shortly.',
    },
    {
      id: 7,
      term: 'Be responsible for + N / V-ing',
      category: 'Cụm Tính từ + Giới từ',
      definition: 'Chịu trách nhiệm về công việc gì',
      detail: 'Cụm cố định xuất hiện dày đặc trong Part 5 & 6.',
      example: 'Ms. Lee is responsible for overseeing the marketing campaign.',
    },
    {
      id: 8,
      term: 'Look forward to + V-ing / N',
      category: 'Cụm từ đặc biệt',
      definition: 'Rất mong chờ / Trông mong điều gì',
      detail: 'Từ "to" ở đây là Giới từ, do đó theo sau bắt buộc là V-ing hoặc Noun (KHÔNG dùng V nguyên thể).',
      example: 'We look forward to receiving your job application.',
    },
  ];

  const [cardIndex, setCardIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [masteredIds, setMasteredIds] = useState<number[]>([]);

  const card = flashcardList[cardIndex];
  const isMastered = masteredIds.includes(card.id);

  const toggleMastered = () => {
    if (isMastered) {
      setMasteredIds((prev) => prev.filter((id) => id !== card.id));
    } else {
      setMasteredIds((prev) => [...prev, card.id]);
    }
  };

  const handleSpeech = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-12">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-900 to-indigo-950 p-6 rounded-2xl text-white shadow-md flex items-center justify-between">
        <div>
          <span className="bg-amber-400 text-indigo-950 text-xs font-black px-2.5 py-0.5 rounded uppercase tracking-wider inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> FLASHCARDS
          </span>
          <h1 className="text-xl font-black mt-2">Thẻ Từ Vựng & Cấu Trúc Ngữ Pháp</h1>
          <p className="text-xs text-indigo-200 mt-1">Lật thẻ ôn luyện các cấu trúc ăn điểm TOEIC Submarine.</p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-amber-300">{masteredIds.length}/{flashcardList.length}</span>
          <div className="text-[10px] text-indigo-300 font-bold uppercase">Đã thuộc</div>
        </div>
      </div>

      {/* Main Flip Card Container */}
      <div
        onClick={() => setIsFlipped(!isFlipped)}
        className="w-full min-h-[280px] bg-white border-2 border-indigo-200 rounded-3xl p-8 shadow-md flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:border-indigo-400 hover:shadow-lg relative overflow-hidden select-none"
      >
        <span className="absolute top-4 left-4 text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
          {card.category}
        </span>

        <button
          onClick={(e) => {
            e.stopPropagation();
            handleSpeech(card.term);
          }}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          title="Phát âm"
        >
          <Volume2 className="w-4 h-4" />
        </button>

        {!isFlipped ? (
          /* FRONT SIDE */
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-black text-indigo-950 tracking-tight">
              {card.term}
            </h2>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              (Nhấn vào đây để lật xem giải thích)
            </p>
          </div>
        ) : (
          /* BACK SIDE */
          <div className="space-y-4 max-w-md">
            <div className="text-lg font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200 inline-block">
              {card.definition}
            </div>
            <p className="text-xs text-slate-700 leading-relaxed font-medium">
              {card.detail}
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-mono text-left">
              <strong>Ví dụ:</strong> "{card.example}"
            </div>
          </div>
        )}

        <div className="absolute bottom-3 text-[10px] font-bold text-slate-400">
          Mặt {isFlipped ? 'Sau (Giải nghĩa)' : 'Trước (Từ / Công thức)'} • Thẻ {cardIndex + 1}/{flashcardList.length}
        </div>
      </div>

      {/* Card Controls */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            setIsFlipped(false);
            setCardIndex((prev) => Math.max(0, prev - 1));
          }}
          disabled={cardIndex === 0}
          className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-xs text-slate-700 hover:bg-white disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Thẻ Trước</span>
        </button>

        <button
          onClick={toggleMastered}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
            isMastered
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:border-emerald-500 hover:text-emerald-700'
          }`}
        >
          <Check className="w-4 h-4" />
          <span>{isMastered ? 'Đã Ghi Nhớ' : 'Đánh Dấu Thuộc'}</span>
        </button>

        <button
          onClick={() => {
            setIsFlipped(false);
            setCardIndex((prev) => Math.min(flashcardList.length - 1, prev + 1));
          }}
          disabled={cardIndex === flashcardList.length - 1}
          className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold text-xs hover:bg-indigo-700 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
        >
          <span>Thẻ Tiếp</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
