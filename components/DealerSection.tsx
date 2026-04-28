'use client';
import { motion } from 'framer-motion';
import { Card } from './Card';
import { Card as CardType } from '@/types/game';
import { calculateHandValue } from '@/lib/blackjack';

interface DealerSectionProps {
  cards: CardType[];
  isPlaying?: boolean;
}

export function DealerSection({ cards, isPlaying }: DealerSectionProps) {
  const value = calculateHandValue(cards);
  const hasCards = cards.length > 0;

  return (
    <div className="flex flex-col items-center gap-2 py-2 px-4 w-full">
      {/* Dealer label */}
      <div className="flex items-center gap-3">
        <div className="h-px w-10" style={{ background: 'linear-gradient(90deg, transparent, #D4AF37)' }} />
        <div className="flex items-center gap-2">
          <span className="text-[10px] tracking-[0.3em] font-bold uppercase"
            style={{ color: '#D4AF37' }}>
            Dealer
          </span>
          {isPlaying && (
            <motion.span
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ repeat: Infinity, duration: 0.8 }}
              className="text-[10px] text-emerald-400"
            >
              ● spielt
            </motion.span>
          )}
        </div>
        <div className="h-px w-10" style={{ background: 'linear-gradient(90deg, #D4AF37, transparent)' }} />
      </div>

      {/* Cards */}
      <div className="flex justify-center gap-2 min-h-[80px] sm:min-h-[96px] items-center">
        {hasCards ? (
          cards.map((card, i) => (
            <Card key={`${card.suit}-${card.rank}-${i}`} card={card} index={i} />
          ))
        ) : (
          <div className="w-14 h-20 sm:w-16 sm:h-24 rounded-lg border-2 border-dashed opacity-20"
            style={{ borderColor: '#D4AF37' }} />
        )}
      </div>

      {/* Hand value badge */}
      {hasCards && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="px-4 py-1 rounded-full text-sm font-black text-white"
          style={{
            background: value > 21 ? 'rgba(220,38,38,0.8)' : 'rgba(0,0,0,0.6)',
            border: `1px solid ${value > 21 ? '#ef4444' : 'rgba(212,175,55,0.4)'}`,
          }}
        >
          {value > 21 ? `BUST – ${value}` : value}
        </motion.div>
      )}
    </div>
  );
}
