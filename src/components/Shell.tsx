/**
 * Giao diện chính sau khi đăng nhập: Header + Sidebar + trang đang chọn.
 * Trang đang chọn lấy từ URL (`#/...`, xem lib/route.ts).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { api, type User } from '../lib/api';
import { useHashRoute } from '../lib/route';
import { doneMap } from '../lib/study';
import { useApi } from '../lib/useApi';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { HomePage } from './HomePage';
import { LessonPage } from './lesson/LessonPage';
import { SetPlayer } from './practice/SetPlayer';
import { VocabPage } from './vocab/VocabPage';
import { VocabListPage } from './vocab/VocabListPage';
import { ReviewPage } from './vocab/ReviewPage';
import { ProgressPage } from './progress/ProgressPage';

interface Props {
  user: User;
  onLogout: () => void;
}

const SIDEBAR_KEY = 'zenlish:sidebar';

function readSidebarOpen(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) !== 'closed'; // chưa chọn gì thì mở
  } catch {
    return true; // trình duyệt chặn storage
  }
}

function saveSidebarOpen(open: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, open ? 'open' : 'closed');
  } catch {
    // không lưu được thì chỉ mất phần ghi nhớ
  }
}

export function Shell({ user, onLogout }: Props) {
  const [route, navigate] = useHashRoute();
  // Danh sách lesson + bộ đề: tải một lần, dùng cho Sidebar và trang chủ.
  const lessons = useApi(() => api.lessons(), []);
  // Bộ đề đã làm: để đánh dấu tích ở Sidebar và gợi ý bài tiếp theo ở trang chủ.
  // Nộp bài xong thì tải lại (progress.reload).
  const progress = useApi(() => api.progress(), []);
  const done = useMemo(() => doneMap(progress.data), [progress.data]);
  // Màn hình rộng: sidebar đứng cạnh nội dung, chỉ đóng/mở khi người dùng bấm nút menu.
  // Nhớ lựa chọn trong localStorage để lần sau mở web vẫn như cũ.
  const [sidebarOpen, setSidebarOpen] = useState(readSidebarOpen);
  // Màn hình nhỏ: sidebar là menu trượt che lên nội dung, nên chuyển trang thì tự đóng.
  const [menuOpen, setMenuOpen] = useState(false);

  // Chuyển trang thì đóng menu (điện thoại) và cuộn nội dung lên đầu.
  useEffect(() => {
    setMenuOpen(false);
    document.getElementById('main-scroll')?.scrollTo(0, 0);
  }, [route]);

  const toggleMenu = () => {
    // 768px = mốc `md` của Tailwind, khớp với các class md: bên dưới.
    if (window.matchMedia('(min-width: 768px)').matches) {
      saveSidebarOpen(!sidebarOpen);
      setSidebarOpen(!sidebarOpen);
    } else {
      setMenuOpen((o) => !o);
    }
  };

  let content: React.ReactNode;
  switch (route.page) {
    case 'home':
      content = (
        <HomePage
          user={user}
          lessons={lessons}
          done={done}
          progress={progress}
          navigate={navigate}
        />
      );
      break;
    case 'lesson':
      content = <LessonPage key={route.id} id={route.id} done={done} navigate={navigate} />;
      break;
    case 'set':
      // key: sang bộ đề khác thì tạo SetPlayer mới -> mọi câu trả lời cũ bị xoá sạch.
      content = <SetPlayer key={route.id} id={route.id} onSubmitted={progress.reload} navigate={navigate} />;
      break;
    case 'vocab':
      content = <VocabPage navigate={navigate} />;
      break;
    case 'vocabList':
      content = <VocabListPage key={route.id} id={route.id} navigate={navigate} />;
      break;
    case 'review':
      content = <ReviewPage key={route.listId ?? ''} listId={route.listId} navigate={navigate} />;
      break;
    case 'progress':
      content = <ProgressPage navigate={navigate} />;
      break;
  }

  return (
    <div className="flex flex-col h-dvh w-full bg-paper text-ink font-sans overflow-hidden">
      <Header
        user={user}
        onLogout={onLogout}
        onToggleMenu={toggleMenu}
        onHome={() => navigate({ page: 'home' })}
      />

      <div className="flex-1 flex overflow-hidden relative">
        {/* Nền tối phía sau menu khi mở trên điện thoại; bấm vào để đóng. */}
        {menuOpen && (
          <div className="fixed inset-0 top-14 bg-ink/40 z-30 md:hidden" onClick={() => setMenuOpen(false)} />
        )}
        <aside
          className={`w-72 border-r border-line bg-surface overflow-y-auto shrink-0 z-40
            fixed top-14 bottom-0 left-0 transition-transform ${sidebarOpen ? 'md:static md:translate-x-0 md:visible' : 'md:hidden'}
            ${menuOpen ? 'translate-x-0' : '-translate-x-full invisible'}`}
        >
          <Sidebar
            lessons={lessons.data}
            loading={lessons.loading}
            error={lessons.error}
            onRetry={lessons.reload}
            done={done}
            route={route}
            navigate={navigate}
          />
        </aside>

        <main id="main-scroll" className="flex-1 min-w-0 overflow-y-auto">
          {content}
        </main>
      </div>
    </div>
  );
}
