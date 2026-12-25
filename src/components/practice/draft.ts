/**
 * Bản nháp bài đang làm, lưu trong sessionStorage (mất khi đóng tab).
 *
 * Để làm gì: nếu phiên đăng nhập hết hạn lúc đang làm (API trả 401 -> app quay về
 * màn đăng nhập), hoặc lỡ bấm sang trang khác, thì mở lại bộ đề vẫn còn câu trả lời.
 * Xoá khi: nộp bài xong, bấm "Làm lại", đăng xuất (máy dùng chung).
 */
import type { Choice } from '../../lib/api';

/**
 * Chế độ làm bài:
 *   exam     = Thi thử: nộp bài xong mới thấy đáp án.
 *   practice = Luyện tập: chọn câu nào thấy đáp án câu đó ngay, và không đổi được nữa.
 */
export type Mode = 'exam' | 'practice';

const MODE_KEY = 'zenlish:mode';

/** Chế độ dùng lần trước (nhớ cả khi đóng trình duyệt). */
export function loadMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'practice' ? 'practice' : 'exam';
  } catch {
    return 'exam';
  }
}

export function saveMode(mode: Mode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // không lưu được thì chỉ mất phần ghi nhớ
  }
}

export interface Draft {
  /** Bản nháp lưu từ trước khi có chế độ Luyện tập thì không có trường này (= exam). */
  mode?: Mode;
  answers: Record<string, Choice>;
  times: Record<string, number>;
  startedAt: string;
}

const PREFIX = 'zenlish:draft:';

export function loadDraft(setId: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(PREFIX + setId);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null; // dữ liệu hỏng / trình duyệt chặn storage: coi như không có nháp
  }
}

export function saveDraft(setId: string, draft: Draft): void {
  try {
    sessionStorage.setItem(PREFIX + setId, JSON.stringify(draft));
  } catch {
    // hết dung lượng / chế độ riêng tư: bỏ qua, chỉ mất tính năng nháp
  }
}

export function clearDraft(setId: string): void {
  sessionStorage.removeItem(PREFIX + setId);
}

/** Xoá mọi bản nháp (khi đăng xuất). */
export function clearAllDrafts(): void {
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
  }
}

/** Các bài đang làm dở, bài mới bắt đầu nhất đứng đầu (trang chủ dùng để gợi ý "Làm tiếp"). */
export function listDrafts(): { setId: string; answered: number }[] {
  return Object.keys(sessionStorage)
    .filter((key) => key.startsWith(PREFIX))
    .flatMap((key) => {
      const setId = key.slice(PREFIX.length);
      const draft = loadDraft(setId);
      return draft ? [{ setId, answered: Object.keys(draft.answers).length, startedAt: draft.startedAt }] : [];
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

const OWNER_KEY = 'zenlish:draft-owner';

/**
 * Gọi khi biết ai đang đăng nhập. Người khác với lần trước thì xoá bản nháp cũ:
 * phiên của A hết hạn (không qua nút đăng xuất) rồi B đăng nhập cùng tab
 * thì B không được thấy bài của A. Vẫn là A thì giữ nguyên để làm tiếp.
 */
export function claimDrafts(userId: number): void {
  try {
    if (sessionStorage.getItem(OWNER_KEY) !== String(userId)) clearAllDrafts();
    sessionStorage.setItem(OWNER_KEY, String(userId));
  } catch {
    // trình duyệt chặn storage: cũng không có nháp nào để lộ
  }
}
