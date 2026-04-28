'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { PlayerName, PLAYER_NAMES } from '@/types/game';
import { usePlayersData } from '@/hooks/usePlayersData';
import { adminSetMoney, resetGame } from '@/firebase/gameActions';

export default function AdminPage() {
  const playersData = usePlayersData();
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerName>(PLAYER_NAMES[0]);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleAction = async (mode: 'add' | 'set') => {
    const value = parseInt(amount);
    if (isNaN(value)) {
      setMessage('Bitte eine gültige Zahl eingeben');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      await adminSetMoney(selectedPlayer, value, mode);
      const current = playersData?.[selectedPlayer]?.money ?? 0;
      const newVal = mode === 'set' ? Math.max(0, value) : Math.max(0, current + value);
      setMessage(`✓ ${selectedPlayer}: ${newVal.toLocaleString('de-DE')} €`);
      setAmount('');
    } catch {
      setMessage('Fehler beim Speichern');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8"
      style={{ background: 'radial-gradient(ellipse at center, #1e1b4b 0%, #0f0f1a 100%)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">⚙️</div>
          <h1 className="text-2xl font-black text-white">Admin Panel</h1>
          <p className="text-gray-500 text-sm mt-1">Spieler-Guthaben verwalten</p>
        </div>

        <div className="bg-white/5 rounded-2xl border border-white/10 p-6 flex flex-col gap-5">
          {/* Player select */}
          <div>
            <label className="text-gray-400 text-sm block mb-2">Spieler</label>
            <div className="flex gap-2">
              {PLAYER_NAMES.map(name => (
                <button
                  key={name}
                  onClick={() => setSelectedPlayer(name)}
                  className={`flex-1 py-2 rounded-lg font-bold text-sm transition-all ${
                    selectedPlayer === name
                      ? 'bg-yellow-500 text-black'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          {/* Current balance */}
          <div className="bg-black/30 rounded-xl p-4 text-center">
            <div className="text-gray-400 text-xs mb-1">Aktuelles Guthaben</div>
            <div className="text-yellow-400 text-3xl font-black font-mono">
              {(playersData?.[selectedPlayer]?.money ?? 0).toLocaleString('de-DE')} €
            </div>
            <div className={`text-xs mt-1 ${playersData?.[selectedPlayer]?.online ? 'text-green-400' : 'text-gray-600'}`}>
              {playersData?.[selectedPlayer]?.online ? '● Online' : '○ Offline'}
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label className="text-gray-400 text-sm block mb-2">Betrag</label>
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="z.B. 500 oder -200"
              className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-mono placeholder-gray-600 outline-none focus:border-yellow-500/50 transition-colors"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-3">
            <button
              onClick={() => handleAction('add')}
              disabled={loading || !amount}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-green-500 to-green-700 text-white font-bold disabled:opacity-50 active:scale-95 transition-transform"
            >
              Addieren
            </button>
            <button
              onClick={() => handleAction('set')}
              disabled={loading || !amount}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-blue-500 to-blue-700 text-white font-bold disabled:opacity-50 active:scale-95 transition-transform"
            >
              Überschreiben
            </button>
          </div>

          {/* Hint */}
          <div className="text-gray-600 text-xs text-center">
            Addieren: +500 oder -200 · Überschreiben: setzt exakten Wert
          </div>

          {/* Message */}
          {message && (
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className={`text-center py-2 rounded-lg text-sm font-bold ${
                message.startsWith('✓') ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}
            >
              {message}
            </motion.div>
          )}
        </div>

        {/* All players overview */}
        <div className="mt-6 bg-white/5 rounded-2xl border border-white/10 p-4">
          <div className="text-gray-400 text-xs uppercase tracking-widest mb-3">Alle Spieler</div>
          <div className="flex flex-col gap-2">
            {PLAYER_NAMES.map(name => (
              <div key={name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${playersData?.[name]?.online ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
                  <span className="text-white font-medium text-sm">{name}</span>
                </div>
                <span className="text-yellow-400 font-mono text-sm">
                  {(playersData?.[name]?.money ?? 0).toLocaleString('de-DE')} €
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Reset game */}
        <div className="mt-4">
          <button
            onClick={async () => { await resetGame(); setMessage('✓ Spiel zurückgesetzt'); }}
            className="w-full py-3 rounded-xl font-black text-white text-sm transition-all active:scale-95"
            style={{ background: 'rgba(220,38,38,0.25)', border: '1px solid rgba(220,38,38,0.4)' }}
          >
            🔄 Spiel zurücksetzen
          </button>
        </div>

        <div className="mt-4 text-center">
          <a href="/" className="text-gray-600 text-sm hover:text-gray-400 transition-colors">
            ← Zurück zum Spiel
          </a>
        </div>
      </motion.div>
    </main>
  );
}
