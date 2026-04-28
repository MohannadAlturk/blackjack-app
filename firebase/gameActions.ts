import { db } from './config';
import { ref, get, set, update, runTransaction } from 'firebase/database';
import { createDeck, calculateHandValue, isBlackjack, isBust, dealerShouldHit } from '@/lib/blackjack';
import {
  PlayerName,
  Card,
  GameState,
  PlayerRoundData,
  PlayerRoundStatus,
  PLAYER_NAMES,
} from '@/types/game';

const INITIAL_MONEY = 10000;
const BETTING_DURATION_MS = 25000;
const RESULTS_DISPLAY_MS = 3000;

// ─── Player management ───────────────────────────────────────────────

export async function initializePlayers() {
  for (const name of PLAYER_NAMES) {
    const snap = await get(ref(db, `players/${name}`));
    if (!snap.exists()) {
      await set(ref(db, `players/${name}`), {
        money: INITIAL_MONEY,
        online: false,
        lastSeen: Date.now(),
      });
    }
  }
}

export async function setPlayerOnline(name: PlayerName, online: boolean) {
  await update(ref(db, `players/${name}`), {
    online,
    lastSeen: Date.now(),
  });
}

export function startPresenceHeartbeat(name: PlayerName): () => void {
  const interval = setInterval(() => {
    update(ref(db, `players/${name}`), { lastSeen: Date.now() });
  }, 5000);
  return () => clearInterval(interval);
}

// ─── Game start ──────────────────────────────────────────────────────

export async function startBettingPhase(onlinePlayers: PlayerName[]) {
  if (onlinePlayers.length === 0) return;

  const snap = await get(ref(db, 'game/status'));
  const currentStatus = snap.val();
  if (currentStatus === 'betting' || currentStatus === 'playing' || currentStatus === 'dealer') return;

  // Read current money for all players
  const startingMoney: Partial<Record<PlayerName, number>> = {};
  for (const name of onlinePlayers) {
    const moneySnap = await get(ref(db, `players/${name}/money`));
    startingMoney[name] = moneySnap.val() ?? INITIAL_MONEY;
  }

  const bettingEndsAt = Date.now() + BETTING_DURATION_MS;
  const players: Partial<Record<PlayerName, PlayerRoundData>> = {};
  for (const name of onlinePlayers) {
    players[name] = {
      cards: [],
      bet: 100,
      betPlaced: false,
      status: 'betting',
    };
  }

  const roundSnap = await get(ref(db, 'game/round'));
  const round = (roundSnap.val() || 0) + 1;

  await set(ref(db, 'game'), {
    status: 'betting',
    round,
    deck: [],
    dealerCards: [],
    players,
    bettingEndsAt,
    startingMoney,
    moneyApplied: false,
  });
}

// ─── Betting ─────────────────────────────────────────────────────────

export async function placeBet(playerName: PlayerName, bet: number) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'betting') return game;
    const player = game.players[playerName];
    if (!player) return game;

    const updatedGame: GameState = {
      ...game,
      players: {
        ...game.players,
        [playerName]: { ...player, bet, betPlaced: true },
      },
    };

    const allBet = Object.values(updatedGame.players).every(p => p?.betPlaced);
    if (allBet) {
      return dealCards(updatedGame);
    }
    return updatedGame;
  });
}

export async function triggerBettingTimeout(game: GameState) {
  await runTransaction(ref(db, 'game'), (currentGame: GameState | null) => {
    if (!currentGame || currentGame.status !== 'betting') return currentGame;

    const players = { ...currentGame.players };
    for (const name of Object.keys(players) as PlayerName[]) {
      const p = players[name];
      if (p && !p.betPlaced) {
        players[name] = { ...p, betPlaced: true };
      }
    }
    return dealCards({ ...currentGame, players });
  });
}

function dealCards(game: GameState): GameState {
  const deck = createDeck();
  const playerNames = Object.keys(game.players) as PlayerName[];
  let idx = 0;

  const players = { ...game.players };
  for (const name of playerNames) {
    const p = players[name];
    if (!p) continue;
    const cards: Card[] = [deck[idx++], deck[idx++]];
    const status: PlayerRoundStatus = isBlackjack(cards) ? 'blackjack' : 'playing';
    players[name] = { ...p, cards, status };
  }

  const dealerCards: Card[] = [deck[idx++], { ...deck[idx++], faceDown: true }];
  const remainingDeck = deck.slice(idx);

  return {
    ...game,
    status: 'playing',
    deck: remainingDeck,
    dealerCards,
    players,
  };
}

// ─── Player actions ──────────────────────────────────────────────────

export async function playerHit(playerName: PlayerName) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;
    const player = game.players[playerName];
    if (!player || player.status !== 'playing') return game;
    if (game.deck.length === 0) return game;

    const deck = [...game.deck];
    const card = deck.shift()!;
    const cards = [...player.cards, card];
    const bust = isBust(cards);
    const status: PlayerRoundStatus = bust ? 'bust' : 'playing';

    const updatedGame: GameState = {
      ...game,
      deck,
      players: {
        ...game.players,
        [playerName]: { ...player, cards, status },
      },
    };

    return checkAllDone(updatedGame);
  });
}

export async function playerStand(playerName: PlayerName) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;
    const player = game.players[playerName];
    if (!player || player.status !== 'playing') return game;

    const updatedGame: GameState = {
      ...game,
      players: {
        ...game.players,
        [playerName]: { ...player, status: 'standing' },
      },
    };

    return checkAllDone(updatedGame);
  });
}

