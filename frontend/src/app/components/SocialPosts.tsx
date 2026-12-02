import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { fetchSocialPosts, type SocialPost } from '../utils/api';

// Embed address for a post link. Instagram and Facebook both provide public embed pages, so the
// post is shown exactly as published, with no extra scripts to load.
function embedUrl(post: SocialPost): string | null {
  const url = post.post_url.trim();
  if (post.platform === 'instagram') {
    const m = url.match(/instagram\.com\/(?:[^/]+\/)?(p|reels?|tv)\/([A-Za-z0-9_-]+)/i);
    if (!m) return null;
    const kind = m[1].toLowerCase().startsWith('reel') ? 'reel' : m[1].toLowerCase();
    return `https://www.instagram.com/${kind}/${m[2]}/embed`;
  }
  const isVideo = /\/(videos?|reel|watch)\b|fb\.watch/i.test(url);
  const kind = isVideo ? 'video' : 'post';
  return `https://www.facebook.com/plugins/${kind}.php?href=${encodeURIComponent(url)}&show_text=true&width=500`;
}

function useVisibleCount() {
  const read = () => (typeof window === 'undefined' ? 3 : window.innerWidth >= 1024 ? 3 : window.innerWidth >= 768 ? 2 : 1);
  const [count, setCount] = useState(read);
  useEffect(() => {
    const onResize = () => setCount(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return count;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

// Instagram embeds are taller (header + square picture + footer) than Facebook ones.
const EMBED_HEIGHT = { instagram: 700, facebook: 560 } as const;

function PostFrame({ post, lang }: { post: SocialPost; lang: string }) {
  const src = embedUrl(post);
  if (!src) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm h-full">
      <iframe
        src={src}
        title={post.platform === 'instagram' ? 'Instagram post' : 'Facebook post'}
        loading="lazy"
        scrolling="no"
        allow="encrypted-media; clipboard-write"
        allowFullScreen
        style={{ width: '100%', height: EMBED_HEIGHT[post.platform], border: 0, display: 'block' }}
      />
      {post.platform === 'facebook' ? (
        <a
          href={post.post_url}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-center text-sm font-semibold text-[#1c3944] hover:text-[#b8920b] py-3 border-t border-slate-200"
        >
          {lang === 'ar' ? 'عرض على فيسبوك' : 'View on Facebook'}
        </a>
      ) : null}
    </div>
  );
}

// Up to three posts (fewer on small screens) are shown side by side. With more posts than fit,
// the row slides continuously from left to right, looping without a jump. It pauses on hover.
function PostRow({ posts, lang }: { posts: SocialPost[]; lang: string }) {
  const visible = useVisibleCount();
  const reducedMotion = usePrefersReducedMotion();
  const n = posts.length;
  const sliding = n > visible && !reducedMotion;
  const items = sliding ? [...posts, ...posts] : posts;

  const [pos, setPos] = useState(n);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setAnimate(false);
    setPos(n);
    const id = window.requestAnimationFrame(() => setAnimate(true));
    return () => window.cancelAnimationFrame(id);
  }, [n, sliding]);

  useEffect(() => {
    if (!sliding || paused) return;
    const id = window.setInterval(() => setPos((p) => p - 1), 4500);
    return () => window.clearInterval(id);
  }, [sliding, paused]);

  const onTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || pos > 0) return;
    // Reached the start of the first copy: jump (unseen) to the identical spot in the second copy.
    setAnimate(false);
    setPos(n);
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => setAnimate(true)));
  };

  if (!sliding) {
    return (
      <div className="flex flex-wrap justify-center gap-6">
        {posts.map((post) => (
          <div key={post.id} className="w-full max-w-[480px] md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]">
            <PostFrame post={post} lang={lang} />
          </div>
        ))}
      </div>
    );
  }

  const slideWidth = 100 / items.length;
  return (
    <div
      dir="ltr"
      className="overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div
        onTransitionEnd={onTransitionEnd}
        style={{
          display: 'flex',
          width: `${(items.length * 100) / visible}%`,
          transform: `translateX(-${pos * slideWidth}%)`,
          transition: animate ? 'transform 900ms ease-in-out' : 'none',
        }}
      >
        {items.map((post, index) => (
          <div key={`${post.id}-${index}`} style={{ width: `${slideWidth}%`, padding: '0 12px' }}>
            <PostFrame post={post} lang={lang} />
          </div>
        ))}
      </div>
    </div>
  );
}

const PLATFORM_TITLE = {
  instagram: { ar: 'إنستغرام', en: 'Instagram' },
  facebook: { ar: 'فيسبوك', en: 'Facebook' },
} as const;

// Home-page section. Hidden entirely until at least one post has been published in the dashboard.
export default function SocialPosts({ lang, serif = '' }: { lang: string; serif?: string }) {
  const isRTL = lang === 'ar';
  const [posts, setPosts] = useState<SocialPost[]>([]);

  useEffect(() => {
    let active = true;
    fetchSocialPosts()
      .then((items) => {
        if (active) setPosts((items ?? []).filter((p) => p.is_published !== false && embedUrl(p)));
      })
      .catch(() => {
        if (active) setPosts([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const groups = (['instagram', 'facebook'] as const)
    .map((platform) => ({ platform, items: posts.filter((p) => p.platform === platform) }))
    .filter((group) => group.items.length > 0);

  if (groups.length === 0) return null;

  return (
    <section className="py-12 lg:py-16 bg-slate-50 overflow-hidden" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-8">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7 }}
          className={`text-3xl lg:text-4xl ${serif} font-bold text-[#1c3944]`}
        >
          {isRTL ? 'وسائل التواصل الاجتماعي' : 'Social Media'}
        </motion.h2>
        {groups.map((group, index) => (
          <motion.div
            key={group.platform}
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.8, delay: index * 0.15 }}
          >
            <h3 className={`text-xl ${serif} font-bold text-[#1c3944] mb-4`}>{PLATFORM_TITLE[group.platform][lang]}</h3>
            <PostRow posts={group.items} lang={lang} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
