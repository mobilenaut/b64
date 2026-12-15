export const paperTheme = {
  colors: {
    paperBackground: '#F6F2E9',
    paperSurface: '#EFE9DC',
    paperElevated: '#FBF9F5',
    inkPrimary: '#1E1C18',
    inkSecondary: '#5A554B',
    inkMuted: '#857F73',
    borderHairline: '#DDD4C3',
    accentPrimary: '#2B2823',
    accentText: '#FAF7F0',
    successText: '#2E5A36',
    dangerText: '#8E2B23',
    disabledBg: '#E4DDD0',
    disabledText: '#9E978A',
  },
  spacing: {
    xs: 6,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
  },
  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    pill: 999,
  },
  motion: {
    fastMs: 160,
    normalMs: 240,
    stepDelayMs: 280,
  },
} as const;

export type PaperTheme = typeof paperTheme;
