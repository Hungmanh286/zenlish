/**
 * Điều hướng đơn giản bằng `location.hash` (không dùng thư viện router).
 *
 * Mỗi "trang" là một giá trị kiểu `Route`. Trang hiện tại được ghi vào phần
 * `#...` của URL, nên:
 *   - nút Back/Forward của trình duyệt hoạt động,
 *   - tải lại trang (F5) vẫn ở đúng chỗ,
 *   - có thể gửi link một bộ đề cho bạn khác (vd `#/set/L3-EX`).
 */
import { useEffect, useState } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'lesson'; id: string }
  | { page: 'set'; id: string }
  | { page: 'vocab' }
  | { page: 'vocabList'; id: string }
  /** Ôn từ vựng; không có listId = ôn mọi danh sách. */
  | { page: 'review'; listId?: string }
  | { page: 'progress' };

/** '#/lesson/LC-L1' -> {page: 'lesson', id: 'LC-L1'}. Hash lạ thì về trang chủ. */
export function parseHash(hash: string): Route {
  const [page, rawId] = hash.replace(/^#\/?/, '').split('/');
  let id = '';
  try {
    id = rawId ? decodeURIComponent(rawId) : '';
  } catch {
    return { page: 'home' }; // '%' lẻ trong URL (gõ tay/link hỏng): về trang chủ thay vì trắng màn hình
  }
  switch (page) {
    case 'lesson':
      if (id) return { page: 'lesson', id };
      break;
    case 'set':
      if (id) return { page: 'set', id };
      break;
    case 'vocab':
      return id ? { page: 'vocabList', id } : { page: 'vocab' };
    case 'review':
      return id ? { page: 'review', listId: id } : { page: 'review' };
    case 'progress':
      return { page: 'progress' };
  }
  return { page: 'home' };
}

/** Ngược lại với parseHash. */
export function routeToHash(route: Route): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'lesson':
      return `#/lesson/${encodeURIComponent(route.id)}`;
    case 'set':
      return `#/set/${encodeURIComponent(route.id)}`;
    case 'vocab':
      return '#/vocab';
    case 'vocabList':
      return `#/vocab/${encodeURIComponent(route.id)}`;
    case 'review':
      return route.listId ? `#/review/${encodeURIComponent(route.listId)}` : '#/review';
    case 'progress':
      return '#/progress';
  }
}

/**
 * Hook trả về [trang hiện tại, hàm chuyển trang].
 * Chuyển trang = đổi hash; sự kiện 'hashchange' sẽ cập nhật state
 * (cả khi người dùng bấm Back), nên chỉ có một nguồn sự thật là URL.
 */
export function useHashRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = (next: Route) => {
    window.location.hash = routeToHash(next);
  };
  return [route, navigate];
}
