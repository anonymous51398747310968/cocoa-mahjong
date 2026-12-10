import type { Chapter } from '../script';
import { adv1 } from './adv1';
import { adv2 } from './adv2';
import { adv3 } from './adv3';
import { adv4 } from './adv4';
import { adv5 } from './adv5';
import { chapter1 } from './chapter1';
import { chapter2 } from './chapter2';
import { chapter3 } from './chapter3';
import { chapter4 } from './chapter4';
import { chapter5 } from './chapter5';
import { chapter6 } from './chapter6';
import { chapter7 } from './chapter7';
import { chapter8 } from './chapter8';
import { chapter9 } from './chapter9';
import { epilogue } from './epilogue';
import { opening } from './opening';

export const CHAPTERS: Chapter[] = [
  opening, chapter1, chapter2, chapter3, chapter4, chapter5, chapter6, chapter7, chapter8, chapter9, epilogue,
  adv1, adv2, adv3, adv4, adv5,
];

/** まだ作っていない章。章セレクトに「準備中」として並べる */
export const COMING: string[] = [];
