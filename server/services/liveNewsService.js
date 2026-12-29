/**
 * Live Market News & Video News Service
 * Aggregates real-time Indian & global market RSS feeds and YouTube video feeds
 * with in-memory caching (5-minute TTL) and graceful fallback.
 */

const crypto = require('crypto');

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FETCH_TIMEOUT_MS = 8000;

let cachedData = null;
let cacheTimestamp = 0;
let lastSuccessfulVideos = [];

const ARTICLE_FEEDS = [
  {
    url: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms',
    sourceName: 'Economic Times Markets',
    category: 'Markets'
  },
  {
    url: 'https://www.livemint.com/rss/markets',
    sourceName: 'Mint Markets',
    category: 'Market Pulse'
  },
  {
    url: 'https://news.google.com/rss/search?q=Indian+stock+market+Nifty+Sensex&hl=en-IN&gl=IN&ceid=IN:en',
    sourceName: 'Google News India',
    category: 'NSE / BSE'
  }
];

const VIDEO_FEEDS = [
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCXbKJML9pVclFHLFzpvBgWw',
    sourceName: 'Markets by Zerodha',
    category: 'Market Analysis'
  },
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UChftTVI0QJmyXkajQYt2tiQ',
    sourceName: 'Moneycontrol',
    category: 'Market News'
  },
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCI_mwTKUhicNzFrhm33MzBQ',
    sourceName: 'ET NOW',
    category: 'Market News'
  },
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCkXopQ3ubd-rnXnStZqCl2w',
    sourceName: 'Zee Business',
    category: 'Market News'
  },
  {
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCmRbHAgG2k2vDUvb3xsEunQ',
    sourceName: 'CNBC-TV18',
    category: 'Market News'
  }
];

const MARKET_KEYWORDS = [
  'stock', 'stocks', 'share', 'shares', 'market', 'markets', 'nifty', 'sensex',
  'bank nifty', 'banknifty', 'nse', 'bse', 'sebi', 'rbi', 'ipo', 'equity',
  'dalal street', 'trading', 'trader', 'invest', 'investing', 'investment',
  'portfolio', 'mutual fund', 'mutual', 'f&o', 'futures', 'options', 'mcx', 'commodity',
  'gold', 'silver', 'crude', 'oil', 'gas', 'rupee', 'dollar', 'forex', 'gdp', 'inflation',
  'repo', 'interest rate', 'rate cut', 'earnings', 'profit', 'revenue', 'dividend', 'bonus',
  'split', 'fii', 'dii', 'broker', 'demat', 'finance', 'financial', 'economy', 'economic',
  'fed', 'nasdaq', 'dow', 'wall street', 'bull', 'bear', 'fd ', 'bank', 'banking', 'credit',
  'loan', 'emi', 'tax', 'gst', 'budget', 'pharma', 'it sector', 'tech', 'startup', 'auto',
  'ev ', 'steel', 'energy', 'solar', 'power', 'infra', 'realty', 'real estate', 'tata',
  'reliance', 'hdfc', 'infosys', 'tcs', 'icici', 'sbi', 'zerodha', 'oyo', 'adani', 'midcap',
  'smallcap', 'largecap', 'multibagger', 'etf', 'sip', 'wealth', 'billion', 'crore', 'lakh',
  'business', 'company', 'ceo', 'listing', 'bond', 'yield', 'tariff', 'trade', 'export', 'import'
];

const EXCLUDED_KEYWORDS = [
  'luigi', 'mangione', 'sentencing', 'court live', 'murder', 'homicide',
  'bollywood', 'actor', 'actress', 'alcohol', 'cricket', 'ipl', 'big boss',
  'horoscope', 'astrology', 'recipe', 'weather forecast',
  'epstein', 'trump', 'yogi', 'janata darbar', 'murmu', 'impeachment',
  'drug bust', 'gunshots', 'white house', 'senate', 'bjp', 'parliament',
  'house of lords', 'jd vance', 'sara duterte'
];

const isMarketRelevant = (title = '') => {
  const text = String(title).toLowerCase();
  if (EXCLUDED_KEYWORDS.some((kw) => text.includes(kw))) {
    return false;
  }
  return MARKET_KEYWORDS.some((kw) => text.includes(kw));
};

const decodeEntities = (str = '') =>
  String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ');

const stripHtml = (str = '') =>
  decodeEntities(str)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const extractTag = (block, tagName) => {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
};

