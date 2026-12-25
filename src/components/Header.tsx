/** Thanh trên cùng: nút mở menu, logo, tên học viên, nút đăng xuất. */
import React from 'react';
import { LogOut, Menu } from 'lucide-react';
import type { User } from '../lib/api';

interface Props {
  user: User;
  onLogout: () => void;
  onToggleMenu: () => void;
  onHome: () => void;
  /** Đang làm bài: sidebar ẩn cả trên màn hình rộng nên nút menu luôn hiện. */
  alwaysShowMenu: boolean;
}

/** Logo chữ, dùng ở đây và màn đăng nhập. */
export function Logo() {
  return (
    <span className="text-xl font-bold tracking-tight text-brand-deep">
      zenlish<span className="text-rc">.</span>
    </span>
  );
}

export function Header({ user, onLogout, onToggleMenu, onHome, alwaysShowMenu }: Props) {
  return (
    <header className="h-14 bg-surface border-b border-line flex items-center justify-between px-2 sm:px-4 shrink-0 z-20">
      <div className="flex items-center gap-1">
        <button
          onClick={onToggleMenu}
          className={`w-11 h-11 grid place-items-center rounded-lg text-ink-2 hover:bg-brand-soft ${alwaysShowMenu ? '' : 'md:hidden'}`}
          aria-label="Mở menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button onClick={onHome} aria-label="Về trang chủ" className="h-11 px-2 flex items-center">
          <Logo />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden sm:block text-sm font-medium text-ink-2">{user.name || user.username}</span>
        <button
          onClick={onLogout}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="w-11 h-11 grid place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