export async function playerDouble(playerName: PlayerName, currentMoney: number) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;
    const player = game.players[playerName];
    if (!player || player.status !== 'playing') return game;
    if (player.cards.length !== 2) return game;

    const newBet = player.bet * 2;
    if (newBet > currentMoney) return game;
    if (game.deck.length === 0) return game;

    const deck = [...game.deck];
    const card = deck.shift()!;
    const cards = [...player.cards, card];
    const bust = isBust(cards);
    const status: PlayerRoundStatus = bust ? 'bust' : 'doubled';

    const updatedGame: GameState = {
      ...game,
      deck,
      players: {
        ...game.players,
        [playerName]: { ...player, cards, bet: newBet, status },
      },
    };

    return checkAllDone(updatedGame);
  });
}

function checkAllDone(game: GameState): GameState {
  const doneStatuses: PlayerRoundStatus[] = ['standing', 'bust', 'blackjack', 'doubled'];
  const allDone = Object.values(game.players).every(
    p => !p || doneStatuses.includes(p.status)
  );

  if (allDone && game.status === 'playing') {
    return runDealer(game);
  }
  return game;
}

// ─── Dealer phase ────────────────────────────────────────────────────

function runDealer(game: GameState): GameState {
  const deck = [...game.deck];
  const dealerCards: Card[] = game.dealerCards.map(c => ({ ...c, faceDown: false as boolean }));

  while (dealerShouldHit(dealerCards) && deck.length > 0) {
    dealerCards.push(deck.shift()!);
  }

  const dealerValue = calculateHandValue(dealerCards);
  const dealerBust = dealerValue > 21;

  const players = { ...game.players };
  const finalMoney: Partial<Record<PlayerName, number>> = {};

  for (const name of Object.keys(players) as PlayerName[]) {
    const player = players[name];
    if (!player) continue;

    const startMoney = game.startingMoney?.[name] ?? INITIAL_MONEY;
    let status: PlayerRoundStatus;
    let payout = 0;

    if (player.status === 'bust') {
      status = 'lost';
      payout = -player.bet;
    } else if (player.status === 'blackjack') {
      status = 'won';
      payout = Math.floor(player.bet * 1.5);
    } else {
      const playerValue = calculateHandValue(player.cards);
      if (dealerBust || playerValue > dealerValue) {
        status = 'won';
        payout = player.bet;
      } else if (playerValue === dealerValue) {
        status = 'push';
        payout = 0;
      } else {
        status = 'lost';
        payout = -player.bet;
      }
    }

    players[name] = { ...player, status, payout };
    finalMoney[name] = Math.max(0, startMoney + payout);
  }

  return {
    ...game,
    status: 'results',
    deck,
    dealerCards,
    players,
    finalMoney,
    moneyApplied: false,
    autoStartAt: Date.now() + RESULTS_DISPLAY_MS,
  };
}

// ─── Apply results (only one client executes this) ───────────────────

export async function applyMoneyIfNeeded(game: GameState) {
  if (!game.finalMoney || game.moneyApplied) return;

  let shouldApply = false;
  await runTransaction(ref(db, 'game/moneyApplied'), (val: boolean | null) => {
    if (val === true) return val; // Already applied
    shouldApply = true;
    return true;
  });

  if (!shouldApply) return;

  const updates: Record<string, number> = {};
  for (const [name, money] of Object.entries(game.finalMoney)) {
    updates[`players/${name}/money`] = money as number;
  }

  if (Object.keys(updates).length > 0) {
    await update(ref(db), updates);
  }
}

// ─── Auto-restart ────────────────────────────────────────────────────

export async function triggerAutoRestart(onlinePlayers: PlayerName[]) {
  let transitioned = false;
  await runTransaction(ref(db, 'game/status'), (status: string | null) => {
    if (status !== 'results') return status;
    transitioned = true;
    return 'restarting';
  });

  if (!transitioned) return;

  if (onlinePlayers.length > 0) {
    await startBettingPhase(onlinePlayers);
  } else {
    await set(ref(db, 'game/status'), 'waiting');
  }
}

// ─── Admin ───────────────────────────────────────────────────────────

export async function adminSetMoney(playerName: PlayerName, amount: number, mode: 'add' | 'set') {
  if (mode === 'set') {
    await set(ref(db, `players/${playerName}/money`), Math.max(0, amount));
  } else {
    await runTransaction(ref(db, `players/${playerName}/money`), (current: number | null) => {
      return Math.max(0, (current ?? INITIAL_MONEY) + amount);
    });
  }
}

// ─── Auto-stand offline players ──────────────────────────────────────

export async function autoStandOfflinePlayers(onlinePlayers: PlayerName[]) {
  await runTransaction(ref(db, 'game'), (game: GameState | null) => {
    if (!game || game.status !== 'playing') return game;

    let changed = false;
    const players = { ...game.players };

    for (const name of Object.keys(players) as PlayerName[]) {
      const p = players[name];
      if (!p || p.status !== 'playing') continue;
      if (!onlinePlayers.includes(name)) {
        players[name] = { ...p, status: 'standing' };
        changed = true;
      }
    }

    if (!changed) return game;
    return checkAllDone({ ...game, players });
  });
}
