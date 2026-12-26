import phrases from "../private/data/general-compliments.json";
import lyric from "../private/data/lyrical-fragments.json";
import kafka from "../private/data/kafka-quotes.json";
import dostoevsky from "../private/data/dostoevsky-quotes.json";
export const words = [
  ...phrases,
  ...lyric.recording,
  ...lyric.original,
  ...[...kafka, ...dostoevsky].map(
    (q) => q.text + " — " + q.author.split(" ")[1],
  ),
];
