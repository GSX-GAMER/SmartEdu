import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  CalendarClock,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NotificationItem } from '../types';

type NotificationFilter = 'all' | 'unread' | 'academic';

export const NotificationsScreen: React.FC = () => {
  const {
    navigate,
    notifications,
    unreadNotificationCount,
    markAllNotificationsRead,
    markNotificationRead,
  } = useApp();
  const [filter, setFilter] = useState<NotificationFilter>('all');

  const filtered = notifications.filter((item) => {
    if (filter === 'unread') return item.unread;
    if (filter === 'academic') return item.category === 'academic';
    return true;
  });

  const renderIcon = (item: NotificationItem) => {
    switch (item.icon) {
      case 'alert-triangle':
        return <AlertTriangle className="w-5 h-5" aria-hidden="true" />;
      case 'check-circle-2':
        return <CheckCircle2 className="w-5 h-5" aria-hidden="true" />;
      case 'calendar-clock':
        return <CalendarClock className="w-5 h-5" aria-hidden="true" />;
      case 'book-marked':
        return <BookMarked className="w-5 h-5" aria-hidden="true" />;
    }
  };

  const iconContainerClass = (tone: NotificationItem['tone']) => {
    switch (tone) {
      case 'warning':
        return 'bg-warning-container text-on-warning-container';
      case 'success':
        return 'bg-success-container text-on-success-container';
      case 'primary':
        return 'bg-primary-container text-on-primary-container';
      case 'accent':
        return 'bg-accent-container text-on-accent-container';
    }
  };

  return (
    <>
      {/* Contextual Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant px-4 lg:px-8 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('home')}
            aria-label="Back to Home Dashboard"
            className="w-11 h-11 rounded-full bg-surface-container border border-outline-variant text-on-surface inline-flex items-center justify-center transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-headline-md text-on-surface">Notifications</h1>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              {unreadNotificationCount > 0
                ? `${unreadNotificationCount} unread ${
                    unreadNotificationCount === 1 ? 'update' : 'updates'
                  }`
                : 'All caught up'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="min-h-[36px] px-2.5 py-1 rounded-sm text-label-sm text-accent hover:bg-surface-container-high transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Mark all read
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 lg:px-8 pt-4 pb-8 flex flex-col gap-4">
        {/* Filter Pills */}
        <div role="tablist" aria-label="Notification filters" className="flex items-center gap-1.5">
          {(['all', 'unread', 'academic'] as NotificationFilter[]).map((key) => {
            const isActive = filter === key;
            const label = key === 'all' ? 'All' : key === 'unread' ? 'Unread' : 'Academic';
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(key)}
                className={`min-h-[36px] px-4 py-1 rounded-full text-label-sm transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Notifications List */}
        <section aria-label="Recent notifications" className="flex flex-col gap-2">
          {filtered.length === 0 ? (
            <div className="p-6 rounded-md bg-surface-container border border-outline-variant text-center">
              <p className="text-body-sm text-on-surface-variant">
                No notifications match this filter.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  markNotificationRead(item.id);
                  navigate(item.targetScreen);
                }}
                className="w-full text-left p-4 rounded-md bg-surface-container border border-outline-variant flex items-start gap-2.5 transition-colors duration-100 hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div
                  className={`w-10 h-10 rounded-sm flex items-center justify-center shrink-0 ${iconContainerClass(
                    item.tone
                  )}`}
                >
                  {renderIcon(item)}
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-label-md text-on-surface">{item.title}</span>
                    {item.unread && (
                      <span
                        className="w-2 h-2 rounded-full bg-accent shrink-0"
                        aria-label="Unread"
                      />
                    )}
                  </div>
                  <p className="text-body-sm text-on-surface-variant text-pretty">{item.body}</p>
                  <span className="text-body-sm text-on-surface-variant tabular-nums">
                    {item.timeAgo}
                  </span>
                </div>
              </button>
            ))
          )}
        </section>
      </main>
    </>
  );
};
