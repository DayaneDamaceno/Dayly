import type { ReactNode } from 'react';

const I = ({ children, size = 20, stroke = 'currentColor', fill = 'none', w = 2 }: { children: ReactNode; size?: number; stroke?: string; fill?: string; w?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
type P = { size?: number; stroke?: string };

export const IHome = (p: P) => <I {...p}><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></I>;
export const ITreino = (p: P) => <I {...p}><path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" /></I>;
export const ICardio = (p: P) => <I {...p}><path d="M3 12h4l2-5 4 10 2-5h6" /></I>;
export const IComida = (p: P) => <I {...p}><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10" /><path d="M17 3c-2 0-3 2-3 6s1 5 3 5v7" /></I>;
export const IProg = (p: P) => <I {...p}><path d="M4 19h16" /><path d="M5 15l4-4 4 3 6-7" /></I>;
export const IGear = (p: P) => <I {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></I>;
export const IPlay = ({ size = 18 }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>;
export const ICheck = (p: P) => <I {...p} w={2.4}><path d="M5 12l5 5 9-10" /></I>;
export const IClose = (p: P) => <I {...p} w={2.4}><path d="M6 6l12 12M18 6L6 18" /></I>;
export const ISwap = (p: P) => <I {...p}><path d="M4 8h13l-3-3" /><path d="M20 16H7l3 3" /></I>;
export const IVideo = (p: P) => <I {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9l5 3-5 3z" /></I>;
export const IInfo = (p: P) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></I>;
export const IArrow = (p: P) => <I {...p} w={2.4}><path d="M5 12h14M13 6l6 6-6 6" /></I>;
export const ICal = (p: P) => <I {...p}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></I>;
export const ISearch = (p: P) => <I {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></I>;
export const IShare = (p: P) => <I {...p}><path d="M12 3v12M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></I>;
export const IMinus = (p: P) => <I {...p} w={2.4}><path d="M6 12h12" /></I>;
export const IPlus = (p: P) => <I {...p} w={2.4}><path d="M12 6v12M6 12h12" /></I>;
export const ITrash = (p: P) => <I {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></I>;
export const IStar = (p: P) => <I {...p}><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" /></I>;
export const IRepeat = (p: P) => <I {...p}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></I>;
export const ICloud = (p: P) => <I {...p}><path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z" /></I>;
export const IBell = (p: P) => <I {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></I>;
export const ITarget = (p: P) => <I {...p}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></I>;
export const IData = (p: P) => <I {...p}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" /></I>;
export const IChevron = (p: P & { left?: boolean }) => <I {...p}><path d={p.left ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} /></I>;
export const IDrop = ({ size = 16, fill = '#2F80ED' }: { size?: number; fill?: string }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} aria-hidden="true"><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" /></svg>;
