/**
 * Hook tải dữ liệu từ API + cách xử lý lỗi dùng chung.
 *
 * Phiên hết hạn (server trả 401) có thể xảy ra ở bất kỳ màn nào. Thay vì
 * truyền callback xuống mọi component, ta phát một sự kiện của `window`;
 * App lắng nghe sự kiện đó và đưa người dùng về màn đăng nhập.
 */
import { type DependencyList, useEffect, useRef, useState } from 'react';
import { ApiError } from './api';

const SESSION_EXPIRED = 'zenlish:session-expired';

/** App gọi hàm này để được báo khi phiên hết hạn. Trả về hàm huỷ đăng ký. */
export function onSessionExpired(callback: () => void): () => void {
  window.addEventListener(SESSION_EXPIRED, callback);
  return () => window.removeEventListener(SESSION_EXPIRED, callback);
}

/** Câu báo lỗi để hiện cho người dùng (không làm gì thêm). */
export function errorMessage(err: unknown): string {
  // ApiError mang câu báo lỗi tiếng Việt của server.
  if (err instanceof ApiError) return err.message;
  // fetch() ném TypeError khi không gọi được server (mất mạng, server tắt).
  return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
}

/**
 * Dùng khi một thao tác (tải trang, nộp bài...) bị lỗi: nếu là 401 thì báo
 * "phiên hết hạn" cho App, rồi trả về câu báo lỗi.
 */
export function reportError(err: unknown): string {
  if (err instanceof ApiError && err.status === 401) {
    window.dispatchEvent(new Event(SESSION_EXPIRED));
  }
  return errorMessage(err);
}

export interface ApiState<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  /** Gọi lại API (vd sau khi ôn từ xong, để cập nhật hộp Leitner). */
  reload: () => void;
}

/**
 * Gọi `load()` khi component hiện ra và mỗi khi `deps` đổi.
 * Ví dụ: `const { data, error, loading } = useApi(() => api.set(id), [id]);`
 */
export function useApi<T>(load: () => Promise<T>, deps: DependencyList): ApiState<T> {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  // Tăng số này để buộc effect chạy lại (reload).
  const [version, setVersion] = useState(0);
  const lastVersion = useRef(0);

  useEffect(() => {
    // Nếu deps đổi (vd chuyển sang bộ đề khác) trước khi request cũ xong,
    // kết quả cũ phải bị bỏ đi, không được ghi đè lên dữ liệu mới.
    let cancelled = false;
    // reload(): giữ dữ liệu cũ trên màn hình tới khi có dữ liệu mới (khỏi nhấp nháy).
    // deps đổi: dữ liệu cũ là của trang khác, phải bỏ.
    const isReload = lastVersion.current !== version;
    lastVersion.current = version;
    setState((prev) => (isReload ? { data: prev.data, loading: true } : { loading: true }));
    load().then(
      (data) => !cancelled && setState({ data, loading: false }),
      (err) => !cancelled && setState({ error: reportError(err), loading: false }),
    );
    return () => {
      cancelled = true;
    };
    // `load` là hàm mới mỗi lần render, nên không đưa vào deps (sẽ gọi API liên tục).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  return {
    data: state.data,
    error: state.error,
    loading: state.loading,
    reload: () => setVersion((v) => v + 1),
  };
}
