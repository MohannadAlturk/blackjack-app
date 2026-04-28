'use client';
import { motion, AnimatePresence } from 'framer-motion';
import { Card } from './Card';
import { PlayerName, PlayerRoundData } from '@/types/game';
import { calculateHandValue } from '@/lib/blackjack';

const AVATAR_COLORS: Record<PlayerName, string> = {
  Abdul:    'linear-gradient(135deg, #1d4ed8, #1e40af)',
  Mohannad: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
  Ahmed:    'linear-gradient(135deg, #059669, #047857)',
};

interface PlayerSectionProps {
  name: PlayerName;
  money: number;
  roundData?: PlayerRoundData;
  isCurrentPlayer: boolean;
  isOnline: boolean;
  gameStatus?: string;
}

export function PlayerSection({ name, money, roundData, isCurrentPlayer, isOnline, gameStatus }: PlayerSectionProps) {
  const cards = roundData?.cards ?? [];
  const handValue = cards.length > 0 ? calculateHandValue(cards) : 0;
  const status = roundData?.status;

  const isWon       = status === 'won';
  const isBlackjack = status === 'blackjack';
  const isLost      = status === 'lost' || status === 'bust';
  const isPush      = status === 'push';
  const isResult    = isWon || isBlackjack || isLost || isPush;
  const isWinner    = isWon || isBlackjack;

  let containerStyle: React.CSSProperties = {};
  let containerClass = 'relative flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all duration-500 overflow-hidden';

  if (isWinner) {
    containerStyle = {
      background: 'linear-gradient(180deg, rgba(212,175,55,0.18) 0%, rgba(0,0,0,0.3) 100%)',
      border: '2px solid #D4AF37',
    };
    containerClass += ' animate-gold-pulse';
  } else if (isLost) {
    containerStyle = {
      background: 'rgba(220,38,38,0.08)',
      border: '1px solid rgba(220,38,38,0.25)',
      opacity: 0.85,
    };
  } else if (isPush) {
    containerStyle = {
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.15)',
    };
  } else if (isCurrentPlayer) {
    containerStyle = {
      background: 'rgba(6,95,70,0.5)',
      border: '2px solid #D4AF37',
    };
  } else {
    containerStyle = {
      background: 'rgba(0,0,0,0.25)',
      border: '1px solid rgba(255,255,255,0.07)',
    };
  }

  return (
    <div className={containerClass} style={containerStyle}>

      {/* Win shimmer overlay */}
      {isWinner && (
        <div className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(255,215,0,0.08) 0%, transparent 60%)',
          }}
        />
      )}

      {/* Avatar + name + money */}
      <div className="flex flex-col items-center gap-1 w-full">
        <div className="relative">
          <div className="w-9 h-9 rounded-full flex items-center justify-center text-white font-black text-sm shadow-lg"
            style={{ background: AVATAR_COLORS[name], boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>
            {name[0]}
          </div>
          <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-black
            ${isOnline ? 'bg-green-400' : 'bg-gray-600'}`} />
        </div>
        <div className="text-center">
          <div className={`font-bold text-xs leading-tight ${isCurrentPlayer ? 'text-white' : 'text-gray-300'}`}>{name}</div>
          <div className="font-mono text-[10px] font-bold" style={{ color: '#D4AF37' }}>
            {money.toLocaleString('de-DE')} €
          </div>
        </div>
      </div>

      {/* Cards */}
      <div className="flex flex-wrap justify-center gap-0.5 min-h-[60px] items-center">
        {cards.length > 0 ? (
          cards.map((card, i) => (
            <Card key={`${card.suit}-${card.rank}-${i}`} card={card} index={i} small />
          ))
        ) : (
          gameStatus && gameStatus !== 'waiting' && (
            <div className="w-9 h-13 rounded border border-dashed border-emerald-800/60 opacity-30" style={{ height: '52px' }} />
          )
        )}
      </div>

      {/* Hand value + bet row */}
      {cards.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black text-white"
            style={{ background: handValue > 21 ? 'rgba(220,38,38,0.8)' : 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.15)' }}>
            {handValue}
          </span>
          {roundData?.bet && roundData.bet > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold"
              style={{ background: 'rgba(212,175,55,0.15)', color: '#D4AF37', border: '1px solid rgba(212,175,55,0.3)' }}>
              {roundData.bet.toLocaleString('de-DE')} €
            </span>
          )}
        </div>
      )}

      {/* Betting ready indicator */}
      {status === 'betting' && (
        <div className={`text-[10px] font-bold ${roundData?.betPlaced ? 'text-green-400' : 'text-yellow-400'}`}>
          {roundData?.betPlaced ? '✓ Bereit' : `${(roundData?.bet ?? 0).toLocaleString('de-DE')} €`}
        </div>
      )}

      {/* Status label */}
      <AnimatePresence mode="wait">
        {status && status !== 'betting' && !isResult && (
          <motion.div
            key={status}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`text-[10px] font-bold ${
              status === 'playing'   ? 'text-green-400' :
              status === 'standing' || status === 'doubled' ? 'text-blue-400' :
              'text-gray-400'
            }`}
          >
            {status === 'playing' ? 'Am Zug' : status === 'standing' ? 'Steht' : status === 'doubled' ? 'Verdoppelt' : ''}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result: BLACKJACK */}
      {isBlackjack && (
        <motion.div
          initial={{ scale: 0, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 450, damping: 14 }}
          className="animate-shimmer-gold font-black text-sm tracking-wide"
        >
          BLACKJACK!
        </motion.div>
      )}

      {/* Result: WIN */}
      {isWon && (
        <motion.div
          initial={{ scale: 0, rotate: 8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 450, damping: 14 }}
          className="font-black text-sm text-green-400"
        >
          GEWONNEN! 🏆
        </motion.div>
      )}

      {/* Result: LOST */}
      {isLost && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="font-bold text-[11px] text-red-500"
        >
          {status === 'bust' ? 'BUST' : 'VERLOREN'}
        </motion.div>
      )}

      {/* Result: PUSH */}
      {isPush && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="font-bold text-[11px] text-gray-400"
        >
          UNENTSCHIEDEN
        </motion.div>
      )}

      {/* Payout amount */}
      {isResult && roundData?.payout !== undefined && (
        <motion.div
          initial={{ y: 8, opacity: 0, scale: 0.7 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ delay: 0.25, type: 'spring', stiffness: 400 }}
          className={`font-black text-base ${
            roundData.payout > 0 ? 'text-green-400' :
            roundData.payout < 0 ? 'text-red-400' :
            'text-gray-400'
          }`}
        >
          {roundData.payout > 0 ? `+${roundData.payout.toLocaleString('de-DE')}€` :
           roundData.payout < 0 ? `${roundData.payout.toLocaleString('de-DE')}€` : '±0€'}
        </motion.div>
      )}
    </div>
  );
}
