const MAX_SUMMARY_LENGTH = 220;

// Text that feeds add at the end of the summary and is not part of the news
const FEED_LEFTOVERS = [
  /\s*\[\s*(…|\.\.\.)\s*\]\s*$/,
  /\s*The post .+ appeared first on .+$/i,
  /\s+(continue reading|read more|leia mais)\b.{0,40}$/i,
];

// The end of a sentence is . ! or ? before a space, but not after a single
// capital letter, so "U.S. government" is not split in two
const SENTENCE_END = /(?<!(?:^|[^\p{L}])\p{Lu})[.!?]+["”')\]]*(?=\s|$)/gu;

const cleanSummary = (text, title) => {
  if (!text) {
    return "";
  }

  let summary = text.trim();

  if (title && summary.endsWith(title)) {
    summary = summary.slice(0, -title.length);
  }

  summary = summary.replace(/\s+/g, " ").trim();

  for (const leftover of FEED_LEFTOVERS) {
    summary = summary.replace(leftover, "").trim();
  }
  return summary;
};

const splitSentences = (text) => {
  const sentences = [];
  let start = 0;

  for (const match of text.matchAll(SENTENCE_END)) {
    const end = match.index + match[0].length;
    sentences.push(text.slice(start, end).trim());
    start = end;
  }

  const rest = text.slice(start).trim();
  if (rest) {
    sentences.push(rest);
  }
  return sentences;
};

// Used only when the first sentence alone is longer than the limit
const cutAtWord = (text, maxLength) => {
  const cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const words = lastSpace > cut.length * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${words.replace(/[\s,;:–—-]+$/, "")}…`;
};

// Keeps whole sentences, as many as fit in the limit
const summarize = (text, maxLength = MAX_SUMMARY_LENGTH) => {
  if (!text) {
    return "";
  }

  const sentences = splitSentences(text);

  // An ellipsis at the end means the feed cut the sentence in the middle
  if (sentences.length > 1 && /(…|\.\.\.)$/.test(sentences.at(-1))) {
    sentences.pop();
  }

  let summary = "";
  for (const sentence of sentences) {
    const next = summary ? `${summary} ${sentence}` : sentence;
    if (next.length > maxLength) {
      break;
    }
    summary = next;
  }

  return summary || cutAtWord(sentences[0], maxLength);
};

const makeSummary = (text, title) => summarize(cleanSummary(text, title));

module.exports = { MAX_SUMMARY_LENGTH, cleanSummary, summarize, makeSummary };
