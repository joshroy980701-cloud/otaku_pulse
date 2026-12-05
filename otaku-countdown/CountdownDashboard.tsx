'use client';

import { useEffect, useMemo, useState } from 'react';

export interface EventItem {
  id: string;
  title: string;
  category: 'anime' | 'cosplay' | 'jpop';
  stageLabel: string;
  targetIso: string;
  localTimezone: string;
  venue: string;
  city: string;
  country: 'JP' | 'TW';
  mapQuery: string;
  note?: string;
}

type CategoryFilter = 'all' | 'anime' | 'cosplay' | 'jpop';
type TzMode = 'event' | 'Asia/Taipei' | 'Asia/Tokyo';

const CATEGORY_META: Record<
  EventItem['category'],
  { label: string; badgeClass: string }
> = {
  anime: {
    label: '日本動漫',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  cosplay: {
    label: 'Cosplay 場次',
    badgeClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
  },
  jpop: {
    label: 'J-POP 演唱會',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
};

function formatDateInTz(iso: string, timeZone: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(date);
}

function downloadIcs(event: EventItem) {
  const start = new Date(event.targetIso);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const toIcsUtc = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//OtakuCountdown//EventTracker//ZH',
    'BEGIN:VEVENT',
    `UID:${event.id}@otaku-countdown`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:[${event.stageLabel}] ${event.title}`,
    `LOCATION:${event.venue} (${event.city})`,
    `DESCRIPTION:${event.note ?? ''}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${event.id}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function CountdownDashboard({ events }: { events: EventItem[] }) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [tzMode, setTzMode] = useState<TzMode>('event');
  const [clockOffset, setClockOffset] = useState<number>(0);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function syncServerClock() {
      try {
        const reqStart = Date.now();
        const res = await fetch('/api/time', { cache: 'no-store' });
        const data = await res.json();
        const rtt = Date.now() - reqStart;
        if (active && typeof data.serverTime === 'number') {
          setClockOffset(data.serverTime + Math.round(rtt / 2) - Date.now());
        }
      } catch {
        // 若離線或 API 暫時無法連線則自動退回本機時間
      }
    }

    syncServerClock();
    setNow(Date.now());

    const timer = setInterval(() => {
      setNow(Date.now() + clockOffset);
    }, 1000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [clockOffset]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) =>
      category === 'all' ? true : ev.category === category
    );
  }, [events, category]);

  return (
    <div className="space-y-6">
      {/* 控制列：分類與時區切換 */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', '全部活動'],
              ['anime', '日本動漫'],
              ['cosplay', 'Cosplay 場次'],
              ['jpop', 'J-POP 演唱會'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                category === key
                  ? 'bg-indigo-600 text-white shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-400">顯示時區：</span>
          <select
            value={tzMode}
            onChange={(e) => setTzMode(e.target.value as TzMode)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="event">活動當地時間</option>
            <option value="Asia/Taipei">台灣時間 (UTC+8)</option>
            <option value="Asia/Tokyo">日本時間 (UTC+9)</option>
          </select>
        </div>
      </div>

      {/* 活動倒數卡片網格 */}
      <div className="grid gap-5 md:grid-cols-2">
        {filteredEvents.map((event) => {
          const targetMs = new Date(event.targetIso).getTime();
          const diff = now !== null ? targetMs - now : null;
          const isEnded = diff !== null && diff <= 0;

          const days = diff && diff > 0 ? Math.floor(diff / 86400000) : 0;
          const hours =
            diff && diff > 0 ? Math.floor((diff % 86400000) / 3600000) : 0;
          const minutes =
            diff && diff > 0 ? Math.floor((diff % 3600000) / 60000) : 0;
          const seconds =
            diff && diff > 0 ? Math.floor((diff % 60000) / 1000) : 0;

          const activeTz =
            tzMode === 'event' ? event.localTimezone : tzMode;
          const meta = CATEGORY_META[event.category];

          return (
            <article
              key={event.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-lg transition hover:border-slate-700"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                    {event.stageLabel}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-white">{event.title}</h2>

                <div className="mt-3 space-y-1.5 text-sm text-slate-300">
                  <p>
                    <span className="text-slate-500">時間：</span>
                    {formatDateInTz(event.targetIso, activeTz)}
                  </p>
                  <p>
                    <span className="text-slate-500">地點：</span>
                    {event.venue}（{event.city}）
                  </p>
                  {event.note && (
                    <p className="text-xs text-slate-400">{event.note}</p>
                  )}
                </div>
              </div>

              {/* 倒數計時顯示區塊 */}
              <div className="mt-5">
                {isEnded ? (
                  <div className="rounded-xl bg-emerald-500/10 py-3 text-center text-sm font-semibold text-emerald-300">
                    活動已開始或結束
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { value: days, unit: '天' },
                      { value: hours, unit: '時' },
                      { value: minutes, unit: '分' },
                      { value: seconds, unit: '秒' },
                    ].map((block) => (
                      <div
                        key={block.unit}
                        className="rounded-xl border border-slate-800 bg-slate-950/80 py-2.5"
                      >
                        <div className="font-mono text-2xl font-bold text-indigo-400">
                          {now === null
                            ? '--'
                            : String(block.value).padStart(2, '0')}
                        </div>
                        <div className="text-xs text-slate-400">
                          {block.unit}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      event.mapQuery
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:text-indigo-300"
                  >
                    開啟 Google 地圖導航 →
                  </a>
                  <button
                    onClick={() => downloadIcs(event)}
                    className="rounded bg-slate-800 px-2.5 py-1 text-slate-300 hover:bg-slate-700"
                  >
                    + 加入行事曆 (.ics)
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
                                                  }
