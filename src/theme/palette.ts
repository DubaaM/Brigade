export type ColorScheme = 'light' | 'dark';

export type ThemeColors = {
  gradient: readonly [string, string];
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentSurface: string;
  onPrimary: string;
  disabledSurface: string;
  disabledText: string;
  input: string;
  badge: string;
  error: string;
  success: string;
  successSurface: string;
  successBorder: string;
  successFill: string;
  destructive: string;
  destructiveSurface: string;
  destructiveBorder: string;
  destructiveFill: string;
};

const successFill = '#245F3B';
const destructiveFill = '#A02E3C';

export const palettes: Record<ColorScheme, ThemeColors> = {
  light: {
    gradient: ['#F7F7F7', '#E9E9E9'],
    surface: 'rgba(255,255,255,0.94)',
    border: '#D0D0D0',
    text: '#1C1C1C',
    muted: '#565656',
    accent: '#1C1C1C',
    accentSurface: '#F0F0F0',
    onPrimary: '#FFFFFF',
    disabledSurface: '#E2E2E2',
    disabledText: '#5D5D5D',
    input: '#FFFFFF',
    badge: '#F0F0F0',
    error: '#565656',
    success: '#245F3B',
    successSurface: '#E8F4EA',
    successBorder: '#95BA9C',
    successFill,
    destructive: '#A02E3C',
    destructiveSurface: '#FCEAED',
    destructiveBorder: '#D7A6AA',
    destructiveFill,
  },
  dark: {
    gradient: ['#202020', '#111111'],
    surface: 'rgba(38,38,38,0.94)',
    border: '#606060',
    text: '#F6F6F6',
    muted: '#CCCCCC',
    accent: '#F6F6F6',
    accentSurface: '#393939',
    onPrimary: '#FFFFFF',
    disabledSurface: '#444444',
    disabledText: '#D7D7D7',
    input: '#303030',
    badge: '#3B3B3B',
    error: '#CCCCCC',
    success: '#A3D8AE',
    successSurface: '#1B3525',
    successBorder: '#5D8768',
    successFill,
    destructive: '#FFAEB2',
    destructiveSurface: '#46292C',
    destructiveBorder: '#A96B71',
    destructiveFill,
  },
};
