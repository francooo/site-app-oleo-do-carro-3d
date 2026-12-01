// Mesmas cores da versão web (app/globals.css): fundo escuro, âmbar e cobre.
export const colors = {
  background: "#11100f",
  surfaceLowest: "#0b0a09",
  surfaceLow: "#1a1816",
  surface: "#262321",
  surfaceVariant: "#3a3531",
  foreground: "#e8d8bd",
  foregroundStrong: "#fbf6ee",
  foregroundMuted: "#b3a48d",
  copper: "#c47a2c",
  accent: "#f0a64a",
  accentActive: "#d98f33",
  accentForeground: "#1a1209",
  border: "#4a3a2b",
  success: "#4ade80",
  successSoft: "#0f2a18",
  warning: "#f0a64a",
  warningSoft: "#2e1f0c",
  error: "#f87171",
  errorSoft: "#3a1212",
  neutral: "#a8a29e",
  neutralSoft: "#292524",
} as const;

export const radius = { card: 20, pill: 999, field: 14 } as const;

export const STATUS_COLORS = {
  em_dia: { fg: colors.success, bg: colors.successSoft },
  verificar: { fg: colors.warning, bg: colors.warningSoft },
  atencao: { fg: colors.error, bg: colors.errorSoft },
  nao_informado: { fg: colors.neutral, bg: colors.neutralSoft },
} as const;
