// 用語集。章の進行で項目が増える。

export interface Term {
  word: string;
  read: string;
  desc: string;
}

export const TERMS: Record<string, Term> = {
  pai: { word: '牌', read: 'パイ', desc: '麻雀で使う四角いコマ。全部で34種類あり、同じものが4枚ずつ、合計136枚ある。' },
  manzu: { word: '萬子', read: 'マンズ', desc: '漢数字と「萬」が書かれた牌。1から9まである。' },
  pinzu: { word: '筒子', read: 'ピンズ', desc: '丸い模様の牌。丸の数がそのまま数字で、1から9まである。' },
  souzu: { word: '索子', read: 'ソーズ', desc: '竹の模様の牌。竹の本数が数字で、1から9まである。1だけは鳥の絵。' },
  suhai: { word: '数牌', read: 'シューパイ', desc: 'マンズ、ピンズ、ソーズをまとめた呼び名。1から9の数字がある牌。' },
  jihai: { word: '字牌', read: 'ジハイ', desc: '漢字が1文字だけ書かれた牌。数字はない。東・南・西・北と、白・發・中の7種類。' },
  kazehai: { word: '風牌', read: 'カゼハイ', desc: '字牌のうち、東(トン)・南(ナン)・西(シャー)・北(ペー)の4種類。' },
  sangenpai: { word: '三元牌', read: 'サンゲンパイ', desc: '字牌のうち、白(ハク)・發(ハツ)・中(チュン)の3種類。' },
  yomi: { word: '数字の読み方', read: 'イー・リャン・サン…', desc: '1イー、2リャン、3サン、4スー、5ウー、6ロー、7チー、8パー、9キュー。「3のマンズ」は「サンマン」と読む。' },
};
