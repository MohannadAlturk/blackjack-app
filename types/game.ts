export type PlayerName = 'Abdul' | 'Mohannad' | 'Ahmed';
export const PLAYER_NAMES: PlayerName[] = ['Abdul', 'Mohannad', 'Ahmed'];

export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface Card {
  suit: Suit;
  rank: Rank;
  faceDown?: boolean;
}

export type PlayerRoundStatus =
  | 'betting'
  | 'playing'
  | 'standing'
  | 'bust'
  | 'blackjack'
  | 'doubled'
  | 'won'
  | 'lost'
  | 'push'
  | 'skipped';

export type GameStatus = 'waiting' | 'betting' | 'playing' | 'dealer' | 'results';

export interface PlayerRoundData {
  cards: Card[];
  bet: number;
  betPlaced: boolean;
  status: PlayerRoundStatus;
  payout?: number;
}

export interface GameState {
  status: GameStatus;
  round: number;
  deck: Card[];
  dealerCards: Card[];
  players: Partial<Record<PlayerName, PlayerRoundData>>;
  bettingEndsAt?: number;
  dealerRunning?: boolean;
  autoStartAt?: number;
  startingMoney?: Partial<Record<PlayerName, number>>;
  finalMoney?: Partial<Record<PlayerName, number>>;
  moneyApplied?: boolean;
}

export interface PlayerData {
  money: number;
  online: boolean;
  lastSeen: number;
}

export type PlayersData = Record<PlayerName, PlayerData>;
