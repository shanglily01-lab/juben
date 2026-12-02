const INTIMATE = /阴茎|阴户|阴唇|阴蒂|乳尖|交合|抽插|插入|吮|含住|乳房/g;
const VISUAL =
  /街|巷|庄|院|房|屋|船|亭|宫|庙|驿|铺|坊|楼|舱|帐|雨|雪|灯|马|轿|衣|袍|衫|裙|靴|簪|帕|甲|旗袍|褙子|酒|桥|江|门|窗|榻|机|绸|剑|刀|车|站|夜|昼|晨|黄昏|伞|茶|戏|台|市|城|村|山|林|海|岸|窑|仓|厨/;

export function storySentences(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .split(/(?<=[。！？\n])/)
    .map((part) => part.replace(/^#+\s*/, "").replace(/\s+/g, " ").trim())
    .filter((part) => part.length >= 8 && !part.startsWith("!"));
}

export function intimateHits(text: string) {
  return text.match(INTIMATE)?.length ?? 0;
}

/** 封面用剧情句，不拿身体清单当画面。有非情欲句时，那些句子优先。 */
export function coverMoment(content: string) {
  const sentences = storySentences(content);
  const calm = sentences.filter((sentence) => intimateHits(sentence) === 0);
  const pool = (calm.length ? calm : sentences).slice(0, 16);
  const ranked = pool
    .map((sentence, index) => ({
      sentence,
      index,
      score: (VISUAL.test(sentence) ? 4 : 0) + Math.min(sentence.length, 90) / 45,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 2)
    .sort((a, b) => a.index - b.index);
  return ranked.map((item) => item.sentence).join("");
}

export function frameFor(seed: string, frames: readonly string[]) {
  let value = 0;
  for (const char of seed) value = (value * 33 + (char.codePointAt(0) ?? 0)) >>> 0;
  return frames[value % frames.length] ?? frames[0];
}
