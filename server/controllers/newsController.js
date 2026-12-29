const db = require('../config/db');
const { apiSuccess } = require('../utils/helpers');
const liveNewsService = require('../services/liveNewsService');

/**
 * Get News Articles & Video News
 * GET /api/news
 */
const getNewsArticles = async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const live = await liveNewsService.getLiveNews({ forceRefresh });

    if (live.isLive && (live.articles.length > 0 || live.videos.length > 0)) {
      return apiSuccess(res, 'Live market news retrieved', {
        articles: live.articles,
        videos: live.videos,
        isLive: true,
        lastUpdated: live.lastUpdated
      });
    }

    // Fallback to DB or in-memory demo store when offline
    let articles = [];
    if (db.isMySQLConnected()) {
      articles = await db.query('SELECT * FROM news_articles ORDER BY published_at DESC LIMIT 20');
    } else {
      const store = db.getFallbackStore();
      articles = [...store.news_articles].sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
    }
    return apiSuccess(res, 'Fallback news articles retrieved', {
      articles,
      videos: [],
      isLive: false,
      lastUpdated: new Date().toISOString()
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get Announcements
 * GET /api/news/announcements
 */
const getAnnouncements = async (req, res, next) => {
  try {
    let announcements = [];
    if (db.isMySQLConnected()) {
      announcements = await db.query('SELECT * FROM announcements WHERE is_active = TRUE ORDER BY priority ASC, created_at DESC');
    } else {
      const store = db.getFallbackStore();
      announcements = store.announcements.filter(a => a.is_active);
    }
    return apiSuccess(res, 'Announcements retrieved', { announcements });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getNewsArticles,
  getAnnouncements
};
