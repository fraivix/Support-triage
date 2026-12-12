import { CheckCircle2 } from 'lucide-react';
import type { FilterOption, Ticket } from '../types/ticket';
import { PriorityBadge } from './PriorityBadge';
import { SentimentIndicator } from './SentimentIndicator';

interface TicketListProps {
  tickets: Ticket[];
  selectedId: string | null;
  activeFilter: FilterOption;
  isLoading: boolean;
  onSelectTicket: (id: string) => void;
  onFilterChange: (filter: FilterOption) => void;
}

const FILTERS: { key: FilterOption; label: string }[] = [
  { key: 'All', label: 'All' },
  { key: 'P1', label: 'P1' },
  { key: 'P2', label: 'P2' },
  { key: 'P3', label: 'P3' },
  { key: 'P4', label: 'P4' },
  { key: 'Skipped', label: 'Skipped' },
];

export function matchesFilter(ticket: Ticket, filter: FilterOption): boolean {
  if (filter === 'All') return true;
  if (filter === 'P1') return ticket.priority === 'P1 Urgent';
  if (filter === 'P2') return ticket.priority === 'P2 High';
  if (filter === 'P3') return ticket.priority === 'P3 Medium';
  if (filter === 'P4') return ticket.priority === 'P4 Low';
  return ticket.priority === 'Skipped';
}

export function TicketList({
  tickets,
  selectedId,
  activeFilter,
  isLoading,
  onSelectTicket,
  onFilterChange,
}: TicketListProps) {
  const filteredTickets = tickets.filter((t) => matchesFilter(t, activeFilter));

  return (
    <div className="flex flex-col gap-3">
      {/* Filter chips */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Filter tickets by priority"
      >
        {FILTERS.map((f) => {
          const count = tickets.filter((t) => matchesFilter(t, f.key)).length;
          const isActive = activeFilter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onFilterChange(f.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                isActive
                  ? 'bg-[#D3E3FD] text-[#0842A0] border-[#D3E3FD]'
                  : 'bg-white text-[#444746] border-[#E3E3E3] hover:bg-[#F8FAFD]'
              }`}
            >
              <span>{f.label}</span>
              <span className="tabular-nums text-xs opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Ticket rows container */}
      <div className="bg-white rounded-2xl border border-[#E3E3E3] overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-[#E3E3E3]" aria-busy="true">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
              >
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="h-5 w-20 rounded-full bg-[#E3E3E3]" />
                    <div className="h-4 w-24 rounded bg-[#E3E3E3]" />
                  </div>
                  <div className="h-4 w-3/4 rounded bg-[#E3E3E3]" />
                  <div className="h-3 w-1/3 rounded bg-[#F1F3F4]" />
                </div>
                <div className="h-4 w-14 rounded bg-[#F1F3F4] shrink-0" />
              </div>
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="px-6 py-12 text-center text-[#5F6368]">
            No tickets match the selected filter.
          </div>
        ) : (
          <ul className="divide-y divide-[#E3E3E3]">
            {filteredTickets.map((ticket) => {
              const isSelected = ticket.id === selectedId;
              const isP1 = ticket.priority === 'P1 Urgent';
              return (
                <li key={ticket.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTicket(ticket.id)}
                    className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer flex flex-col gap-1.5 ${
                      isP1 ? 'border-l-2 border-l-[#C5221F]' : ''
                    } ${
                      isSelected
                        ? 'bg-[#EDF2FA]'
                        : 'bg-white hover:bg-[#F8FAFD]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <PriorityBadge priority={ticket.priority} />
                        <span className="font-medium text-[#1F1F1F] truncate">
                          {ticket.customerName}
                        </span>
                        {ticket.resolved && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] text-[#137333] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0">
                            <CheckCircle2 className="h-3 w-3" />
                            Resolved
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#5F6368] tabular-nums whitespace-nowrap shrink-0">
                        {ticket.receivedAt}
                      </span>
                    </div>

                    <p
                      className={`text-[14px] truncate ${
                        ticket.resolved
                          ? 'text-[#5F6368] line-through'
                          : 'text-[#1F1F1F]'
                      }`}
                    >
                      {ticket.subject}
                    </p>

                    <div className="flex items-center justify-between gap-2 text-xs text-[#5F6368]">
                      <div className="flex items-center gap-2 min-w-0 truncate">
                        <span className="truncate">{ticket.category}</span>
                        {ticket.orderReference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-ref text-[11px] text-[#444746]">
                              {ticket.orderReference}
                            </span>
                          </>
                        )}
                      </div>
                      <SentimentIndicator sentiment={ticket.sentiment} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