const extractAttr = (block, tagName, attrName) => {
  const regex = new RegExp(`<${tagName}[^>]*\\s${attrName}=["']([^"']+)["'][^>]*\\/?>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
};

const parseRssArticles = (xml, feedMeta) => {
  const items = [];
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  for (const rawItem of itemMatches.slice(0, 15)) {
    const rawTitle = stripHtml(extractTag(rawItem, 'title'));
    const link = decodeEntities(extractTag(rawItem, 'link')) || extractAttr(rawItem, 'link', 'href');
    const rawDesc = stripHtml(extractTag(rawItem, 'description') || extractTag(rawItem, 'content:encoded'));
    const pubDate = extractTag(rawItem, 'pubDate') || extractTag(rawItem, 'dc:date');
    const sourceTag = stripHtml(extractTag(rawItem, 'source'));
    const enclosureUrl = extractAttr(rawItem, 'enclosure', 'url') || extractAttr(rawItem, 'media:content', 'url');

    if (!rawTitle || !link) continue;

    // Google News titles often end with " - Source Name"
    let title = rawTitle;
    let sourceName = sourceTag || feedMeta.sourceName;
    if (!sourceTag && feedMeta.sourceName === 'Google News India' && rawTitle.includes(' - ')) {
      const idx = rawTitle.lastIndexOf(' - ');
      title = rawTitle.slice(0, idx).trim();
      sourceName = rawTitle.slice(idx + 3).trim() || sourceName;
    }

    const parsedDate = pubDate ? new Date(pubDate) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();

    items.push({
      id: `art-${crypto.createHash('sha1').update(link).digest('hex').slice(0, 16)}`,
      media_type: 'article',
      title,
      summary: rawDesc ? rawDesc.slice(0, 260) + (rawDesc.length > 260 ? '...' : '') : title,
      content: rawDesc || title,
      source_name: sourceName,
      source_url: link,
      thumbnail_url: enclosureUrl || null,
      category: feedMeta.category,
      is_demo: false,
      published_at: publishedAt
    });
  }

  return items;
};

const parseYouTubeVideos = (xml, feedMeta) => {
  const videos = [];
  const entryMatches = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];

  for (const rawEntry of entryMatches.slice(0, 15)) {
    const videoId = stripHtml(extractTag(rawEntry, 'yt:videoId'));
    const title = stripHtml(extractTag(rawEntry, 'title'));
    const link = extractAttr(rawEntry, 'link', 'href') || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : '');
    const published = extractTag(rawEntry, 'published') || extractTag(rawEntry, 'updated');
    const description = stripHtml(extractTag(rawEntry, 'media:description'));
    const thumbnail =
      extractAttr(rawEntry, 'media:thumbnail', 'url') ||
      (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);
    const authorName = stripHtml(extractTag(rawEntry, 'name')) || feedMeta.sourceName;

    if (!videoId || !title) continue;
    if (!isMarketRelevant(title)) continue;

    const parsedDate = published ? new Date(published) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();

    videos.push({
      id: `vid-${videoId}`,
      media_type: 'video',
      video_id: videoId,
      title,
      summary: description ? description.slice(0, 220) + (description.length > 220 ? '...' : '') : `${authorName} market video update.`,
      content: description || title,
      source_name: authorName,
      source_url: link,
      embed_url: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
      thumbnail_url: thumbnail,
      category: feedMeta.category,
      is_demo: false,
      published_at: publishedAt
    });
  }

  return videos;
};

const fetchText = async (url, retries = 1) => {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/rss+xml, application/xml, text/xml, */*'
      }
    });
    if (response.ok) {
      return response.text();
    }
    if (attempt < retries && (response.status === 503 || response.status === 429)) {
      await new Promise((r) => setTimeout(r, 400));
      continue;
    }
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
};

const deduplicateByTitle = (items) => {
  const seen = new Set();
  return items.filter((item) => {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const getLiveNews = async ({ forceRefresh = false } = {}) => {
  const now = Date.now();
  if (!forceRefresh && cachedData && now - cacheTimestamp < CACHE_TTL_MS) {
    return { ...cachedData, fromCache: true };
  }

  const [articleResults, videoResults] = await Promise.all([
    Promise.allSettled(
      ARTICLE_FEEDS.map(async (feed) => {
        const xml = await fetchText(feed.url);
        return parseRssArticles(xml, feed);
      })
    ),
    Promise.allSettled(
      VIDEO_FEEDS.map(async (feed) => {
        const xml = await fetchText(feed.url);
        return parseYouTubeVideos(xml, feed);
      })
    )
  ]);

  const rawArticles = articleResults
    .filter((r) => r.status === 'fulfilled')
    .flatMap((r) => r.value);

  const rawVideos = videoResults
    .filter((r) => r.status === 'fulfilled')
    .flatMap((r) => r.value);

  const articles = deduplicateByTitle(rawArticles)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, 30);

  let videos = deduplicateByTitle(rawVideos)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, 18);

  if (videos.length >= 4) {
    lastSuccessfulVideos = videos;
  } else if (lastSuccessfulVideos.length > videos.length) {
    videos = deduplicateByTitle([...videos, ...lastSuccessfulVideos])
      .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
      .slice(0, 18);
  }

  if (articles.length > 0 || videos.length > 0) {
    cachedData = {
      articles,
      videos,
      isLive: true,
      lastUpdated: new Date().toISOString()
    };
    cacheTimestamp = now;
    return { ...cachedData, fromCache: false };
  }

  return {
    articles: [],
    videos: [],
    isLive: false,
    lastUpdated: new Date().toISOString(),
    fromCache: false
  };
};

module.exports = {
  getLiveNews
};
