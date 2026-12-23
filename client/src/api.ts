import type { ArticleItem, NewsItem } from './types';

const ORIGIN = (import.meta.env.VITE_API_ORIGIN || 'http://localhost:4000').replace(/\/$/, '');
const API = `${ORIGIN}/api`;

export const resolveImg = (url?: string) => {
  if (!url) return '';
  return url.startsWith('http') ? url : `${ORIGIN}${url}`;
};

export const api = {
  getNews: (): Promise<NewsItem[]> => fetch(`${API}/news`).then((r) => r.json()),
  createNews: (body: Omit<NewsItem, 'id'>): Promise<NewsItem> =>
    fetch(`${API}/news`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()),
  updateNews: (id: string, body: Partial<NewsItem>): Promise<NewsItem> =>
    fetch(`${API}/news/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()),
  deleteNews: (id: string) => fetch(`${API}/news/${id}`, { method: 'DELETE' }),

  getArticles: (): Promise<ArticleItem[]> => fetch(`${API}/articles`).then((r) => r.json()),
  createArticle: (body: Omit<ArticleItem, 'id'>): Promise<ArticleItem> =>
    fetch(`${API}/articles`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()),
  updateArticle: (id: string, body: Partial<ArticleItem>): Promise<ArticleItem> =>
    fetch(`${API}/articles/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()),
  deleteArticle: (id: string) => fetch(`${API}/articles/${id}`, { method: 'DELETE' }),

  uploadImage: async (file: File): Promise<string> => {
    const fd = new FormData();
    fd.append('image', file);
    const res = await fetch(`${API}/upload`, { method: 'POST', body: fd });
    const data = await res.json();
    return data.url;
  },
};
