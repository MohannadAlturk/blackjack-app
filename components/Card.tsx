'use client';
import { motion } from 'framer-motion';
import { Card as CardType } from '@/types/game';
import { getSuitSymbol, isRedSuit } from '@/lib/blackjack';

interface CardProps {
  card: CardType;
  index?: number;
  small?: boolean;
}

export function Card({ card, index = 0, small = false }: CardProps) {
  const isRed = !card.faceDown && isRedSuit(card.suit);
  const suit = !card.faceDown ? getSuitSymbol(card.suit) : '';

  if (card.faceDown) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -24, rotateY: 90 }}
        animate={{ opacity: 1, y: 0, rotateY: 0 }}
        transition={{ delay: index * 0.1, type: 'spring', stiffness: 380, damping: 22 }}
        className={`relative flex-shrink-0 rounded-lg select-none overflow-hidden
          ${small ? 'w-10 h-14' : 'w-14 h-20 sm:w-16 sm:h-24'}
          border-2 border-blue-500`}
        style={{
          background: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 50%, #1d4ed8 100%)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
        }}
      >
        <div className="absolute inset-0" style={{
          backgroundImage: `repeating-linear-gradient(45deg,rgba(255,255,255,0.05) 0px,rgba(255,255,255,0.05) 2px,transparent 2px,transparent 8px),
            repeating-linear-gradient(-45deg,rgba(255,255,255,0.05) 0px,rgba(255,255,255,0.05) 2px,transparent 2px,transparent 8px)`
        }} />
        <div className="absolute inset-[5px] rounded border border-blue-400/30 flex items-center justify-center">
          <span className="text-blue-300/50 text-base">♦</span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -24, rotate: -6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ delay: index * 0.1, type: 'spring', stiffness: 380, damping: 22 }}
      className={`relative flex-shrink-0 rounded-lg select-none bg-white
        ${small ? 'w-10 h-14' : 'w-14 h-20 sm:w-16 sm:h-24'}`}
      style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.9)' }}
    >
      <div className={`absolute top-[3px] left-[4px] leading-tight font-black select-none
        ${isRed ? 'text-red-600' : 'text-gray-900'} ${small ? 'text-[9px]' : 'text-[11px]'}`}>
        <div>{card.rank}</div>
        <div>{suit}</div>
      </div>
      <div className={`absolute inset-0 flex items-center justify-center select-none
        ${isRed ? 'text-red-600' : 'text-gray-900'} ${small ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>
        {suit}
      </div>
      <div className={`absolute bottom-[3px] right-[4px] leading-tight font-black rotate-180 select-none
        ${isRed ? 'text-red-600' : 'text-gray-900'} ${small ? 'text-[9px]' : 'text-[11px]'}`}>
        <div>{card.rank}</div>
        <div>{suit}</div>
      </div>
    </motion.div>
  );
}
