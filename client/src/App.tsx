import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import { marked } from "marked";
import { api, resolveImg } from "./api";
import type { ArticleItem, NewsItem } from "./types";

const ADMIN_PASS = import.meta.env.VITE_ADMIN_PASS || "admin123";
type ModalView = { kind: "news"; item: NewsItem } | { kind: "article"; item: ArticleItem } | null;

function readingMinutes(md: string) {
  const words = md.trim().split(/s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export default function App() {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [newsQuery, setNewsQuery] = useState("");
  const [artQuery, setArtQuery] = useState("");
  const [modalView, setModalView] = useState<ModalView>(null);
  const [isAdmin, setIsAdmin] = useState(() => sessionStorage.getItem("fti_admin") === "1");
  const [authOpen, setAuthOpen] = useState(false);
  const [pass, setPass] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [contacts, setContacts] = useState(() => {
    try {
      const s = localStorage.getItem("fti_contacts");
      if (s) return JSON.parse(s);
    } catch {}
    return {
      address: "г. Тирасполь, ул. 25 Октября, 107",
      phone: "+373 (533) 7-95-00",
      email: "fti@spsu.ru",
      site: "fti.spsu.ru",
      schedule: "Пн–Пт: 08:30–17:00",
      note: "Физико-технический институт ГОУ «ПГУ им. Т. Г. Шевченко»."
    };
  });
  const [editContacts, setEditContacts] = useState(false);

  const [newsEditId, setNewsEditId] = useState<string | null>(null);
  const [nTitle, setNTitle] = useState("");
  const [nSummary, setNSummary] = useState("");
  const [nImage, setNImage] = useState("");
  const [nFile, setNFile] = useState<File | null>(null);
  const [savingNews, setSavingNews] = useState(false);

  const [artEditId, setArtEditId] = useState<string | null>(null);
  const [aTitle, setATitle] = useState("");
  const [aAuthor, setAAuthor] = useState("Кафедра ФТИ ПГУ");
  const [aMd, setAMd] = useState("");
  const [aImage, setAImage] = useState("");
  const [aFile, setAFile] = useState<File | null>(null);
  const [savingArt, setSavingArt] = useState(false);

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [n, a] = await Promise.all([api.getNews(), api.getArticles()]);
      setNews(Array.isArray(n) ? n : []);
      setArticles(Array.isArray(a) ? a : []);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
      notify("err", "Нет связи с сервером (проверь http://localhost:4000)");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalView(null);
        setAuthOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filteredNews = useMemo(
    () => news.filter((n) => (n.title + n.summary).toLowerCase().includes(newsQuery.trim().toLowerCase())),
    [news, newsQuery]
  );

  const filteredArticles = useMemo(
    () => articles.filter((a) => (a.title + a.author + a.contentMd).toLowerCase().includes(artQuery.trim().toLowerCase())),
    [articles, artQuery]
  );

  const resetNewsForm = () => {
    setNewsEditId(null);
    setNTitle("");
    setNSummary("");
    setNImage("");
    setNFile(null);
  };

  const resetArtForm = () => {
    setArtEditId(null);
    setATitle("");
    setAAuthor("Кафедра ФТИ ПГУ");
    setAMd("");
    setAImage("");
    setAFile(null);
  };

  const submitNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) { setAuthOpen(true); return; }
    if (!nTitle.trim() || !nSummary.trim() || savingNews) return;
    try {
      setSavingNews(true);
      const image = nFile ? await api.uploadImage(nFile) : nImage;
      if (newsEditId) {
        await api.updateNews(newsEditId, { title: nTitle.trim(), summary: nSummary.trim(), image });
      } else {
        await api.createNews({ title: nTitle.trim(), summary: nSummary.trim(), date: new Date().toISOString().slice(0, 10), image });
      }
      resetNewsForm();
      notify("ok", "Новость сохранена");
      await loadData();
    } catch {
      notify("err", "Ошибка при сохранении новости");
    } finally {
      setSavingNews(false);
    }
  };

  const submitArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) { setAuthOpen(true); return; }
    if (!aTitle.trim() || !aMd.trim() || savingArt) return;
    try {
      setSavingArt(true);
      const image = aFile ? await api.uploadImage(aFile) : aImage;
      if (artEditId) {
        await api.updateArticle(artEditId, { title: aTitle.trim(), author: aAuthor.trim() || "Кафедра ФТИ ПГУ", contentMd: aMd, image });
      } else {
        await api.createArticle({ title: aTitle.trim(), author: aAuthor.trim() || "Кафедра ФТИ ПГУ", date: new Date().toISOString().slice(0, 10), contentMd: aMd, image });
      }
      resetArtForm();
      notify("ok", "Статья сохранена");
      await loadData();
    } catch {
      notify("err", "Ошибка при сохранении статьи");
    } finally {
      setSavingArt(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pass === ADMIN_PASS) {
      setIsAdmin(true);
      sessionStorage.setItem("fti_admin", "1");
      setAuthOpen(false);
      setPass("");
      setAuthErr("");
      notify("ok", "Вход выполнен");
    } else {
      setAuthErr("Неверный пароль");
    }
  };

  const logoutAdmin = () => {
    setIsAdmin(false);
    sessionStorage.removeItem("fti_admin");
    setEditContacts(false);
    resetNewsForm();
    resetArtForm();
  };

  const saveContacts = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("fti_contacts", JSON.stringify(contacts));
    setEditContacts(false);
    notify("ok", "Контакты сохранены");
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("ok", label + " скопирован");
    } catch {
      notify("err", "Не удалось скопировать");
    }
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    "px-3 py-1.5 rounded-lg text-sm font-medium transition " +
    (isActive ? "bg-[#0f3d68] text-white shadow-xs" : "text-slate-700 hover:bg-slate-200/80");

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
        <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0f3d68] text-white font-bold text-xs flex items-center justify-center">ФТИ</div>
              <div>
                <div className="font-bold text-[#0f3d68] text-sm leading-tight">ГОУ «ПГУ им. Т. Г. Шевченко»</div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span>{contacts.site}</span>
                  <span className={"inline-block w-1.5 h-1.5 rounded-full " + (apiOnline === false ? "bg-rose-500" : "bg-emerald-500")} title="Статус API :4000" />
                </div>
              </div>
            </div>
            <nav className="flex flex-wrap gap-1">
              <NavLink to="/" className={navClass}>Главная</NavLink>
              <NavLink to="/about" className={navClass}>Об институте</NavLink>
              <NavLink to="/news" className={navClass}>Новости</NavLink>
              <NavLink to="/articles" className={navClass}>Статьи</NavLink>
              <NavLink to="/contacts" className={navClass}>Контакты</NavLink>
            </nav>
            <div className="flex items-center gap-2">
              {isAdmin && <span className="hidden sm:inline-flex text-[11px] px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">Режим админа</span>}
              {isAdmin ? (
                <button type="button" onClick={logoutAdmin} className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 cursor-pointer">Выйти</button>
              ) : (
                <button type="button" onClick={() => { setAuthErr(""); setAuthOpen(true); }} className="text-xs px-3.5 py-2 rounded-lg bg-[#0f3d68] text-white hover:bg-[#0b2d4d] cursor-pointer">Админ</button>
              )}
            </div>
          </div>
        </header>

        {toast && (
          <div className={"fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg text-sm text-white shadow-lg " + (toast.type === "ok" ? "bg-emerald-700" : "bg-rose-700")}>
            {toast.text}
          </div>
        )}

        {authOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setAuthOpen(false)}>
            <form onSubmit={handleLogin} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-2xl p-6 space-y-3 shadow-xl">
              <h2 className="font-bold text-[#0f3d68] text-lg">Вход администратора</h2>
              <input type="password" autoFocus value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Пароль" className="w-full border rounded-lg px-3 py-2 text-sm" />
              {authErr && <p className="text-xs text-rose-600">{authErr}</p>}
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2 rounded-lg bg-[#0f3d68] text-white text-sm cursor-pointer">Войти</button>
                <button type="button" onClick={() => setAuthOpen(false)} className="px-4 py-2 rounded-lg border text-sm cursor-pointer">Отмена</button>
              </div>
            </form>
          </div>
        )}

        {modalView && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setModalView(null)}>
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <span className="text-[11px] uppercase tracking-wide px-2 py-0.5 rounded bg-sky-50 text-[#0f3d68] font-medium">
                    {modalView.kind === "news" ? "Новость" : "Статья / методичка"}
                  </span>
                  <h2 className="text-xl font-bold text-[#0f3d68] mt-1">{modalView.item.title}</h2>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {modalView.item.date}
                    {modalView.kind === "article" ? " · " + modalView.item.author + " · ~" + readingMinutes(modalView.item.contentMd) + " мин чтения" : ""}
                  </div>
                </div>
                <button type="button" onClick={() => setModalView(null)} className="text-xs px-3 py-1.5 border rounded-lg hover:bg-slate-50 cursor-pointer">Закрыть</button>
              </div>
              {modalView.item.image && <img src={resolveImg(modalView.item.image)} alt="" className="w-full max-h-80 object-cover rounded-xl" />}
              {modalView.kind === "news" ? (
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">{modalView.item.summary}</p>
              ) : (
                <div className="md-body text-sm text-slate-700" dangerouslySetInnerHTML={{ __html: marked.parse(modalView.item.contentMd) as string }} />
              )}
            </div>
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-7">
          {loading ? (
            <div className="text-center text-sm text-slate-500 py-10">Загрузка данных портала...</div>
          ) : (
            <Routes>
              <Route path="/" element={
                <section className="space-y-6">
                  <div className="bg-gradient-to-br from-[#08223b] via-[#0f3d68] to-[#1e6aa8] text-white p-8 rounded-2xl shadow-sm space-y-4">
                    <div className="inline-flex items-center gap-2 text-xs px-3 py-1 rounded-full bg-white/15 border border-white/20">
                      <span>Информационный портал</span>
                      <span>·</span>
                      <span>{contacts.site}</span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold max-w-3xl">Физико-технический институт ПГУ им. Т. Г. Шевченко</h1>
                    <p className="text-sky-100 text-sm max-w-2xl leading-relaxed">
                      Актуальные новости факультета, методические материалы в Markdown, справочная информация и управление контентом через панель администратора.
                    </p>
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <NavLink to="/news" className="px-4 py-2 rounded-lg bg-white text-[#0f3d68] text-sm font-medium hover:bg-sky-50">Читать новости</NavLink>
                      <NavLink to="/articles" className="px-4 py-2 rounded-lg bg-white/15 border border-white/25 text-white text-sm font-medium hover:bg-white/20">Методички и статьи</NavLink>
                      <NavLink to="/about" className="px-4 py-2 rounded-lg border border-white/25 text-sky-100 text-sm hover:bg-white/10">Об институте</NavLink>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div><div className="text-2xl font-bold text-[#0f3d68]">{news.length}</div><div className="text-xs text-slate-500">Новостей в базе</div></div>
                      <span className="text-xs px-2.5 py-1 rounded-md bg-sky-50 text-[#0f3d68] font-medium">Лента</span>
                    </div>
                    <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div><div className="text-2xl font-bold text-[#0f3d68]">{articles.length}</div><div className="text-xs text-slate-500">Статей и методичек</div></div>
                      <span className="text-xs px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 font-medium">MD</span>
                    </div>
                    <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div><div className="text-xl font-bold text-[#0f3d68]">{contacts.site}</div><div className="text-xs text-slate-500">{contacts.schedule}</div></div>
                      <span className={"text-xs px-2.5 py-1 rounded-md font-medium " + (apiOnline === false ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700")}>
                        {apiOnline === false ? "Офлайн" : "API OK"}
                      </span>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-5">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex justify-between items-center">
                        <h2 className="font-bold text-[#0f3d68]">Последние новости</h2>
                        <NavLink to="/news" className="text-xs text-[#0f3d68] hover:underline">Все новости →</NavLink>
                      </div>
                      {news.length === 0 ? (
                        <div className="text-sm text-slate-400 py-4">Пока нет новостей.</div>
                      ) : news.slice(0, 4).map((n) => (
                        <button key={n.id} type="button" onClick={() => setModalView({ kind: "news", item: n })} className="w-full text-left pb-2.5 border-b last:border-0 hover:text-[#0f3d68] cursor-pointer">
                          <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span>{n.date}</span>
                            {n.image && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">фото</span>}
                          </div>
                          <div className="text-sm font-medium mt-0.5">{n.title}</div>
                        </button>
                      ))}
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex justify-between items-center">
                        <h2 className="font-bold text-[#0f3d68]">Статьи и методички</h2>
                        <NavLink to="/articles" className="text-xs text-[#0f3d68] hover:underline">Все статьи →</NavLink>
                      </div>
                      {articles.length === 0 ? (
                        <div className="text-sm text-slate-400 py-4">Пока нет статей.</div>
                      ) : articles.slice(0, 4).map((a) => (
                        <button key={a.id} type="button" onClick={() => setModalView({ kind: "article", item: a })} className="w-full text-left pb-2.5 border-b last:border-0 hover:text-[#0f3d68] cursor-pointer">
                          <div className="text-sm font-medium">{a.title}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{a.author} · {a.date} · ~{readingMinutes(a.contentMd)} мин</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              } />

              <Route path="/about" element={
                <section className="space-y-5">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                    <div className="text-xs font-medium text-[#0f3d68] uppercase tracking-wide">Структурное подразделение ПГУ</div>
                    <h1 className="text-2xl font-bold text-[#0f3d68]">Об институте</h1>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      Физико-технический институт (ФТИ) — один из профильных научно-образовательных центров ГОУ «Приднестровский государственный университет им. Т. Г. Шевченко». Подготовка сочетает строгую физико-математическую базу с практической инженерией, электроникой и разработкой программного обеспечения.
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      В рамках учебных планов студенты осваивают лабораторные стенды, численное моделирование, сетевые технологии и современные веб-стеки, а также проходят производственную практику с защитой прикладных проектов.
                    </p>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-sky-50 text-[#0f3d68] font-medium">Направление 01</span>
                      <h2 className="font-bold text-[#0f3d68]">Прикладная физика и математика</h2>
                      <p className="text-sm text-slate-600">Математическое моделирование физических процессов, численные методы, экспериментальная физика и анализ данных.</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">Направление 02</span>
                      <h2 className="font-bold text-[#0f3d68]">Инфокоммуникации и электроника</h2>
                      <p className="text-sm text-slate-600">Схемотехника, микроконтроллерные и измерительные системы, радиотехника, сети связи и передача данных.</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">Направление 03</span>
                      <h2 className="font-bold text-[#0f3d68]">Программная инженерия и ИТ</h2>
                      <p className="text-sm text-slate-600">Веб-разработка (React, TypeScript, Node.js), проектирование баз данных, системное и встроенное программирование.</p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
                      <h2 className="font-bold text-[#0f3d68]">Форматы обучения и практики</h2>
                      <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                        <li>Очная и заочная формы обучения (бакалавриат и магистратура).</li>
                        <li>Лабораторные практикумы и научно-исследовательские семинары.</li>
                        <li>Производственная и преддипломная практика на профильных площадках.</li>
                        <li>Доступ к электронным методическим материалам и курсам.</li>
                      </ul>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2">
                      <h2 className="font-bold text-[#0f3d68]">Ключевые ориентиры</h2>
                      <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                        <li>Подготовка востребованных инженеров и разработчиков.</li>
                        <li>Внедрение цифровых инструментов и автоматизации в учебный процесс.</li>
                        <li>Сотрудничество с научными лабораториями и ИТ-сектором.</li>
                        <li>Открытая база новостей и методических указаний на портале.</li>
                      </ul>
                    </div>
                  </div>
                </section>
              } />

              <Route path="/news" element={
                <section className="space-y-5">
                  {isAdmin && (
                    <form onSubmit={submitNews} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                      <h2 className="font-bold text-[#0f3d68]">{newsEditId ? "Редактировать новость" : "Добавить новость"}</h2>
                      <input required value={nTitle} onChange={(e) => setNTitle(e.target.value)} placeholder="Заголовок" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <textarea required rows={3} value={nSummary} onChange={(e) => setNSummary(e.target.value)} placeholder="Текст новости" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <div className="flex flex-wrap justify-between items-center gap-3">
                        <input type="file" accept="image/*" onChange={(e) => setNFile(e.target.files?.[0] || null)} className="text-xs" />
                        <div className="flex gap-2">
                          {newsEditId && <button type="button" onClick={resetNewsForm} className="px-4 py-2 rounded-lg border text-sm cursor-pointer">Отмена</button>}
                          <button disabled={savingNews} className="px-4 py-2 rounded-lg bg-[#0f3d68] text-white text-sm disabled:opacity-60 cursor-pointer">{savingNews ? "Сохранение..." : "Сохранить"}</button>
                        </div>
                      </div>
                    </form>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="search" value={newsQuery} onChange={(e) => setNewsQuery(e.target.value)} placeholder="Поиск по новостям..." className="w-full sm:w-80 bg-white border rounded-lg px-3 py-2 text-sm" />
                    {newsQuery && <button type="button" onClick={() => setNewsQuery("")} className="text-xs px-3 py-2 rounded-lg border bg-white hover:bg-slate-50 cursor-pointer">Сбросить</button>}
                  </div>
                  {filteredNews.length === 0 ? (
                    <div className="bg-white p-8 rounded-2xl border text-center text-sm text-slate-500">Новостей по запросу не найдено.</div>
                  ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      {filteredNews.map((n) => (
                        <article key={n.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden p-5 space-y-2 flex flex-col hover:border-slate-300 transition">
                          {n.image && <img src={resolveImg(n.image)} alt="" className="w-full h-44 object-cover rounded-lg" />}
                          <div className="text-xs text-slate-400">{n.date}</div>
                          <h3 className="font-bold cursor-pointer hover:text-[#0f3d68]" onClick={() => setModalView({ kind: "news", item: n })}>{n.title}</h3>
                          <p className="text-sm text-slate-600 line-clamp-3 flex-1">{n.summary}</p>
                          <div className="flex flex-wrap gap-2 pt-2">
                            <button type="button" onClick={() => setModalView({ kind: "news", item: n })} className="text-xs px-3 py-1 border rounded-lg hover:bg-slate-50 cursor-pointer">Открыть</button>
                            {isAdmin && (
                              <>
                                <button type="button" onClick={() => { setNewsEditId(n.id); setNTitle(n.title); setNSummary(n.summary); setNImage(n.image || ""); }} className="text-xs px-3 py-1 border rounded-lg hover:bg-slate-50 cursor-pointer">Редактировать</button>
                                <button type="button" onClick={async () => { if (!window.confirm("Удалить новость?")) return; try { await api.deleteNews(n.id); notify("ok", "Новость удалена"); loadData(); } catch { notify("err", "Ошибка удаления"); } }} className="text-xs px-3 py-1 border border-rose-200 text-rose-700 rounded-lg hover:bg-rose-50 cursor-pointer">Удалить</button>
                              </>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              } />

              <Route path="/articles" element={
                <section className="space-y-5">
                  {isAdmin && (
                    <form onSubmit={submitArticle} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                      <h2 className="font-bold text-[#0f3d68]">{artEditId ? "Редактировать статью" : "Новая статья"}</h2>
                      <input required value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Заголовок" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <input value={aAuthor} onChange={(e) => setAAuthor(e.target.value)} placeholder="Автор" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <textarea required rows={5} value={aMd} onChange={(e) => setAMd(e.target.value)} placeholder="Текст в формате Markdown" className="w-full border rounded-lg px-3 py-2 text-sm font-mono" />
                      <div className="flex flex-wrap justify-between items-center gap-3">
                        <input type="file" accept="image/*" onChange={(e) => setAFile(e.target.files?.[0] || null)} className="text-xs" />
                        <div className="flex gap-2">
                          {artEditId && <button type="button" onClick={resetArtForm} className="px-4 py-2 rounded-lg border text-sm cursor-pointer">Отмена</button>}
                          <button disabled={savingArt} className="px-4 py-2 rounded-lg bg-[#0f3d68] text-white text-sm disabled:opacity-60 cursor-pointer">{savingArt ? "Сохранение..." : "Сохранить"}</button>
                        </div>
                      </div>
                    </form>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="search" value={artQuery} onChange={(e) => setArtQuery(e.target.value)} placeholder="Поиск по статьям..." className="w-full sm:w-80 bg-white border rounded-lg px-3 py-2 text-sm" />
                    {artQuery && <button type="button" onClick={() => setArtQuery("")} className="text-xs px-3 py-2 rounded-lg border bg-white hover:bg-slate-50 cursor-pointer">Сбросить</button>}
                  </div>
                  {filteredArticles.length === 0 ? (
                    <div className="bg-white p-8 rounded-2xl border text-center text-sm text-slate-500">Статей по запросу не найдено.</div>
                  ) : filteredArticles.map((a) => (
                    <article key={a.id} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex flex-wrap justify-between gap-2">
                        <div>
                          <h3 className="text-lg font-bold text-[#0f3d68] cursor-pointer" onClick={() => setModalView({ kind: "article", item: a })}>{a.title}</h3>
                          <div className="text-xs text-slate-400">{a.date} · {a.author} · ~{readingMinutes(a.contentMd)} мин чтения</div>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setModalView({ kind: "article", item: a })} className="text-xs px-3 py-1 border rounded-lg hover:bg-slate-50 cursor-pointer">Открыть</button>
                          {isAdmin && (
                            <>
                              <button type="button" onClick={() => { setArtEditId(a.id); setATitle(a.title); setAAuthor(a.author); setAMd(a.contentMd); setAImage(a.image || ""); }} className="text-xs px-3 py-1 border rounded-lg hover:bg-slate-50 cursor-pointer">Редактировать</button>
                              <button type="button" onClick={async () => { if (!window.confirm("Удалить статью?")) return; try { await api.deleteArticle(a.id); notify("ok", "Статья удалена"); loadData(); } catch { notify("err", "Ошибка удаления"); } }} className="text-xs px-3 py-1 border border-rose-200 text-rose-700 rounded-lg hover:bg-rose-50 cursor-pointer">Удалить</button>
                            </>
                          )}
                        </div>
                      </div>
                      {a.image && <img src={resolveImg(a.image)} alt="" className="max-h-72 rounded-xl object-cover" />}
                      <div className="md-body text-sm" dangerouslySetInnerHTML={{ __html: marked.parse(a.contentMd) as string }} />
                    </article>
                  ))}
                </section>
              } />

              <Route path="/contacts" element={
                <section className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
                  <div className="flex justify-between items-center">
                    <h1 className="text-2xl font-bold text-[#0f3d68]">Контакты</h1>
                    {isAdmin && (
                      <button type="button" onClick={() => setEditContacts((v) => !v)} className="text-xs px-3 py-1.5 border rounded-lg hover:bg-slate-50 cursor-pointer">
                        {editContacts ? "Отмена" : "Редактировать"}
                      </button>
                    )}
                  </div>
                  {isAdmin && editContacts ? (
                    <form onSubmit={saveContacts} className="space-y-3 max-w-lg">
                      <input value={contacts.note} onChange={(e) => setContacts({ ...contacts, note: e.target.value })} placeholder="Описание" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <input value={contacts.address} onChange={(e) => setContacts({ ...contacts, address: e.target.value })} placeholder="Адрес" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <input value={contacts.phone} onChange={(e) => setContacts({ ...contacts, phone: e.target.value })} placeholder="Телефон" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <input value={contacts.email} onChange={(e) => setContacts({ ...contacts, email: e.target.value })} placeholder="Email" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <input value={contacts.schedule} onChange={(e) => setContacts({ ...contacts, schedule: e.target.value })} placeholder="График работы" className="w-full border rounded-lg px-3 py-2 text-sm" />
                      <button type="submit" className="px-4 py-2 rounded-lg bg-[#0f3d68] text-white text-sm cursor-pointer">Сохранить контакты</button>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-700">{contacts.note}</p>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl border bg-slate-50 flex items-start justify-between gap-2">
                          <div><div className="text-xs text-slate-500">Адрес</div><div className="text-sm font-medium mt-1">{contacts.address}</div></div>
                          <button type="button" onClick={() => copyText(contacts.address, "Адрес")} className="text-xs px-2.5 py-1 border bg-white rounded-md cursor-pointer">Копировать</button>
                        </div>
                        <div className="p-4 rounded-xl border bg-slate-50 flex items-start justify-between gap-2">
                          <div><div className="text-xs text-slate-500">Телефон</div><a href={"tel:" + contacts.phone} className="text-sm font-medium mt-1 block hover:text-[#0f3d68]">{contacts.phone}</a></div>
                          <button type="button" onClick={() => copyText(contacts.phone, "Телефон")} className="text-xs px-2.5 py-1 border bg-white rounded-md cursor-pointer">Копировать</button>
                        </div>
                        <div className="p-4 rounded-xl border bg-slate-50 flex items-start justify-between gap-2">
                          <div><div className="text-xs text-slate-500">Электронная почта</div><a href={"mailto:" + contacts.email} className="text-sm font-medium mt-1 block hover:text-[#0f3d68]">{contacts.email}</a></div>
                          <button type="button" onClick={() => copyText(contacts.email, "Email")} className="text-xs px-2.5 py-1 border bg-white rounded-md cursor-pointer">Копировать</button>
                        </div>
                        <div className="p-4 rounded-xl border bg-slate-50">
                          <div className="text-xs text-slate-500">График работы</div>
                          <div className="text-sm font-medium mt-1">{contacts.schedule}</div>
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              } />
            </Routes>
          )}
        </main>
        <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
          ГОУ «ПГУ им. Т. Г. Шевченко» · Физико-технический институт · {contacts.site}
        </footer>
      </div>
    </BrowserRouter>
  );
}
