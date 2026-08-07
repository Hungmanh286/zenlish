import React, { useState, useEffect } from 'react';
import { SUBMARINE_LESSONS } from '../data/toeicCourseData';
import { Question } from '../types';
import { Clock, Play, CheckCircle, Award, AlertTriangle, ArrowRight, RotateCcw, Check, X } from 'lucide-react';
import confetti from 'canvas-confetti';

interface MockTestViewProps {
  onFinishTest: (score: number, total: number) => void;
}

export const MockTestView: React.FC<MockTestViewProps> = ({ onFinishTest }) => {
  const [testMode, setTestMode] = useState<'selection' | 'testing' | 'result'>('selection');
  const [selectedMinutes, setSelectedMinutes] = useState<number>(15);
  const [testQuestions, setTestQuestions] = useState<Question[]>([]);
  const [testAnswers, setTestAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState<number>(15 * 60);
  const [activeQIndex, setActiveQIndex] = useState<number>(0);

  // Filter all questions from the course for mock tests
  const allQuestions: Question[] = SUBMARINE_LESSONS.flatMap((l) => l.questions);

  const startTest = (minutes: number) => {
    // Select 15 random or sequential questions for the timed test
    const shuffled = [...allQuestions].sort(() => 0.5 - Math.random());
    const subset = shuffled.slice(0, 15);
    setTestQuestions(subset);
    setTestAnswers({});
    setSelectedMinutes(minutes);
    setTimeLeft(minutes * 60);
    setActiveQIndex(0);
    setTestMode('testing');
  };

  // Timer Countdown Effect
  useEffect(() => {
    if (testMode !== 'testing') return;

    if (timeLeft <= 0) {
      handleSubmitTest();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [testMode, timeLeft]);

  const handleSubmitTest = () => {
    setTestMode('result');
    let correct = 0;
    testQuestions.forEach((q) => {
      if (testAnswers[q.id] === q.correctAnswer) {
        correct++;
      }
    });

    onFinishTest(correct, testQuestions.length);

    if (correct >= testQuestions.length * 0.7) {
      confetti({
        particleCount: 80,
        spread: 100,
        origin: { y: 0.6 },
      });
    }
  };

  const handleSelectAnswer = (qId: number, optionId: string) => {
    setTestAnswers((prev) => ({
      ...prev,
      [qId]: optionId,
    }));
  };

  const minutesDisplay = Math.floor(timeLeft / 60);
  const secondsDisplay = timeLeft % 60;

  if (testMode === 'selection') {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-8">
        <div className="bg-gradient-to-r from-indigo-900 to-indigo-950 p-6 rounded-2xl text-white shadow-md">
          <span className="bg-amber-400 text-indigo-950 text-xs font-black px-2.5 py-0.5 rounded uppercase tracking-wider">
            SUBMARINE MOCK TEST
          </span>
          <h1 className="text-2xl font-black mt-2 mb-1">Thi Thử TOEIC Định Kỳ & Luyện Đề</h1>
          <p className="text-xs text-indigo-200">
            Luyện tập dưới áp lực thời gian chuẩn 30 giây/câu để tăng phản xạ và khả năng làm bài dưới phòng thi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-3">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Mini Test Part 5 (15 Phút)</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                15 câu hỏi trắc nghiệm từ vựng & ngữ pháp chuẩn cấu trúc đề thi thật Part 5 TOEIC.
              </p>
            </div>
            <button
              onClick={() => startTest(15)}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>BẮT ĐẦU (15 PHÚT)</span>
            </button>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-3">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Sprint Test Tốc Độ (10 Phút)</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                15 câu hỏi phản xạ nhanh. Yêu cầu hoàn thành nhanh chóng để kiểm tra phản xạ từ loại & thì.
              </p>
            </div>
            <button
              onClick={() => startTest(10)}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-indigo-950 font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Play className="w-4 h-4 fill-indigo-950" />
              <span>BẮT ĐẦU (10 PHÚT)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (testMode === 'testing') {
    const q = testQuestions[activeQIndex];

    return (
      <div className="max-w-3xl mx-auto space-y-5 pb-10">
        {/* Sticky Timer Bar */}
        <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xs flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-rose-600 animate-pulse" />
            <span className="font-mono text-xl font-black text-rose-600">
              {String(minutesDisplay).padStart(2, '0')}:{String(secondsDisplay).padStart(2, '0')}
            </span>
          </div>

          <div className="text-xs font-bold text-slate-500">
            Đã làm: <span className="text-indigo-600 font-black">{Object.keys(testAnswers).length}/{testQuestions.length}</span> câu
          </div>

          <button
            onClick={handleSubmitTest}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-xs cursor-pointer"
          >
            NỘP BÀI THI
          </button>
        </div>

        {/* Question Selector Pills */}
        <div className="flex flex-wrap gap-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
          {testQuestions.map((tq, idx) => {
            const answered = testAnswers[tq.id] !== undefined;
            const isActive = idx === activeQIndex;

            return (
              <button
                key={tq.id}
                onClick={() => setActiveQIndex(idx)}
                className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white ring-2 ring-indigo-300'
                    : answered
                    ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                    : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
            {q.part} • Câu hỏi {activeQIndex + 1}
          </div>

          <h3 className="text-lg font-bold text-slate-900 leading-snug">
            {q.questionText}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {q.options.map((opt) => {
              const isSelected = testAnswers[q.id] === opt.id;

              return (
                <button
                  key={opt.id}
                  onClick={() => handleSelectAnswer(q.id, opt.id)}
                  className={`text-left p-3.5 rounded-xl border text-sm font-medium transition-all flex items-center gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-950 font-bold ring-2 ring-indigo-500'
                      : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-xs shrink-0 ${
                      isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {opt.id}
                  </span>
                  <span>{opt.text}</span>
                </button>
              );
            })}
          </div>

          <div className="flex justify-between pt-3 border-t border-slate-100">
            <button
              onClick={() => setActiveQIndex((prev) => Math.max(0, prev - 1))}
              disabled={activeQIndex === 0}
              className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Câu Trước
            </button>

            <button
              onClick={() => setActiveQIndex((prev) => Math.min(testQuestions.length - 1, prev + 1))}
              disabled={activeQIndex === testQuestions.length - 1}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
            >
              Câu Tiếp
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Result Mode
  let score = 0;
  testQuestions.forEach((q) => {
    if (testAnswers[q.id] === q.correctAnswer) score++;
  });
  const percent = Math.round((score / testQuestions.length) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* Result Summary Banner */}
      <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-xs text-center space-y-3">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-2xl mx-auto">
          🏆
        </div>
        <h2 className="text-2xl font-black text-slate-900">KẾT QUẢ BÀI THI THỬ</h2>
        <div className="text-4xl font-black text-indigo-600">
          {score} / {testQuestions.length} <span className="text-sm text-slate-400 font-bold">({percent}%)</span>
        </div>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          {percent >= 80
            ? 'Xuất sắc! Bạn đã sẵn sàng bứt phá điểm số trong kỳ thi TOEIC thực tế.'
            : 'Khá tốt! Hãy xem lại chi tiết phần chữa bài để khắc phục các câu chưa đúng.'}
        </p>

        <button
          onClick={() => setTestMode('selection')}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Làm Bài Thi Mới</span>
        </button>
      </div>

      {/* Review Questions Breakdown */}
      <div className="space-y-4">
        <h3 className="font-extrabold text-slate-800 text-base">CHỮA BÀI THI CHI TIẾT:</h3>
        {testQuestions.map((q, idx) => {
          const userAns = testAnswers[q.id];
          const isQCorrect = userAns === q.correctAnswer;

          return (
            <div key={q.id} className="bg-white border border-slate-200 p-5 rounded-2xl shadow-xs space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-indigo-600 uppercase">
                  Câu {idx + 1} ({q.part})
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                    isQCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {isQCorrect ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                  <span>{isQCorrect ? 'Đúng' : 'Sai'}</span>
                </span>
              </div>

              <h4 className="font-bold text-slate-800 text-sm">{q.questionText}</h4>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {q.options.map((opt) => (
                  <div
                    key={opt.id}
                    className={`p-2 rounded-lg border font-medium ${
                      opt.id === q.correctAnswer
                        ? 'bg-emerald-50 border-emerald-400 font-bold text-emerald-900'
                        : opt.id === userAns && !isQCorrect
                        ? 'bg-rose-50 border-rose-400 font-bold text-rose-900'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <strong>{opt.id}.</strong> {opt.text}
                  </div>
                ))}
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1 text-slate-700">
                <div><strong>Giải thích:</strong> {q.explanation}</div>
                <div className="italic text-slate-600">"{q.translation}"</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
