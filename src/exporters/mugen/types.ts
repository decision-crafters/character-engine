import type { RGB } from './png.ts';
import type { SffSprite } from './sff.ts';

export type Box = [number, number, number, number];
export interface Cel {
  group: number;
  image: number;
  ticks: number;
  hurt: Box[];
  hit: Box[];
}
export interface Move {
  id: number;
  name: string;
  button: string;
  damage: number;
  cancelFrom?: number[];
  special?: boolean;
  low?: boolean;
  knockback?: number;
  dash?: number;
  launch?: { tick: number; x: number; y: number; gravity: number };
  shot?: { tick: number; action: number; speed: number; x?: number; y: number };
}
export interface Fighter {
  id: string;
  display: string;
  author: string;
  scale: number;
  sprites: SffSprite[];
  throwAnchors?: Record<string, import('./standard.ts').Anchors>;
  palette: RGB[];
  actions: Map<number, Cel[]>;
  moves: Move[];
  trail?: [number, number, number];
  audio?: import('../../audio/index.ts').FighterAudio;
  sounds?: { hit: Buffer; guard: Buffer };
}
