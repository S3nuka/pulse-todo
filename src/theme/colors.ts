export interface ThemePalette {
  mode: 'light' | 'dark';
  bgApp: string;
  bgSurface: string;
  bgSurfaceLow: string;
  bgSurface2: string;
  bgSurface3: string;
  bgDock: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  accentSoftTint: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  backdrop: string;
}

export const LIGHT_THEME: ThemePalette = {
  mode: 'light',
  bgApp: '#fff8f4',
  bgSurface: '#ffffff',
  bgSurfaceLow: '#fbf2eb',
  bgSurface2: '#f5ece5',
  bgSurface3: '#ece1d3',
  bgDock: 'rgba(245, 236, 229, 0.96)',
  border: '#e8e1d8',
  borderStrong: '#d5ccc0',
  textPrimary: '#1f1b17',
  textSecondary: '#6b6359',
  textMuted: '#9e9488',
  accent: '#4a755b',
  accentStrong: '#325c44',
  accentSoft: '#beeece',
  accentSoftTint: 'rgba(74, 117, 91, 0.14)',
  danger: '#c65d4d',
  dangerSoft: 'rgba(198, 93, 77, 0.13)',
  warning: '#b57724',
  warningSoft: '#ffddb8',
  success: '#325c44',
  successSoft: 'rgba(190, 238, 206, 0.6)',
  backdrop: 'rgba(24, 20, 17, 0.44)',
};

export const DARK_THEME: ThemePalette = {
  mode: 'dark',
  bgApp: '#191614',
  bgSurface: '#23201c',
  bgSurfaceLow: '#1f1c19',
  bgSurface2: '#2c2823',
  bgSurface3: '#36312b',
  bgDock: 'rgba(44, 40, 35, 0.96)',
  border: 'rgba(235, 227, 213, 0.11)',
  borderStrong: 'rgba(235, 227, 213, 0.22)',
  textPrimary: '#f5efe7',
  textSecondary: '#afa69a',
  textMuted: '#7b7267',
  accent: '#7ea98d',
  accentStrong: '#679477',
  accentSoft: 'rgba(126, 169, 141, 0.2)',
  accentSoftTint: 'rgba(126, 169, 141, 0.16)',
  danger: '#e08273',
  dangerSoft: 'rgba(224, 130, 115, 0.16)',
  warning: '#e0a558',
  warningSoft: 'rgba(224, 165, 88, 0.17)',
  success: '#7ea98d',
  successSoft: 'rgba(126, 169, 141, 0.18)',
  backdrop: 'rgba(0, 0, 0, 0.6)',
};

export function getThemePalette(theme: 'light' | 'dark'): ThemePalette {
  return theme === 'dark' ? DARK_THEME : LIGHT_THEME;
}
