// 対局のルール。仕様書「麻雀ルール」に合わせる。
// ここに書いていない項目は @kobalab/majiang-core の標準のまま
// (赤ドラ各色1枚、25000点持ち、一発・裏ドラ・槓ドラあり、流し満貫あり、ノーテン罰符あり、喰い替えなし、0点未満で終了)。
import { rule, type Rule } from '@kobalab/majiang-core';

export type MatchLength = 'tonpu' | 'hanchan';

export function matchRule(length: MatchLength = 'tonpu'): Rule {
  return rule({
    場数: length === 'tonpu' ? 1 : 2, // 東風戦 / 半荘
    途中流局あり: false,
    最大同時和了数: 3, // 同時ロンは3人でも全員有効
  });
}
