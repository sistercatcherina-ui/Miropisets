import type { NoteColor } from '../storage/types';

/**
 * Мягкие цвета записок в гамме приложения. Текст на них всегда тёмно-синий —
 * хорошо читается и в светлой, и в тёмной теме (записка как бумажный листок).
 */
export const NOTE_STYLE: Record<NoteColor, { bg: string; border: string }> = {
  sky: { bg: '#dcecfc', border: '#9fc3eb' },
  blue: { bg: '#c6d8f6', border: '#86a8e0' },
  azure: { bg: '#cdeef3', border: '#86c9d6' },
  lilac: { bg: '#e5dbf7', border: '#b29ce3' },
  pink: { bg: '#fadbe8', border: '#e7a0bf' },
  fuchsia: { bg: '#f5c4e2', border: '#da78b6' },
};

export const NOTE_TEXT = '#13284a';

export const NOTE_WIDTH = 224;
export const NOTE_MIN_HEIGHT = 112;
