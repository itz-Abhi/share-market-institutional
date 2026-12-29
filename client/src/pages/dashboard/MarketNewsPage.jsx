import React, { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  Newspaper, ExternalLink, Clock, Play, Video,
  RefreshCw, Search, Radio, X
} from 'lucide-react';

const formatRelativeTime = (isoDate) => {
  if (!isoDate) return '';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

export const MarketNewsPage = () => {
  const [articles, setArticles] = useState([]);
  const [videos, setVideos] = useState([]);
  const [isLive, setIsLive] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'articles' | 'videos'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVideo, setActiveVideo] = useState(null);

  const { addToast } = useToast();

  useEffect(() => {
    fetchNews(false);
  }, []);

  const fetchNews = async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const res = await api.get(forceRefresh ? '/news?refresh=true' : '/news');
      if (res.success && res.data) {
        setArticles(res.data.articles || []);
        setVideos(res.data.videos || []);
        setIsLive(Boolean(res.data.isLive));
        setLastUpdated(res.data.lastUpdated || new Date().toISOString());
      }
    } catch (err) {
      addToast(err.message || 'Error loading market news', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const categories = useMemo(() => {
    const cats = new Set(['All']);
    articles.forEach((a) => a.category && cats.add(a.category));
    videos.forEach((v) => v.category && cats.add(v.category));
    return Array.from(cats);
  }, [articles, videos]);

  const filterItem = (item) => {
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    if (!matchesCat) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.summary || '').toLowerCase().includes(q) ||
      (item.source_name || '').toLowerCase().includes(q)
    );
  };

  const filteredVideos = useMemo(() => videos.filter(filterItem), [videos, selectedCategory, searchQuery]);
  const filteredArticles = useMemo(() => articles.filter(filterItem), [articles, selectedCategory, searchQuery]);

  const showVideos = activeTab === 'all' || activeTab === 'videos';
  const showArticles = activeTab === 'all' || activeTab === 'articles';

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Newspaper className="w-6 h-6 text-finblue-600" />
            <h1 className="text-2xl font-extrabold text-navy-950">Market Pulse & Research Briefs</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time Indian market news, NSE/BSE updates, and live video briefings from trusted financial desks.
            {lastUpdated && ` Updated ${formatRelativeTime(lastUpdated)}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchNews(true)}
          disabled={refreshing || loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-navy-950 hover:bg-slate-50 active:scale-95 transition-all disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh Feed'}
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start">
          {[
            { id: 'all', label: 'All' },
            { id: 'articles', label: 'Articles' },
            { id: 'videos', label: 'Video News', icon: Video }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  active
                    ? 'bg-white text-navy-950 shadow-sm'
                    : 'text-slate-600 hover:text-navy-950'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5 text-rose-600" />}
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search news, Nifty, Sensex, sector..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-navy-950 placeholder:text-slate-400 focus:outline-none focus:border-finblue-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Video News Section */}
          {showVideos && filteredVideos.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-navy-950 flex items-center gap-2 uppercase tracking-wide">
                  <Video className="w-4 h-4 text-rose-600" />
                  Live Video News
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredVideos.map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => setActiveVideo(vid)}
                    className="group text-left bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:border-slate-300 hover:shadow-md transition-all flex flex-col"
                  >
                    <div className="relative aspect-video bg-slate-900 overflow-hidden">
                      {vid.thumbnail_url && (
                        <img
                          src={vid.thumbnail_url}
                          alt={vid.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-navy-950/25 group-hover:bg-navy-950/40 transition-colors flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-bold">
                        {vid.source_name}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                      <h3 className="text-sm font-bold text-navy-950 leading-snug line-clamp-2 group-hover:text-finblue-600 transition-colors">
                        {vid.title}
                      </h3>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(vid.published_at)}
                        </span>
                        <span className="font-semibold text-rose-600">Watch Now</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* News Articles Section */}
          {showArticles && (
            <section className="space-y-4">
              {activeTab === 'all' && filteredArticles.length > 0 && (
                <h2 className="text-sm font-extrabold text-navy-950 flex items-center gap-2 uppercase tracking-wide">
                  <Newspaper className="w-4 h-4 text-finblue-600" />
                  Latest Market Headlines
                </h2>
              )}

              {filteredArticles.length === 0 && (!showVideos || filteredVideos.length === 0) ? (
                <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center text-slate-500 text-sm">
                  No matching news articles or videos found.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredArticles.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm hover:border-slate-300 transition-all space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                          {item.category}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatRelativeTime(item.published_at)}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-bold text-navy-950 leading-snug">
                        {item.title}
                      </h3>

                      {item.summary && item.summary !== item.title && (
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {item.summary}
                        </p>
                      )}

                      <div className="pt-2.5 flex items-center justify-between gap-3 text-xs border-t border-slate-100">
                        <span className="text-slate-400">
                          Source: <strong className="text-slate-700">{item.source_name}</strong>
                          {item.is_demo ? (
                            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-semibold">
                              Demo Feed
                            </span>
                          ) : (
                            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 font-semibold">
                              Live
                            </span>
                          )}
                        </span>

                        {item.source_url && item.source_url !== '#' && (
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-finblue-600 hover:underline shrink-0"
                          >
                            Read Full Story
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'videos' && filteredVideos.length === 0 && (
            <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center text-slate-500 text-sm">
              No matching video news found.
            </div>
          )}
        </div>
      )}

      {/* Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wide">
                  {activeVideo.source_name} • Video Brief
                </span>
                <h3 className="text-sm font-extrabold text-navy-950 truncate">
                  {activeVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-video bg-black">
              <iframe
                src={activeVideo.embed_url}
                title={activeVideo.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>

            <div className="px-5 py-3 bg-slate-50 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Published {formatRelativeTime(activeVideo.published_at)}
              </span>
              {activeVideo.source_url && (
                <a
                  href={activeVideo.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-finblue-600 hover:underline"
                >
                  Open on YouTube
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
