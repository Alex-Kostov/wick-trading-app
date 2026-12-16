import Svg, { Path } from 'react-native-svg';

/** Outlines on a 24 x 24 grid, from the prototype. */
export const ICONS = {
  markets: 'M3 17l5-6 4 3 4-8 5 4',
  portfolio: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M16.5 16.5 21 21',
  star: 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  theme: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0',
  themeHalf: 'M12 3.5a8.5 8.5 0 0 1 0 17z',
  line: 'M3 17l5-6 4 3 4-8 5 4',
  candles: 'M8 3v4M8 16v5M5 7h6v9H5zM17 5v5M17 17v3M14 10h6v7h-6z',
  delete: 'M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5',
} as const;

type Props = {
  name: keyof typeof ICONS;
  color: string;
  size?: number;
  stroke?: number;
  /** Fills the outline as well. */
  filled?: boolean;
};

/** Decorative. The button around it carries the label. */
export function Icon({ name, color, size = 24, stroke = 1.8, filled = false }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path
        d={ICONS[name]}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={filled ? color : 'none'}
      />
      {name === 'theme' && <Path d={ICONS.themeHalf} fill={color} />}
    </Svg>
  );
}
