import React, { useState, useEffect } from 'react';
import { fetchLessons } from './api';
import { Lesson, UserTarget, DailyReminderConfig, UserProgress } from './types';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { RightBar } from './components/RightBar';
import { TheoryView } from './components/TheoryView';
import { PracticeView } from './components/PracticeView';
import { MockTestView } from './components/MockTestView';
import { FlashcardsView } from './components/FlashcardsView';
import { CommitmentModal } from './components/CommitmentModal';
import { DailyReminderModal } from './components/DailyReminderModal';
import { OverviewModal } from './components/OverviewModal';
import { Bell, Flame, CheckCircle, Award } from 'lucide-react';

export default function App() {
  // Selected Lesson State
  const [selectedLessonId, setSelectedLessonId] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'theory' | 'practice' | 'mocktest'>('theory');
  const [activeMainMode, setActiveMainMode] = useState<'course' | 'flashcards' | 'mocktest'>('course');

  // Modals
  const [isCommitmentModalOpen, setIsCommitmentModalOpen] = useState<boolean>(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState<boolean>(false);
  const [isOverviewModalOpen, setIsOverviewModalOpen] = useState<boolean>(false);

  // User Target Commitment
  const [userTarget, setUserTarget] = useState<UserTarget>(() => {
    const saved = localStorage.getItem('toeic_user_target');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return {
      studentName: 'Học Viên Submarine',
      targetScore: 750,
      minimumScore: 650,
      signedDate: '06/08/2026',
      lcTarget: 80,
      rcTarget: 72,
      reasons: ['Chinh phục chứng chỉ TOEIC chuẩn quốc tế', 'Tốt nghiệp ra trường & sẵn sàng cho công việc tốt'],
    };
  });

  // Daily Reminder Configuration
  const [reminderConfig, setReminderConfig] = useState<DailyReminderConfig>(() => {
    const saved = localStorage.getItem('toeic_reminder_config');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return {
      enabled: true,
      time: '20:00',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      dailyQuestionGoal: 20,
      soundEnabled: true,
    };
  });

  // User Learning Progress
  const [userProgress, setUserProgress] = useState<UserProgress>(() => {
    const saved = localStorage.getItem('toeic_user_progress');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* ignore */ }
    }
    return {
      completedLessons: [1],
      questionsAnswered: 12,
      correctAnswers: 10,
      streakDays: 14,
      lastStudiedDate: new Date().toISOString().split('T')[0],
      bookmarkedQuestionIds: [],
      answersHistory: {},
    };
  });

  // Save state updates to LocalStorage
  useEffect(() => {
    localStorage.setItem('toeic_user_target', JSON.stringify(userTarget));
  }, [userTarget]);

  useEffect(() => {
    localStorage.setItem('toeic_reminder_config', JSON.stringify(reminderConfig));
  }, [reminderConfig]);

  useEffect(() => {
    localStorage.setItem('toeic_user_progress', JSON.stringify(userProgress));
  }, [userProgress]);

  // Bài học lấy từ backend. null = đang tải.
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    fetchLessons()
      .then(setLessons)
      .catch((err: Error) => setLoadError(err.message));
  }, []);

  // Chưa có dữ liệu thì dừng ở đây; phần giao diện bên dưới luôn có ít nhất một bài học.
  if (loadError || !lessons || lessons.length === 0) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-50 p-6 text-center text-sm text-slate-600">
        {loadError
          ? `Không tải được bài học (${loadError}). Hãy kiểm tra backend đã chạy chưa: bun run server`
          : !lessons
            ? 'Đang tải bài học…'
            : 'Chưa có bài học nào. Hãy nạp dữ liệu: bun run seed'}
      </div>
    );
  }

  // Current Lesson
  const currentLesson: Lesson = lessons.find((l) => l.id === selectedLessonId) || lessons[0];

  // Answer question handler
  const handleAnswerQuestion = (questionId: number, optionId: string, isCorrect: boolean) => {
    setUserProgress((prev) => {
      if (prev.answersHistory[questionId] !== undefined) return prev; // Already answered

      return {
        ...prev,
        questionsAnswered: prev.questionsAnswered + 1,
        correctAnswers: isCorrect ? prev.correctAnswers + 1 : prev.correctAnswers,
        answersHistory: {
          ...prev.answersHistory,
          [questionId]: optionId,
        },
      };
    });
  };

  // Toggle bookmark question
  const handleToggleBookmark = (questionId: number) => {
    setUserProgress((prev) => {
      const exists = prev.bookmarkedQuestionIds.includes(questionId);
      return {
        ...prev,
        bookmarkedQuestionIds: exists
          ? prev.bookmarkedQuestionIds.filter((id) => id !== questionId)
          : [...prev.bookmarkedQuestionIds, questionId],
      };
    });
  };

  // Mark lesson as completed
  const handleMarkLessonCompleted = (lessonId: number) => {
    setUserProgress((prev) => {
      const isCompleted = prev.completedLessons.includes(lessonId);
      return {
        ...prev,
        completedLessons: isCompleted
          ? prev.completedLessons.filter((id) => id !== lessonId)
          : [...prev.completedLessons, lessonId],
      };
    });
  };

  // Reset progress
  const handleResetProgress = () => {
    if (window.confirm('Bạn có chắc chắn muốn đặt lại toàn bộ tiến độ học tập không?')) {
      setUserProgress({
        completedLessons: [],
        questionsAnswered: 0,
        correctAnswers: 0,
        streakDays: 1,
        lastStudiedDate: new Date().toISOString().split('T')[0],
        bookmarkedQuestionIds: [],
        answersHistory: {},
      });
    }
  };

  return (
    <div className="flex flex-col h-screen w-full bg-slate-50 text-slate-900 font-sans overflow-hidden">
      {/* Header */}
      <Header
        streakDays={userProgress.streakDays}
        userTarget={userTarget}
        reminderConfig={reminderConfig}
        onOpenCommitmentModal={() => setIsCommitmentModalOpen(true)}
        onOpenReminderModal={() => setIsReminderModalOpen(true)}
        onResetProgress={handleResetProgress}
      />

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <Sidebar
          lessons={lessons}
          selectedLessonId={selectedLessonId}
          onSelectLesson={(id) => {
            setSelectedLessonId(id);
            setActiveTab('theory');
          }}
          completedLessons={userProgress.completedLessons}
          userTarget={userTarget}
          onOpenCommitmentModal={() => setIsCommitmentModalOpen(true)}
          onOpenOverviewModal={() => setIsOverviewModalOpen(true)}
          onOpenFlashcards={() => setActiveMainMode('flashcards')}
          activeMainMode={activeMainMode}
          setActiveMainMode={setActiveMainMode}
        />

        {/* Central Content Area */}
        <section className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          {activeMainMode === 'course' && (
            <>
              {/* Secondary Navigation Bar (Lý thuyết / Luyện tập / Kiểm tra định kỳ) */}
              <div className="h-12 border-b border-slate-200 flex items-center justify-between px-6 bg-slate-50/50 shrink-0">
                <div className="flex items-center gap-6 h-full">
                  <button
                    onClick={() => setActiveTab('theory')}
                    className={`text-xs sm:text-sm font-bold h-full border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTab === 'theory'
                        ? 'text-indigo-600 border-indigo-600'
                        : 'text-slate-500 border-transparent hover:text-slate-800'
                    }`}
                  >
                    <span>1. Lý thuyết Submarine</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('practice')}
                    className={`text-xs sm:text-sm font-bold h-full border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTab === 'practice'
                        ? 'text-indigo-600 border-indigo-600'
                        : 'text-slate-500 border-transparent hover:text-slate-800'
                    }`}
                  >
                    <span>2. Luyện tập ({currentLesson.questions.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('mocktest')}
                    className={`text-xs sm:text-sm font-bold h-full border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTab === 'mocktest'
                        ? 'text-indigo-600 border-indigo-600'
                        : 'text-slate-500 border-transparent hover:text-slate-800'
                    }`}
                  >
                    <span>3. Luyện đề thi thử</span>
                  </button>
                </div>

                <div className="text-[11px] font-bold text-slate-400 hidden lg:block">
                  {currentLesson.title}
                </div>
              </div>

              {/* View Content based on activeTab */}
              <div className="flex-1 p-6 sm:p-8 overflow-y-auto">
                {activeTab === 'theory' && (
                  <TheoryView
                    lesson={currentLesson}
                    onGoToPractice={() => setActiveTab('practice')}
                    isCompleted={userProgress.completedLessons.includes(currentLesson.id)}
                    onMarkCompleted={() => handleMarkLessonCompleted(currentLesson.id)}
                  />
                )}

                {activeTab === 'practice' && (
                  <PracticeView
                    lesson={currentLesson}
                    userAnswers={userProgress.answersHistory}
                    onAnswerQuestion={handleAnswerQuestion}
                    bookmarkedIds={userProgress.bookmarkedQuestionIds}
                    onToggleBookmark={handleToggleBookmark}
                  />
                )}

                {activeTab === 'mocktest' && (
                  <MockTestView
                    lessons={lessons}
                    onFinishTest={(score, total) => {
                      setUserProgress((prev) => ({
                        ...prev,
                        questionsAnswered: prev.questionsAnswered + total,
                        correctAnswers: prev.correctAnswers + score,
                      }));
                    }}
                  />
                )}
              </div>
            </>
          )}

          {activeMainMode === 'flashcards' && (
            <div className="flex-1 p-6 sm:p-8 overflow-y-auto">
              <FlashcardsView />
            </div>
          )}

          {activeMainMode === 'mocktest' && (
            <div className="flex-1 p-6 sm:p-8 overflow-y-auto">
              <MockTestView
                lessons={lessons}
                onFinishTest={(score, total) => {
                  setUserProgress((prev) => ({
                    ...prev,
                    questionsAnswered: prev.questionsAnswered + total,
                    correctAnswers: prev.correctAnswers + score,
                  }));
                }}
              />
            </div>
          )}
        </section>

        {/* Right Sidebar */}
        <RightBar
          reminderConfig={reminderConfig}
          userProgress={userProgress}
          onToggleReminder={() =>
            setReminderConfig((prev) => ({ ...prev, enabled: !prev.enabled }))
          }
          onOpenReminderModal={() => setIsReminderModalOpen(true)}
          onStartQuickPractice={() => {
            setActiveMainMode('mocktest');
          }}
        />
      </div>

      {/* Modals */}
      <CommitmentModal
        isOpen={isCommitmentModalOpen}
        onClose={() => setIsCommitmentModalOpen(false)}
        userTarget={userTarget}
        onSaveTarget={(updated) => setUserTarget(updated)}
      />

      <DailyReminderModal
        isOpen={isReminderModalOpen}
        onClose={() => setIsReminderModalOpen(false)}
        config={reminderConfig}
        onSaveConfig={(updated) => setReminderConfig(updated)}
      />

      <OverviewModal
        isOpen={isOverviewModalOpen}
        onClose={() => setIsOverviewModalOpen(false)}
      />
    </div>
  );
}
