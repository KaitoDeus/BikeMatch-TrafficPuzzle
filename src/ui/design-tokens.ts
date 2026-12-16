import type { BikeColor } from '../core/types.ts';

export interface ColorPair {
  fill: string;
  stroke: string;
  label: string;
  arrowFill: string;
}

/**
 * High-contrast signal colors for matchable bike objects.
 * Paired with dark asphalt board (#2D333B) for immediate figure-ground separation.
 */
export const BIKE_PALETTE: Record<BikeColor, ColorPair> = {
  red: { fill: '#E63946', stroke: '#991B1B', label: 'Đỏ', arrowFill: '#FFFFFF' },
  blue: { fill: '#2563EB', stroke: '#1E40AF', label: 'Xanh dương', arrowFill: '#FFFFFF' },
  green: { fill: '#10B981', stroke: '#065F46', label: 'Xanh lá', arrowFill: '#FFFFFF' },
  yellow: { fill: '#F59E0B', stroke: '#92400E', label: 'Vàng', arrowFill: '#1E293B' },
  purple: { fill: '#8B5CF6', stroke: '#5B21B6', label: 'Tím', arrowFill: '#FFFFFF' },
  orange: { fill: '#F97316', stroke: '#9A3412', label: 'Cam', arrowFill: '#FFFFFF' },
};

export const SURFACE_TOKENS = {
  paperBg: '#F3F1EC',
  paperGrid: '#E5E1D6',
  cardSurface: '#FFFFFF',
  asphaltBase: '#2D333B',
  asphaltCell: '#373E47',
  asphaltLane: '#525B66',
  dockTray: '#E2DFD7',
  dockSlot: '#F8F7F4',
  inkPrimary: '#182230',
  inkMuted: '#5B6778',
} as const;
