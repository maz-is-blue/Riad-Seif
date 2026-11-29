import { useEffect, useState } from 'react';
import { Route, Switch, Router, Redirect, useLocation } from "wouter";
import Layout from "./components/Layout";
import Home from "./components/pages/Home";
import About from "./components/pages/About";
import Founder from "./components/pages/Founder";
import JumanaSeif from "./components/pages/JumanaSeif";
import Center from "./components/pages/Center";
import Forum from "./components/pages/Forum";
import Publications from "./components/pages/Publications";
import Contact from "./components/pages/Contact";
import Terms from "./components/pages/Terms";
import NewsDetail from "./components/pages/NewsDetail";
import JoinUs from "./components/pages/JoinUs";
import { content } from "./utils/content";
import { fetchSiteContent } from "./utils/api";
import { type SiteContent } from "./utils/contentStore";
import Admin from "./components/pages/Admin";
import AdminAccount from "./components/pages/AdminAccount";
import Seo from "./components/Seo";
import { BASE_PATH } from "./seo/site";

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isSharedMediaKey = (key: string) =>
  /(image|photo|cover|logo|portrait|hero_image|background|bg)/i.test(key);

const syncSharedMediaNodes = (arNode: any, enNode: any): [any, any] => {
  if (Array.isArray(arNode) || Array.isArray(enNode)) {
    const arArr = Array.isArray(arNode) ? arNode : [];
    const enArr = Array.isArray(enNode) ? enNode : [];
    const length = Math.max(arArr.length, enArr.length);
    const nextAr = new Array(length);
    const nextEn = new Array(length);
    for (let i = 0; i < length; i += 1) {
      const [syncedAr, syncedEn] = syncSharedMediaNodes(arArr[i], enArr[i]);
      nextAr[i] = syncedAr;
      nextEn[i] = syncedEn;
    }
    return [nextAr, nextEn];
  }

  if (isPlainObject(arNode) || isPlainObject(enNode)) {
    const arObj = isPlainObject(arNode) ? arNode : {};
    const enObj = isPlainObject(enNode) ? enNode : {};
    const keys = new Set([...Object.keys(arObj), ...Object.keys(enObj)]);
    const nextAr: Record<string, unknown> = {};
    const nextEn: Record<string, unknown> = {};

    keys.forEach((key) => {
      const arValue = arObj[key];
      const enValue = enObj[key];

      if (isSharedMediaKey(key) && (typeof arValue === "string" || typeof enValue === "string")) {
        const sharedValue = String(arValue || enValue || "");
        nextAr[key] = sharedValue;
        nextEn[key] = sharedValue;
        return;
      }

      const [syncedAr, syncedEn] = syncSharedMediaNodes(arValue, enValue);
      nextAr[key] = syncedAr;
      nextEn[key] = syncedEn;
    });

    return [nextAr, nextEn];
  }

  return [arNode, enNode];
};

const syncSharedMediaContent = (raw: SiteContent): SiteContent => {
  if (!raw || !isPlainObject(raw) || !raw.ar || !raw.en) {
    return raw;
  }
  const [ar, en] = syncSharedMediaNodes(raw.ar, raw.en);
  return { ...raw, ar, en } as SiteContent;
};

type Lang = 'en' | 'ar';

// Everything below /ar or /en. wouter's nested base makes every <Link> and <Route> inside it
// language-aware without changing the individual pages.
function LocalizedApp({ lang, siteContent, onContentUpdate }: {
  lang: Lang;
  siteContent: SiteContent;
  onContentUpdate: (next: SiteContent) => void;
}) {
  const [, navigate] = useLocation();
  const [pagePath] = useLocation();

  // Language switch: same page, other language prefix.
  const setLang = (next: Lang) => {
    const rest = window.location.pathname.replace(BASE_PATH, '').replace(/^\/(ar|en)(?=\/|$)/, '');
    navigate(`~/${next}${rest === '/' ? '' : rest}`);
  };

  const props = { lang, content: siteContent };
  const seoPath = pagePath === '/' ? '' : pagePath.replace(/\/+$/, '');

  // Start every page at the top when navigating (a client-side router keeps the old scroll position).
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pagePath, lang]);

  return (
    <Layout lang={lang} setLang={setLang} content={siteContent}>
      <Seo content={siteContent} lang={lang} pagePath={seoPath} />
      <Switch>
        <Route path="/" component={() => <Home {...props} />} />
        <Route path="/about" component={() => <About {...props} />} />
        <Route path="/founder" component={() => <Founder {...props} />} />
        <Route path="/jumana-seif" component={() => <JumanaSeif {...props} />} />
        <Route path="/center" component={() => <Center {...props} />} />
        <Route path="/forum" component={() => <Forum {...props} />} />
        <Route path="/publications" component={() => <Publications {...props} />} />
        <Route path="/contact" component={() => <Contact {...props} />} />
        <Route path="/join-us" component={() => <JoinUs {...props} />} />
        <Route path="/terms" component={() => <Terms {...props} />} />
        <Route path="/news/:id" component={() => <NewsDetail {...props} />} />
        <Route path="/admin" component={() => <Admin {...props} onContentUpdate={onContentUpdate} />} />
        <Route path="/admin/account" component={() => <AdminAccount lang={lang} />} />

        {/* Fallback to Home */}
        <Route component={() => <Home {...props} />} />
      </Switch>
    </Layout>
  );
}

// Old, un-prefixed URLs (/, /about, ...) keep working: they redirect to the Arabic version.
function LegacyRedirect() {
  const [location] = useLocation();
  const target = `/ar${location === '/' ? '' : location}${window.location.search}${window.location.hash}`;
  return <Redirect to={target} replace />;
}

export default function App() {
  const [siteContent, setSiteContent] = useState<SiteContent>(content);

  const handleContentUpdate = (nextContent: SiteContent) => {
    setSiteContent(syncSharedMediaContent(nextContent));
  };

  useEffect(() => {
    let active = true;
    fetchSiteContent()
      .then((response) => {
        const payload = response?.content;
        if (payload && Object.keys(payload).length > 0 && active) {
          setSiteContent(syncSharedMediaContent(payload as SiteContent));
        }
      })
      .catch(() => {
        // Fallback to bundled content
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <Router base={BASE_PATH}>
      <Switch>
        <Route path="/ar" nest>
          <LocalizedApp lang="ar" siteContent={siteContent} onContentUpdate={handleContentUpdate} />
        </Route>
        <Route path="/en" nest>
          <LocalizedApp lang="en" siteContent={siteContent} onContentUpdate={handleContentUpdate} />
        </Route>
        <Route component={LegacyRedirect} />
      </Switch>
    </Router>
  );
}
