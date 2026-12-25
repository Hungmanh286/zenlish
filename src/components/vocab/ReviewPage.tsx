/**
 * Ôn từ vựng bằng thẻ (flashcard).
 *
 * Thẻ cần ôn gồm:
 *   - từ đã đến hạn (api.dueReviews),
 *   - nếu đang ôn một danh sách: thêm tối đa NEW_PER_SESSION từ chưa học lần nào
 *     (server không đưa từ mới vào /due, vì chưa có lịch ôn).
 * Mỗi lần bấm Nhớ/Quên gửi ngay lên server (api.submitReviews) -> server đổi hộp Leitner.
 * Phím tắt: Space lật thẻ, 1 = Quên, 2 = Nhớ.
 * Gửi từng thẻ (không đợi cuối buổi) để đóng tab giữa chừng cũng không mất kết quả.
 */
import React, { useState } from 'react';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useShortcuts } from '../../lib/keyboard';
import { percent } from '../../lib/labels';
import type { Route } from '../../lib/route';
import { reportError, useApi } from '../../lib/useApi';
import { Button, EmptyState, ErrorBox, Loading, Meter } from '../ui';

const NEW_PER_SESSION = 20;

interface Card {
  entry_id: number;
  term: string;
  pos: string | null;
  ipa: string | null;
  meaning_vi: string | null;
  /** null = từ mới. */
  box: number | null;
}

interface Session {
  cards: Card[];
  /** Tên danh sách đang ôn; null = mọi danh sách. */
  listName: string | null;
}

async function loadSession(listId: string | undefined): Promise<Session> {
  const due = await api.dueReviews({ list_id: listId, limit: 200 });
  const cards: Card[] = due.reviews.map((r) => ({ ...r }));
  let listName: string | null = null;
  if (listId) {
    const detail = await api.vocabList(listId);
    listName = detail.list.name;
    const fresh = detail.entries.filter((e) => e.box === null).slice(0, NEW_PER_SESSION);
    cards.push(...fresh.map((e) => ({ entry_id: e.id, term: e.term, pos: e.pos, ipa: e.ipa, meaning_vi: e.meaning_vi, box: null })));
  }
  return { cards, listName };
}

/** Đọc từ tiếng Anh bằng giọng có sẵn của trình duyệt (không cần file audio). */
function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function ReviewPage({ listId, navigate }: { listId?: string; navigate: (route: Route) => void }) {
  const { data, error, loading, reload } = useApi(() => loadSession(listId), [listId]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [tally, setTally] = useState({ remembered: 0, forgot: 0 });

  const back = () => navigate(listId ? { page: 'vocabList', id: listId } : { page: 'vocab' });
  const cards = data?.cards ?? [];
  const card: Card | undefined = cards[index];

  const answer = async (remembered: boolean) => {
    if (!card || saving) return;
    setSaving(true);
    setSaveError('');
    try {
      await api.submitReviews([{ entry_id: card.entry_id, remembered }]);
      setTally((t) => (remembered ? { ...t, remembered: t.remembered + 1 } : { ...t, forgot: t.forgot + 1 }));
      setIndex((i) => i + 1);
      setFlipped(false);
    } catch (err) {
      setSaveError(reportError(err));
    } finally {
      setSaving(false);
    }
  };

  /** Học lượt nữa: tải lại thẻ (server chỉ gửi tối đa 200 từ đến hạn, 20 từ mới mỗi lượt). */
  const another = () => {
    setIndex(0);
    setTally({ remembered: 0, forgot: 0 });
    reload();
  };

  useShortcuts((e) => {
    // Đang đứng ở một nút khác (vd nút loa) thì Space là bấm nút đó, không lật thẻ.
    const onOtherButton = e.target instanceof Element && e.target.closest('button') !== null;
    if (e.key === ' ' && !onOtherButton) {
      e.preventDefault(); // Space mặc định là cuộn trang
      setFlipped((f) => !f);
    } else if (flipped && (e.key === '1' || e.key === '2')) {
      void answer(e.key === '2');
    }
  });

  if (loading) return <Loading />;
  if (error || !data) return <div className="p-6"><ErrorBox message={error ?? 'Không tải được thẻ.'} onRetry={reload} /></div>;

  if (!card) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 space-y-6">
        {cards.length === 0 ? (
          <EmptyState text="Không có từ nào cần ôn lúc này." />
        ) : (
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Xong {cards.length} thẻ</h1>
            <p className="mt-3 text-ink-2">
              Nhớ {tally.remembered} từ, quên {tally.forgot} từ.
              {tally.forgot > 0 && ' Những từ quên sẽ quay lại vào ngày mai.'}
            </p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={back}>{listId ? 'Về danh sách' : 'Về trang từ vựng'}</Button>
          {cards.length > 0 && <Button variant="secondary" onClick={another}>Học lượt nữa</Button>}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={back}
          aria-label="Quay lại"
          className="w-11 h-11 shrink-0 grid place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold truncate">{data.listName ?? 'Ôn từ đến hạn'}</h1>
        <div className="flex-1"><Meter value={percent(index, cards.length)} label="Số thẻ đã ôn" /></div>
        <span className="text-sm tabular-nums text-ink-2">{index + 1}/{cards.length}</span>
      </div>

      {/* key: thẻ mới là phần tử mới, nên mặt sau không lộ ra trong lúc thẻ cũ xoay về. */}
      <div key={card.entry_id} className="flip select-none cursor-pointer" onClick={() => setFlipped((f) => !f)}>
        <div className={`flip-inner min-h-80 ${flipped ? 'is-flipped' : ''}`}>
          <div aria-hidden={flipped} className="rounded-2xl bg-surface border border-line p-6 flex flex-col items-center justify-center gap-3 text-center">
            <span className="text-sm text-ink-3">{card.box === null ? 'Từ mới' : `Mức nhớ ${card.box}/5`}</span>
            <span className="text-4xl font-bold tracking-tight break-words max-w-full">{card.term}</span>
            <span className="text-ink-2">{card.pos && `(${card.pos}) `}{card.ipa}</span>
            <button
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation(); // không lật thẻ khi bấm loa
                speak(card.term);
              }}
              tabIndex={flipped ? -1 : 0}
              aria-label={`Nghe phát âm ${card.term}`}
              className="w-11 h-11 grid place-items-center rounded-full bg-brand-soft text-brand hover:bg-brand hover:text-white"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          </div>
          <div aria-hidden={!flipped} className="flip-back rounded-2xl bg-brand-deep text-white p-6 flex flex-col items-center justify-center gap-3 text-center">
            <span className="text-white/75">{card.term}</span>
            <span className="text-2xl font-semibold leading-snug text-balance">{card.meaning_vi ?? 'Từ này chưa có nghĩa'}</span>
          </div>
        </div>
      </div>

      {saveError && <ErrorBox message={saveError} />}

      {flipped ? (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => void answer(false)} disabled={saving} className="min-h-14">Quên</Button>
          <Button onClick={() => void answer(true)} disabled={saving} className="min-h-14">Nhớ</Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setFlipped(true)} className="w-full min-h-14">Xem nghĩa</Button>
      )}
      <p className="hidden md:block text-center text-sm text-ink-3">Phím tắt: Space lật thẻ, 1 là Quên, 2 là Nhớ</p>
    </div>
  );
}
