import { AlertCircle, Flame, Inbox, SkipForward } from 'lucide-react';
import type { Ticket } from '../types/ticket';

interface StatsRowProps {
  tickets: Ticket[];
}

export function StatsRow({ tickets }: StatsRowProps) {
  const urgentCount = tickets.filter(
    (t) => t.priority === 'P1 Urgent' && !t.resolved
  ).length;
  const highCount = tickets.filter(
    (t) => t.priority === 'P2 High' && !t.resolved
  ).length;
  const openCount = tickets.filter(
    (t) => t.priority !== 'Skipped' && !t.resolved
  ).length;
  const skippedCount = tickets.filter((t) => t.priority === 'Skipped').length;

  const stats = [
    {
      label: 'Urgent (P1)',
      value: urgentCount,
      icon: Flame,
      iconColor: 'text-[#C5221F]',
      iconBg: 'bg-[#FCE8E6]',
    },
    {
      label: 'High (P2)',
      value: highCount,
      icon: AlertCircle,
      iconColor: 'text-[#B06000]',
      iconBg: 'bg-[#FEEFC3]',
    },
    {
      label: 'Open tickets',
      value: openCount,
      icon: Inbox,
      iconColor: 'text-[#0B57D0]',
      iconBg: 'bg-[#D3E3FD]',
    },
    {
      label: 'Skipped',
      value: skippedCount,
      icon: SkipForward,
      iconColor: 'text-[#5F6368]',
      iconBg: 'bg-[#F1F3F4]',
    },
  ];

  return (
    <section
      aria-label="Inbox summary metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="bg-white rounded-2xl border border-[#E3E3E3] px-5 py-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-[13px] text-[#444746] truncate">{stat.label}</p>
              <p className="mt-1 text-2xl font-medium text-[#1F1F1F] tabular-nums">
                {stat.value}
              </p>
            </div>
            <div
              className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${stat.iconBg}`}
              aria-hidden="true"
            >
              <Icon className={`h-5 w-5 ${stat.iconColor}`} />
            </div>
          </div>
        );
      })}
    </section>
  );
}
