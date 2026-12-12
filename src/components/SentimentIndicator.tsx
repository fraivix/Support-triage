import type { SentimentType } from '../types/ticket';

interface SentimentIndicatorProps {
  sentiment: SentimentType;
}

const SENTIMENT_DOT_COLORS: Record<SentimentType, string> = {
  Angry: 'bg-[#C5221F]',
  Negative: 'bg-[#D97706]',
  Neutral: 'bg-[#5F6368]',
  Positive: 'bg-[#137333]',
};

export function SentimentIndicator({ sentiment }: SentimentIndicatorProps) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[#444746] whitespace-nowrap shrink-0">
      <span
        className={`h-2 w-2 rounded-full ${SENTIMENT_DOT_COLORS[sentiment]}`}
        aria-hidden="true"
      />
      <span>{sentiment}</span>
    </span>
  );
}
