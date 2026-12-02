import { useEffect, useState } from 'react';
import { Link, Redirect, useRoute } from 'wouter';
import { ArrowLeft, ArrowRight, Check, Link as LinkIcon } from 'lucide-react';
import RichText from '../RichText';
import { applyPageMeta } from '../Seo';
import { fetchNewsById, type NewsUpdate } from '../../utils/api';
import { plainText, snippet } from '../../seo/pageMeta';
import { SITE_URL, BASE_PATH } from '../../seo/site';

// One news item on its own page: /ar/news/<id> and /en/news/<id>. The address can be copied
// and shared; opening it shows this item directly.
export default function NewsDetail({ lang, content }) {
  const isRTL = lang === 'ar';
  // Same heading font as the rest of the site (Cairo for Arabic).
  const serif = content?.[lang]?.serif ?? '';
  const [, params] = useRoute('/news/:id');
  const id = params?.id ?? '';
  const [item, setItem] = useState<NewsUpdate | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setState('loading');
    fetchNewsById(id)
      .then((data) => {
        if (!active) return;
        setItem(data);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('missing');
      });
    return () => {
      active = false;
    };
  }, [id]);

  const pick = (en?: string, ar?: string) => (isRTL ? ar || en : en || ar) ?? '';
  const title = item ? plainText(pick(item.title_en, item.title_ar)) : '';
  const summary = item ? pick(item.summary_en, item.summary_ar) : '';
  const body = item ? pick(item.content_en, item.content_ar) : '';

  // Share tags for the browser tab and for anyone who inspects the page; link-preview bots
  // get the same tags from the server (see /api/news-page/).
  useEffect(() => {
    if (!item) return;
    const url = `${SITE_URL}${BASE_PATH}/${lang}/news/${item.id}`;
    const other = lang === 'ar' ? 'en' : 'ar';
    applyPageMeta({
      lang,
      title,
      description: snippet(summary, 200),
      ogLocale: lang === 'ar' ? 'ar_AR' : 'en_US',
      url,
      alternates: [
        [lang, url],
        [other, `${SITE_URL}${BASE_PATH}/${other}/news/${item.id}`],
      ],
      image: item.image_url ?? undefined,
      type: 'article',
    });
  }, [item, lang, title, summary]);

  const copyLink = async () => {
    const link = window.location.href.split('#')[0];
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const area = document.createElement('textarea');
      area.value = link;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (state === 'loading') return null;
  if (state === 'missing' || !item) return <Redirect to="/" replace />;

  return (
    <article className="bg-white" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-3xl mx-auto px-6 lg:px-8 py-16 lg:py-24">
        <Link href="/">
          <span className={`inline-flex items-center gap-2 text-sm font-semibold text-[#1c3944] hover:text-[#f7c20e] cursor-pointer mb-8 ${isRTL ? 'flex-row-reverse' : ''}`}>
            {isRTL ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
            {isRTL ? 'الرئيسية' : 'Home'}
          </span>
        </Link>

        <h1 className={`text-3xl lg:text-4xl ${serif} font-bold text-[#1c3944] leading-snug mb-4`}>{title}</h1>

        <div className="flex flex-wrap items-center gap-4 mb-8">
          {item.published_date ? <div className="text-sm text-slate-500">{item.published_date}</div> : null}
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-1.5 text-sm text-slate-600 hover:border-[#f7c20e] hover:text-[#1c3944] transition-colors"
          >
            {copied ? <Check size={14} /> : <LinkIcon size={14} />}
            {copied ? (isRTL ? 'تم نسخ الرابط' : 'Link copied') : isRTL ? 'نسخ الرابط' : 'Copy link'}
          </button>
        </div>

        {item.image_url ? (
          <img
            src={item.image_url}
            alt={title}
            className="w-full max-h-[28rem] object-cover rounded-xl mb-8"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : null}

        {plainText(summary) ? <RichText value={summary} className="text-slate-700 text-lg leading-8 mb-6" /> : null}
        {plainText(body) ? <RichText value={body} className="prose max-w-none text-slate-700 leading-8" /> : null}

        {item.external_link ? (
          <a
            href={item.external_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-8 text-[#1c3944] font-semibold underline hover:text-[#b8920b]"
          >
            {isRTL ? 'المصدر' : 'Source'}
          </a>
        ) : null}
      </div>
    </article>
  );
}
