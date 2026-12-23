export interface NewsItem {
  id: string;
  title: string;
  date: string;
  summary: string;
  image?: string;
}

export interface ArticleItem {
  id: string;
  title: string;
  author: string;
  date: string;
  image?: string;
  contentMd: string;
}
