/**
 * Bộ hiển thị Markdown tối giản (không thêm thư viện), đủ cho lời giải và
 * lý thuyết trong DB:
 *   - `# `, `## `, `### `  -> tiêu đề
 *   - `- ` hoặc `* `       -> gạch đầu dòng (các dòng liền nhau gộp thành 1 danh sách;
 *                             lùi vào 2 dấu cách = thêm một cấp)
 *   - `**chữ đậm**`        -> in đậm
 *   - mọi dòng khác        -> giữ nguyên, MỖI DÒNG MỘT ĐOẠN (lời giải viết theo
 *                             từng dòng "Bước 1: ...", nên không được nối dòng như Markdown chuẩn)
 *   - dòng trống           -> khoảng cách
 *
 * React tự escape chữ, nên không có nguy cơ chèn HTML lạ (không dùng dangerouslySetInnerHTML).
 */
import React from 'react';

/** Đổi `**abc**` thành <strong>abc</strong>; phần còn lại giữ nguyên. */
function renderInline(text: string): React.ReactNode[] {
  // split với nhóm bắt (...) giữ lại phần khớp: các phần tử ở vị trí lẻ là chữ đậm.
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold text-ink">{part}</strong> : part,
  );
}

const BULLET = /^(\s*)[-*•]\s+(.*)$/;
/** Mục tự đánh số sẵn: '1. ...', nên không cần thêm dấu chấm đầu dòng. */
const NUMBERED = /^(\d+)\.\s+(.*)$/;
const HEADING = /^(#{1,3})\s+(.*)$/;

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Gom các dòng gạch đầu dòng liền nhau thành một <ul>.
    if (BULLET.test(line)) {
      const items: { level: number; marker: string; text: string }[] = [];
      for (let m = BULLET.exec(lines[i]); m; m = BULLET.exec(lines[++i] ?? '')) {
        const numbered = NUMBERED.exec(m[2]);
        items.push({
          level: Math.min(Math.floor(m[1].length / 2), 3),
          marker: numbered ? `${numbered[1]}.` : '•',
          text: numbered ? numbered[2] : m[2],
        });
      }
      i--; // vòng for sẽ i++ lại
      blocks.push(
        <ul key={i} className="space-y-1.5">
          {items.map((item, j) => (
            <li key={j} className="flex gap-2" style={{ marginLeft: `${item.level * 1.25}rem` }}>
              <span aria-hidden={item.marker === '•'} className="shrink-0 min-w-3 text-brand font-semibold">{item.marker}</span>
              <span className="min-w-0">{renderInline(item.text)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const size = heading[1].length === 1 ? 'text-lg' : heading[1].length === 2 ? 'text-base' : 'text-sm';
      blocks.push(
        <p key={i} className={`${size} font-bold text-ink mt-3`}>
          {renderInline(heading[2])}
        </p>,
      );
      continue;
    }

    if (line.trim() === '') {
      blocks.push(<div key={i} className="h-2" />);
      continue;
    }

    blocks.push(<p key={i}>{renderInline(line)}</p>);
  }

  return <div className={`space-y-1.5 leading-relaxed ${className}`}>{blocks}</div>;
}
