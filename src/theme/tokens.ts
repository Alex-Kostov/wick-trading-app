export type Tokens = {
  bg: string;
  surface: string;
  raised: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  onAccent: string;
  up: string;
  onUp: string;
  down: string;
  onDown: string;
};

export type ColorName = keyof Tokens;
export type Scheme = 'dark' | 'light';

export const TOKENS: Record<Scheme, Tokens> = {
  dark: {
    bg: '#0C1214',
    surface: '#151E21',
    raised: '#202C30',
    line: '#27343A',
    text: '#EEF3F2',
    muted: '#97A7AA',
    accent: '#FFB938',
    accentText: '#FFC65C',
    onAccent: '#1B1200',
    up: '#4FD1A5',
    onUp: '#06231A',
    down: '#FF7A6B',
    onDown: '#2B0905',
  },
  light: {
    bg: '#F4F6F5',
    surface: '#FFFFFF',
    raised: '#E6ECEA',
    line: '#D5DEDB',
    text: '#10191B',
    muted: '#526063',
    accent: '#FFB938',
    accentText: '#8A4F00',
    onAccent: '#1B1200',
    up: '#08775A',
    onUp: '#FFFFFF',
    down: '#C0321E',
    onDown: '#FFFFFF',
  },
};

/** Side padding of every screen. */
export const GUTTER = 20;

/** Text follows the system size up to this much. */
export const MAX_FONT_SCALE = 1.3;

export const tone = (value: number): 'up' | 'down' => (value >= 0 ? 'up' : 'down');
export const sideTone = (side: 'buy' | 'sell'): 'up' | 'down' => (side === 'buy' ? 'up' : 'down');
export const onSideTone = (side: 'buy' | 'sell'): 'onUp' | 'onDown' => (side === 'buy' ? 'onUp' : 'onDown');
