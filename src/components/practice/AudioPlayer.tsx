/**
 * Trình phát audio: nút phát, lùi 5 giây, thanh tua, tốc độ.
 * Bên dưới vẫn là thẻ <audio> của trình duyệt, chỉ thay phần nút bấm.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

const SPEEDS = [0.75, 1, 1.25];

/** 75 -> '1:15'. Chưa biết độ dài thì '–:––'. */
function clock(sec: number): string {
  if (!Number.isFinite(sec)) return '–:––';
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

export function AudioPlayer({ src, label }: { src: string; label?: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(NaN);
  const [rate, setRate] = useState(1);
  const [failed, setFailed] = useState(false);

  // Áp tốc độ vào thẻ audio. Đặt cả defaultPlaybackRate vì khi đổi file,
  // trình duyệt reset playbackRate về giá trị mặc định.
  useEffect(() => {
    if (!ref.current) return;
    ref.current.defaultPlaybackRate = rate;
    ref.current.playbackRate = rate;
  }, [rate, src]);

  const toggle = () => {
    const audio = ref.current;
    if (!audio) return;
    if (audio.paused) {
      setFailed(false);
      // play() trả Promise; bị từ chối khi file lỗi, hoặc khi pause() ngay sau đó (AbortError, bỏ qua).
      audio.play().catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) setFailed(true);
      });
    } else {
      audio.pause();
    }
  };

  const seek = (to: number) => {
    if (!ref.current) return;
    ref.current.currentTime = Math.max(0, to);
    setTime(Math.max(0, to));
  };

  return (
    <div className="rounded-xl bg-lc-soft px-3 py-3 sm:px-4">
      {label && <div className="mb-2 text-sm font-medium text-lc">{label}</div>}
      {/* preload="metadata": chỉ tải độ dài, chưa tải cả file. */}
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={(e: React.SyntheticEvent<HTMLAudioElement>) => {
          setPlaying(true);
          // Chỉ một audio phát một lúc: dừng mọi trình phát khác trên trang.
          document.querySelectorAll('audio').forEach((other) => other !== e.currentTarget && other.pause());
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e: React.SyntheticEvent<HTMLAudioElement>) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e: React.SyntheticEvent<HTMLAudioElement>) => setDuration(e.currentTarget.duration)}
        onError={() => setFailed(true)}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          onClick={toggle}
          aria-label={playing ? 'Tạm dừng' : 'Phát'}
          className="w-11 h-11 shrink-0 grid place-items-center rounded-full bg-lc text-white hover:brightness-90"
        >
          {playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current translate-x-px" />}
        </button>
        <button
          onClick={() => seek(time - 5)}
          title="Nghe lại 5 giây"
          aria-label="Lùi 5 giây"
          className="h-11 px-2 shrink-0 flex items-center gap-1 rounded-lg text-sm font-semibold text-lc hover:bg-white/60"
        >
          <RotateCcw className="w-4 h-4" /> 5s
        </button>
        <input
          type="range"
          min={0}
          max={Number.isFinite(duration) ? duration : 0}
          step={0.1}
          value={time}
          disabled={!Number.isFinite(duration)}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => seek(Number(e.target.value))}
          aria-label="Vị trí audio"
          className="flex-1 min-w-24"
          style={{ accentColor: 'var(--color-lc)' }}
        />
        <span className="text-sm tabular-nums text-ink-2">{clock(time)} / {clock(duration)}</span>
        <div className="flex" role="group" aria-label="Tốc độ">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setRate(s)}
              aria-pressed={rate === s}
              className={`h-9 px-2 rounded-md text-sm font-semibold ${rate === s ? 'bg-white text-lc' : 'text-ink-3 hover:text-lc'}`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
      {failed && <p role="alert" className="mt-2 text-sm text-bad">Không phát được file nghe này. Thử tải lại trang.</p>}
    </div>
  );
}
