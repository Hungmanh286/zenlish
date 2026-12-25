/** Phím tắt dùng chung cho màn làm bài và ôn từ vựng. */
import { useEffect, useRef } from 'react';

/**
 * Gọi `onKey(event)` mỗi khi bấm phím, TRỪ khi phím đó đang có việc khác:
 * gõ vào ô nhập, tua audio/video, tổ hợp Ctrl/Alt/Cmd, hoặc đang mở hộp thoại.
 */
export function useShortcuts(onKey: (e: KeyboardEvent) => void) {
  // Giữ bản mới nhất của onKey trong ref: chỉ đăng ký sự kiện một lần
  // mà vẫn luôn thấy state mới nhất.
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('input:not([type="range"]), textarea, select, audio, video')) return;
      // Thanh tua audio chỉ cần phím mũi tên; A–D vẫn dùng được sau khi tua.
      if (target?.closest('input[type="range"]') && e.key.startsWith('Arrow')) return;
      if (document.querySelector('dialog[open]')) return;
      latest.current(e);
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
