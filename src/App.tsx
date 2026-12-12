import {
  AlertTriangle,
  Inbox,
  MailPlus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatsRow } from './components/StatsRow';
import { TicketDetail } from './components/TicketDetail';
import { TicketList, matchesFilter } from './components/TicketList';
import type {
  FilterOption,
  SimulateResponse,
  Ticket,
  TriageResponse,
} from './types/ticket';

interface P1Toast {
  id: string;
  customerName: string;
  subject: string;
}

export default function App() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterOption>('All');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [p1Toast, setP1Toast] = useState<P1Toast | null>(null);

  // Sync with any tickets already in server memory on initial mount
  useEffect(() => {
    let mounted = true;
    fetch('/api/inbox')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tickets?: Ticket[] } | null) => {
        if (!mounted || !data?.tickets?.length) return;
        setTickets(data.tickets);
        setSelectedId(data.tickets[0]?.id ?? null);
      })
      .catch(() => {
        // Keep empty state cleanly if initial fetch fails
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-dismiss P1 arrival toast after 6 seconds
  useEffect(() => {
    if (!p1Toast) return;
    const timer = window.setTimeout(() => setP1Toast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [p1Toast]);

  const handleProcessInbox = async () => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/api/inbox/process', {
        method: 'POST',
      });
      if (!response.ok) {
        throw new Error('Unable to process inbox right now.');
      }
      const data = (await response.json()) as TriageResponse;
      setTickets(data.tickets);
      setActiveFilter('All');
      setSelectedId(data.tickets[0]?.id ?? null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to process inbox.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSimulateNewEmail = async () => {
    setIsSimulating(true);
    setErrorMessage(null);
    try {
      const response = await fetch('/api/inbox/simulate', {
        method: 'POST',
      });
      if (!response.ok) {
        throw new Error('Unable to simulate incoming email.');
      }
      const data = (await response.json()) as SimulateResponse;
      setTickets(data.tickets);
      setSelectedId(data.ticket.id);

      // Ensure simulated ticket is visible under current filter
      if (!matchesFilter(data.ticket, activeFilter)) {
        setActiveFilter('All');
      }

      if (data.ticket.priority === 'P1 Urgent') {
        setP1Toast({
          id: data.ticket.id,
          customerName: data.ticket.customerName,
          subject: data.ticket.subject,
        });
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to simulate new email.'
      );
    } finally {
      setIsSimulating(false);
    }
  };

  const handleReplyChange = (id: string, reply: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, suggestedReply: reply } : t))
    );
    void fetch(`/api/tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suggestedReply: reply }),
    });
  };

  const handleToggleResolved = async (id: string, resolved: boolean) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, resolved } : t))
    );
    try {
      await fetch(`/api/tickets/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolved }),
      });
    } catch {
      // Keep responsive UI state
    }
  };

  const selectedTicket =
    tickets.find((t) => t.id === selectedId) ?? tickets[0] ?? null;

  const showEmptyState = tickets.length === 0 && !isProcessing;

  return (
    <div className="min-h-screen bg-[#F0F4F9] text-[#1F1F1F]">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#E3E3E3]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full bg-[#D3E3FD] flex items-center justify-center shrink-0">
              <Inbox className="h-5 w-5 text-[#0B57D0]" />
            </div>
            <h1 className="text-lg font-medium text-[#1F1F1F] tracking-tight whitespace-nowrap">
              Priority Desk
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSimulateNewEmail}
              disabled={isSimulating || isProcessing}
              className="inline-flex items-center gap-2 rounded-full border border-[#E3E3E3] bg-white px-4 py-2 text-[13px] font-medium text-[#0B57D0] hover:bg-[#F8FAFD] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MailPlus className="h-4 w-4" />
              <span>
                {isSimulating ? 'Simulating...' : 'Simulate new email'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleProcessInbox}
              disabled={isProcessing || isSimulating}
              className="inline-flex items-center gap-2 rounded-full bg-[#0B57D0] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#0842A0] disabled:opacity-55 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isProcessing ? 'animate-spin' : ''}`}
              />
              <span>{isProcessing ? 'Processing...' : 'Process inbox'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FCE8E6] border border-[#F6AEA9] px-4 py-3 text-[13px] text-[#C5221F] flex items-center justify-between gap-3"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Dismiss error"
              className="p-1 rounded-full hover:bg-[#f9d7d4] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 4 Stat Cards */}
        <StatsRow tickets={tickets} />

        {/* Empty State vs 2-Column Workspace */}
        {showEmptyState ? (
          <section className="bg-white rounded-2xl border border-[#E3E3E3] px-6 py-16 text-center flex flex-col items-center justify-center gap-4">
            <div className="h-14 w-14 rounded-full bg-[#D3E3FD] flex items-center justify-center">
              <Inbox className="h-7 w-7 text-[#0B57D0]" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h2 className="text-lg font-medium text-[#1F1F1F]">
                Your support inbox is ready
              </h2>
              <p className="text-[14px] text-[#444746]">
                Click Process inbox to sort your support emails
              </p>
            </div>
            <button
              type="button"
              onClick={handleProcessInbox}
              className="mt-1 inline-flex items-center gap-2 rounded-full bg-[#0B57D0] px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[#0842A0] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Process inbox</span>
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-10 gap-6 items-start">
            {/* Left 60% */}
            <div className="lg:col-span-6">
              <TicketList
                tickets={tickets}
                selectedId={selectedTicket?.id ?? null}
                activeFilter={activeFilter}
                isLoading={isProcessing}
                onSelectTicket={setSelectedId}
                onFilterChange={setActiveFilter}
              />
            </div>

            {/* Right 40% */}
            <div className="lg:col-span-4">
              <TicketDetail
                ticket={selectedTicket}
                onReplyChange={handleReplyChange}
                onToggleResolved={handleToggleResolved}
              />
            </div>
          </div>
        )}
      </main>

      {/* P1 Urgent Arrival Toast */}
      {p1Toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-white rounded-2xl border border-[#F2B8B5] px-4 py-3.5 shadow-sm flex items-start gap-3"
        >
          <div className="h-8 w-8 rounded-full bg-[#FCE8E6] flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="h-4 w-4 text-[#C5221F]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-[#C5221F]">
              New P1 Urgent ticket arrived
            </p>
            <p className="text-[13px] text-[#1F1F1F] truncate mt-0.5">
              {p1Toast.customerName}: {p1Toast.subject}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedId(p1Toast.id);
                setActiveFilter('All');
                setP1Toast(null);
              }}
              className="mt-1.5 text-xs font-medium text-[#0B57D0] hover:underline cursor-pointer"
            >
              Inspect ticket
            </button>
          </div>
          <button
            type="button"
            onClick={() => setP1Toast(null)}
            aria-label="Close notification"
            className="p-1 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
