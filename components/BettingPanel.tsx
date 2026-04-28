'use client';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { PlayerName } from '@/types/game';
import { placeBet } from '@/firebase/gameActions';
import { sounds } from '@/lib/sounds';

const CHIPS: { amount: number; bg: string; label: string }[] = [
  { amount:   50, bg: '#64748b', label: '50'   },
  { amount:  100, bg: '#2563eb', label: '100'  },
  { amount:  250, bg: '#dc2626', label: '250'  },
  { amount:  500, bg: '#16a34a', label: '500'  },
  { amount: 1000, bg: '#1c1917', label: '1K'   },
  { amount: 2500, bg: '#7c3aed', label: '2.5K' },
];

interface BettingPanelProps {
  playerName: PlayerName;
  currentMoney: number;
  currentBet: number;
  betPlaced: boolean;
  bettingEndsAt?: number;
}

export function BettingPanel({ playerName, currentMoney, currentBet, betPlaced, bettingEndsAt }: BettingPanelProps) {
  const [bet, setBet] = useState(currentBet || 100);
  const [placing, setPlacing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15);

  useEffect(() => {
    if (!bettingEndsAt) return;
    const update = () => setTimeLeft(Math.max(0, Math.ceil((bettingEndsAt - Date.now()) / 1000)));
    update();
    const iv = setInterval(update, 400);
    return () => clearInterval(iv);
  }, [bettingEndsAt]);

  const addChip = (amount: number) => {
    if (betPlaced || placing) return;
    sounds.chip();
    setBet(prev => Math.min(prev + amount, currentMoney));
  };

  const handlePlaceBet = async () => {
    if (betPlaced || placing || bet < 1) return;
    setPlacing(true);
    sounds.chip();
    await placeBet(playerName, bet);
    setPlacing(false);
  };

  const isUrgent = timeLeft <= 5;

  if (betPlaced) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-2 py-4 px-5 rounded-2xl"
        style={{ background: 'rgba(16,60,40,0.7)', border: '1px solid rgba(212,175,55,0.35)' }}
      >
        <div className="text-green-400 font-black text-base tracking-wide">✓ EINSATZ GESETZT</div>
        <div className="font-black text-3xl" style={{ color: '#FFD700' }}>
          {bet.toLocaleString('de-DE')} €
        </div>
        <div className="text-gray-500 text-xs">Warte auf andere Spieler... {timeLeft}s</div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-3 py-4 px-4 rounded-2xl"
      style={{ background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(212,175,55,0.25)' }}
    >
      {/* Bet display + timer */}
      <div className="flex items-center gap-3 w-full justify-between">
        <div>
          <div className="text-gray-500 text-[10px] uppercase tracking-widest">Einsatz</div>
          <div className="font-black text-2xl" style={{ color: '#FFD700' }}>
            {bet.toLocaleString('de-DE')} €
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full font-black text-sm ${isUrgent ? 'animate-pulse bg-red-700/80 text-white' : 'text-gray-400'}`}
          style={!isUrgent ? { background: 'rgba(255,255,255,0.07)' } : {}}>
          {timeLeft}s
        </div>
      </div>

      {/* Casino chips */}
      <div className="flex gap-2 flex-wrap justify-center">
        {CHIPS.map(chip => (
          <button
            key={chip.amount}
            onClick={() => addChip(chip.amount)}
            disabled={bet + chip.amount > currentMoney || placing}
            className="w-12 h-12 rounded-full font-black text-white text-xs disabled:opacity-25 transition-transform active:scale-90"
            style={{
              background: chip.bg,
              border: '3px dashed rgba(255,255,255,0.45)',
              boxShadow: '0 4px 10px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15)',
            }}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-3 w-full">
        <button
          onClick={() => { if (!placing) setBet(0); }}
          disabled={placing}
          className="flex-1 py-2.5 rounded-xl text-sm font-bold text-gray-400 transition-all active:scale-95"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
        >
          Löschen
        </button>
        <button
          onClick={handlePlaceBet}
          disabled={bet < 1 || bet > currentMoney || placing}
          className="flex-[2] py-2.5 rounded-xl font-black text-sm text-black transition-all active:scale-95 disabled:opacity-40"
          style={{
            background: 'linear-gradient(135deg, #FFD700, #D4AF37)',
            boxShadow: '0 4px 0 rgba(100,70,0,0.7), 0 6px 16px rgba(212,175,55,0.3)',
          }}
        >
          {placing ? 'Wird gesetzt...' : 'SETZEN'}
        </button>
      </div>

      <div className="text-gray-600 text-[10px]">Guthaben: {currentMoney.toLocaleString('de-DE')} €</div>
    </motion.div>
  );
}
