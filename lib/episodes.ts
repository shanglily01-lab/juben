export type Episode = {
  index: number;
  title: string;
  /** 含标题的 markdown，可直接交给 Reader */
  body: string;
};

/** 按二级标题（##）拆集；没有标题时整篇算一集。 */
export function splitEpisodes(markdown: string): Episode[] {
  const text = markdown.replace(/\r\n/g, "\n").trim();
  if (!text) return [{ index: 1, title: "正文", body: "" }];

  const matches = [...text.matchAll(/^##\s+(.+)$/gm)];
  if (matches.length === 0) {
    return [{ index: 1, title: "全文", body: text }];
  }

  const episodes: Episode[] = [];
  const firstAt = matches[0].index ?? 0;
  const before = text.slice(0, firstAt).trim();
  if (before) {
    episodes.push({ index: 1, title: "开篇", body: before });
  }

  for (let i = 0; i < matches.length; i += 1) {
    const title = matches[i][1].trim() || `第 ${episodes.length + 1} 集`;
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const section = text.slice(start, end).trim();
    episodes.push({
      index: episodes.length + 1,
      title,
      body: `## ${title}\n\n${section}`,
    });
  }

  return episodes;
}

export function clampEpisode(ep: number, total: number) {
  if (!Number.isFinite(ep) || total <= 0) return 1;
  return Math.min(Math.max(Math.trunc(ep), 1), total);
}

/** 标题里的「第16集 / 第16章」。没有这种编号就返回空。 */
export function chapterNumber(title: string) {
  const match = title.match(/第\s*(\d+)\s*[集章回]/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** 正文用「第N集」编号时，总数跟标题走，不把开头的书名简介算成一章。 */
export function readingTotal(episodes: Episode[]) {
  const numbers = episodes
    .map((episode) => chapterNumber(episode.title))
    .filter((value): value is number => value != null);
  if (numbers.length > 0 && numbers.length >= episodes.length - 1) return Math.max(...numbers);
  return Math.max(1, episodes.length);
}

/** 地址里的 ep 优先对准标题编号。第16集就是第16集，不因为前面多了开篇而错位。 */
export function resolveEpisode(episodes: Episode[], requested: number) {
  if (episodes.length === 0) return { index: 1, title: "正文", body: "" };
  const number = Number.isFinite(requested) ? Math.trunc(requested) : 1;
  const matched = episodes.find((episode) => chapterNumber(episode.title) === number);
  if (matched) return matched;
  return episodes[clampEpisode(number, episodes.length) - 1];
}

export function episodeQuery(episode: Episode) {
  return chapterNumber(episode.title) ?? episode.index;
}

/** 上一集 / 下一集只在有编号的章节之间走，跳过开头重复的书名简介。 */
export function adjacentEpisode(episodes: Episode[], current: Episode, delta: -1 | 1) {
  const index = episodes.findIndex((episode) => episode.index === current.index);
  if (chapterNumber(current.title) != null) {
    for (let cursor = index + delta; cursor >= 0 && cursor < episodes.length; cursor += delta) {
      if (chapterNumber(episodes[cursor].title) != null) return episodes[cursor];
    }
    return undefined;
  }
  return episodes[index + delta];
}
