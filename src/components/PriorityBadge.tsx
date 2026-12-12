import type { PriorityLevel } from '../types/ticket';

interface PriorityBadgeProps {
  priority: PriorityLevel;
}

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  'P1 Urgent': 'bg-[#FCE8E6] text-[#C5221F]',
  'P2 High': 'bg-[#FEEFC3] text-[#B06000]',
  'P3 Medium': 'bg-[#D3E3FD] text-[#0842A0]',
  'P4 Low': 'bg-[#E6F4EA] text-[#137333]',
  Skipped: 'bg-[#F1F3F4] text-[#5F6368]',
};

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${PRIORITY_STYLES[priority]}`}
    >
      {priority}
    </span>
  );
}
