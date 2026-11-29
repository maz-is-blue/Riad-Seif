import { useEffect, useState } from 'react';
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

const EMBED_HEIGHT = 560;

function PostFrame({ post }: { post: SocialPost }) {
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
        style={{ width: '100%', height: EMBED_HEIGHT, border: 0, display: 'block' }}
      />
    </div>
  );
}

// Up to three posts (fewer on small screens) are shown side by side. With more posts than fit,
// the row slides continuously from left to right, looping without a jump. It pauses on hover.
function PostRow({ posts }: { posts: SocialPost[] }) {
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
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <PostFrame key={post.id} post={post} />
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
            <PostFrame post={post} />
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
export default function SocialPosts({ lang }) {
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
    <section className="py-20 lg:py-24 bg-slate-50" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto px-6 lg:px-8 space-y-16">
        <h2 className="text-3xl lg:text-4xl font-serif font-bold text-[#1c3944]">
          {isRTL ? 'وسائل التواصل الاجتماعي' : 'Social Media'}
        </h2>
        {groups.map((group) => (
          <div key={group.platform}>
            <h3 className="text-xl font-semibold text-[#1c3944] mb-6">{PLATFORM_TITLE[group.platform][lang]}</h3>
            <PostRow posts={group.items} />
          </div>
        ))}
      </div>
    </section>
  );
}
