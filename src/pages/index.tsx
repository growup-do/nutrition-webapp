// 画面キー → 画面。中身がまだない画面は「準備中です。」を出す。

import type { ReactNode } from 'react';
import { Placeholder } from '../components/Placeholder';
import { HomePage } from './home/HomePage';
import { DailyPage } from './daily/DailyPage';
import { CalDailyPage } from './calendar/CalDailyPage';
import { CalendarPage } from './calendar/CalendarPage';

export function renderPage(page: string, nav: (label: string) => void): ReactNode {
  switch (page) {
    case 'ホーム': return <HomePage onNavigate={nav} />;
    case '日報': return <DailyPage onNavigate={nav} />;
    case 'カレンダー日報': return <CalDailyPage onNavigate={nav} />;
    case 'カレンダー': return <CalendarPage onNavigate={nav} />;
    default: return <Placeholder page={page} />;
  }
}
