import { Check, CheckCircle2, Copy, Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Ticket } from '../types/ticket';
import { PriorityBadge } from './PriorityBadge';
import { SentimentIndicator } from './SentimentIndicator';

interface TicketDetailProps {
  ticket: Ticket | null;
  onReplyChange: (id: string, reply: string) => void;
  onToggleResolved: (id: string, resolved: boolean) => void;
}

export function TicketDetail({
  ticket,
  onReplyChange,
  onToggleResolved,
}: TicketDetailProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [ticket?.id]);

  if (!ticket) {
    return (
      <div className="bg-white rounded-2xl border border-[#E3E3E3] p-8 text-center text-[#5F6368]">
        <Mail className="h-8 w-8 mx-auto mb-3 text-[#8E918F]" />
        <p className="font-medium text-[#1F1F1F]">Select a ticket</p>
        <p className="mt-1 text-[13px]">
          Click any row in the inbox to inspect the email, AI summary, and
          suggested reply.
        </p>
      </div>
    );
  }

  const handleCopy = async () => {
    if (!ticket.suggestedReply.trim()) return;
    try {
      await navigator.clipboard.writeText(ticket.suggestedReply);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside
      aria-label="Ticket details"
      className="bg-white rounded-2xl border border-[#E3E3E3] p-6 flex flex-col gap-5 lg:sticky lg:top-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-2.5 border-b border-[#E3E3E3] pb-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <PriorityBadge priority={ticket.priority} />
            {ticket.resolved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] text-[#137333] px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Resolved
              </span>
            )}
          </div>
          <span className="text-xs text-[#5F6368] tabular-nums">
            {ticket.receivedAt}
          </span>
        </div>

        <h2 className="text-[17px] font-medium text-[#1F1F1F] leading-snug">
          {ticket.subject}
        </h2>

        <div className="flex items-center justify-between gap-2 flex-wrap text-[13px] text-[#444746]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-medium text-[#1F1F1F]">
              {ticket.customerName}
            </span>
            <span className="text-[#5F6368] truncate">
              &lt;{ticket.fromEmail}&gt;
            </span>
          </div>
          <SentimentIndicator sentiment={ticket.sentiment} />
        </div>

        <div className="flex items-center gap-2 text-xs text-[#5F6368]">
          <span>{ticket.category}</span>
          {ticket.orderReference && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-ref text-[#1F1F1F]">
                Ref: {ticket.orderReference}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Original email */}
      <div>
        <h3 className="text-xs font-medium text-[#5F6368] mb-2">
          Original email
        </h3>
        <div className="rounded-xl bg-[#F8FAFD] border border-[#E3E3E3] p-4 text-[13.5px] text-[#1F1F1F] whitespace-pre-line leading-relaxed">
          {ticket.body}
        </div>
      </div>

      {/* AI summary & priority reason */}
      <div className="space-y-3 border-t border-[#E3E3E3] pt-4">
        <div>
          <h3 className="text-xs font-medium text-[#5F6368] mb-1">
            AI summary
          </h3>
          <p className="text-[14px] text-[#1F1F1F]">{ticket.summary}</p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-[#5F6368] mb-1">
            Priority reason
          </h3>
          <p className="text-[14px] text-[#444746]">{ticket.priorityReason}</p>
        </div>
      </div>

      {/* Suggested reply */}
      <div className="border-t border-[#E3E3E3] pt-4 flex flex-col gap-2">
        <label
          htmlFor={`reply-${ticket.id}`}
          className="text-xs font-medium text-[#5F6368]"
        >
          Suggested reply
        </label>
        <textarea
          id={`reply-${ticket.id}`}
          rows={6}
          value={ticket.suggestedReply}
          onChange={(e) => onReplyChange(ticket.id, e.target.value)}
          placeholder={
            ticket.priority === 'Skipped'
              ? 'No reply needed for skipped promotional or newsletter emails.'
              : 'Write or refine your customer reply...'
          }
          className="w-full rounded-xl border border-[#E3E3E3] bg-white px-3.5 py-2.5 text-[14px] text-[#1F1F1F] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/30 focus:border-[#0B57D0] resize-y"
        />
      </div>

      {/* Action buttons */}
      <div className="flex items-center justify-end gap-3 pt-1 flex-wrap">
        <button
          type="button"
          onClick={handleCopy}
          disabled={!ticket.suggestedReply.trim()}
          className="inline-flex items-center gap-2 rounded-full border border-[#E3E3E3] bg-white px-4 py-2 text-[13px] font-medium text-[#0B57D0] hover:bg-[#F8FAFD] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#137333]" />
              <span className="text-[#137333]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>Copy reply</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onToggleResolved(ticket.id, !ticket.resolved)}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            ticket.resolved
              ? 'bg-[#E6F4EA] text-[#137333] hover:bg-[#d7ecd9]'
              : 'bg-[#0B57D0] text-white hover:bg-[#0842A0]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{ticket.resolved ? 'Resolved' : 'Mark resolved'}</span>
        </button>
      </div>
    </aside>
  );
}
