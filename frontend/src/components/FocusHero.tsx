import { Check, Clock, MessagesSquare, PartyPopper } from 'lucide-react';
import type { ActionCard } from '@/types';

interface Props {
  card?: ActionCard;
  reviewCount: number;
  onComplete: (card: ActionCard) => void;
  onViewThread: (threadId: string) => void;
}

export function FocusHero({ card, reviewCount, onComplete, onViewThread }: Props) {
  return (
    <section className="on-night flex flex-col rounded-2xl bg-night p-6 text-white sm:p-7" aria-label="Next action">
      {!card ? (
        <div className="m-auto py-6 text-center">
          <PartyPopper className="mx-auto h-8 w-8 text-marker" />
          <h2 className="mt-3 text-2xl font-bold">You're all caught up</h2>
          <p className="mt-1 text-sm text-night-text">
            {reviewCount > 0 ? `${reviewCount} item(s) still need your review below.` : 'New commitments will appear here.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-night-text">Do this next</span>
            <span className="chip bg-white/10 py-1 text-white">
              <Clock className="h-3.5 w-3.5 text-marker" />
              {card.deadline}
            </span>
          </div>
          <h2 className="mt-4 text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl">{card.title}</h2>
          <figure className="mt-5">
            <blockquote className="max-w-xl text-base leading-8">
              <span className="evidence-mark">“{card.evidence.quote}”</span>
            </blockquote>
            <figcaption className="mt-2 text-sm text-night-text">From {card.evidence.source}</figcaption>
          </figure>
          <div className="mt-auto flex flex-wrap gap-2 pt-6">
            <button onClick={() => onComplete(card)} className="btn bg-white text-ink hover:bg-slate-100">
              <Check className="h-4 w-4" />
              Mark complete
            </button>
            <button onClick={() => onViewThread(card.threadId)} className="btn border border-white/20 text-white hover:bg-white/10">
              <MessagesSquare className="h-4 w-4" />
              View thread
            </button>
          </div>
        </>
      )}
    </section>
  );
}
