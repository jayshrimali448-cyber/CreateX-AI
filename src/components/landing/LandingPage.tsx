import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Globe2,
  Image as ImageIcon,
  Layout,
  Menu,
  Palette,
  PenTool,
  Presentation,
  Share2,
  Video,
  X,
  Check,
  Mail,
} from 'lucide-react';
import { BrandMark } from '@/src/components/common/BrandMark';
import { LanguageSwitcher } from '@/src/components/common/LanguageSwitcher';
import { ThemeToggle } from '@/src/components/common/ThemeToggle';
import { ImageWithFallback } from '@/src/components/common/ImageWithFallback';
import { useI18n } from '@/src/i18n';
import { useAuth } from '@/src/contexts/AuthContext';
import type { DashboardSection, OutputLanguage, ProjectCategory } from '@/src/types';

interface Props {
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onEnterDashboard: (section?: DashboardSection, seedPrompt?: string, seedLang?: OutputLanguage) => void;
}

const IMAGES = {
  hero: '/src/assets/images/hero_studio_canvas_1798645825367.jpg',
  website: '/src/assets/images/showcase_website_builder_1798645826743.jpg',
  image: '/src/assets/images/showcase_image_generator_1798645825265.jpg',
  poster: '/src/assets/images/showcase_poster_maker_1798645824961.jpg',
  logo: '/src/assets/images/showcase_logo_branding_1798645825256.jpg',
  video: '/src/assets/images/showcase_video_creator_1798645827241.jpg',
};

const CATEGORY_TO_SECTION: Record<ProjectCategory, DashboardSection> = {
  website: 'website-builder',
  webapp: 'website-builder',
  image: 'image-generator',
  poster: 'poster-maker',
  logo: 'logo-maker',
  social: 'social-creator',
  video: 'video-creator',
  presentation: 'presentation-creator',
  document: 'document-creator',
  content: 'content-writer',
};

const FAQS = [
  {
    q: {
      en: 'How many free AI generations does a new user receive?',
      mr: 'नवीन वापरकर्त्याला किती मोफत AI निर्मिती मिळतात?',
      hi: 'नए उपयोगकर्ता को कितनी मुफ़्त AI जनरेशन मिलती हैं?',
    },
    a: {
      en: 'Every new account receives exactly 2 free successful AI credits across all studios. Failed requests never consume credits.',
      mr: 'प्रत्येक नवीन खात्याला सर्व स्टुडिओमध्ये २ मोफत यशस्वी AI क्रेडिट्स मिळतात. अयशस्वी प्रयत्नांचे क्रेडिट वजा होत नाही.',
      hi: 'हर नए खाते को सभी स्टूडियो में ठीक 2 मुफ़्त सफल AI क्रेडिट्स मिलते हैं। विफल प्रयासों का क्रेडिट नहीं कटता।',
    },
  },
  {
    q: {
      en: 'Can I write prompts in Marathi or Hindi?',
      mr: 'मी मराठी किंवा हिंदीमध्ये प्रॉम्प्ट लिहू शकतो का?',
      hi: 'क्या मैं हिंदी या मराठी में प्रॉम्प्ट लिख सकता हूँ?',
    },
    a: {
      en: 'Yes. CreateX AI natively understands English, Marathi (Devanagari), Hindi (Devanagari), and mixed-language prompts and generates outputs in the matching language by default.',
      mr: 'होय. CreateX AI इंग्रजी, मराठी (देवनागरी), हिंदी (देवनागरी) आणि मिश्र भाषेतील प्रॉम्प्ट्स अचूक समजते आणि त्याच भाषेत आउटपुट तयार करते.',
      hi: 'हाँ। CreateX AI अंग्रेज़ी, मराठी (देवनागरी), हिंदी (देवनागरी) और मिश्रित प्रॉम्प्ट्स को समझता है और उसी भाषा में आउटपुट तैयार करता है।',
    },
  },
  {
    q: {
      en: 'How do the ₹99 and ₹249 plans work?',
      mr: '₹99 आणि ₹249 चे प्लॅन्स कसे कार्य करतात?',
      hi: '₹99 और ₹249 के प्लान कैसे काम करते हैं?',
    },
    a: {
      en: 'The ₹99 Monthly Plan grants 30 days of verified access, and the ₹249 3-Month Plan grants 90 days. Payments are verified on the server using Razorpay HMAC signatures.',
      mr: '₹99 मासिक प्लॅनमध्ये ३० दिवसांची आणि ₹249 प्लॅनमध्ये ९० दिवसांची वैधता मिळते. सर्व पेमेंट्स Razorpay द्वारे सर्व्हरवर सत्यापित केले जातात.',
      hi: '₹99 मासिक प्लान में 30 दिन और ₹249 प्लान में 90 दिन की वैधता मिलती है। सभी भुगतान Razorpay द्वारा सर्वर पर सत्यापित होते हैं।',
    },
  },
  {
    q: {
      en: 'Are my generated websites and projects private?',
      mr: 'माझ्या वेबसाइट्स आणि प्रोजेक्ट्स खाजगी राहतात का?',
      hi: 'क्या मेरी वेबसाइट्स और प्रोजेक्ट्स निजी रहते हैं?',
    },
    a: {
      en: 'Yes. Projects are stored in Cloud Firestore with ownership security rules ensuring only your signed-in account can read, edit, or delete them.',
      mr: 'होय. तुमचे प्रोजेक्ट्स Cloud Firestore मध्ये सुरक्षितपणे सेव्ह केले जातात आणि फक्त तुम्हीच ते पाहू किंवा बदलू शकता.',
      hi: 'हाँ। आपके प्रोजेक्ट्स Cloud Firestore में सुरक्षित रूप से सहेजे जाते हैं और केवल आप ही उन्हें देख या संपादित कर सकते हैं।',
    },
  },
];

export function LandingPage({ onOpenAuth, onEnterDashboard }: Props) {
  const { t, language } = useI18n();
  const { user, pricing } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('website');
  const [outputLang, setOutputLang] = useState<OutputLanguage>('auto');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleGenerate = () => {
    const targetSection = CATEGORY_TO_SECTION[category];
    if (user) {
      onEnterDashboard(targetSection, prompt.trim(), outputLang);
    } else {
      onOpenAuth('signup');
    }
  };

  const tools: {
    id: DashboardSection;
    title: string;
    desc: string;
    icon: typeof Layout;
  }[] = [
    { id: 'website-builder', title: t.categories.website, desc: 'Prompt to responsive site & live code', icon: Layout },
    { id: 'image-generator', title: t.categories.image, desc: 'Text & image-to-image styles', icon: ImageIcon },
    { id: 'poster-maker', title: t.categories.poster, desc: 'Drag-and-drop canvas studio', icon: Palette },
    { id: 'logo-maker', title: t.categories.logo, desc: 'SVG marks & brand palettes', icon: PenTool },
    { id: 'social-creator', title: t.categories.social, desc: 'Posts, thumbnails & ad copy', icon: Share2 },
    { id: 'video-creator', title: t.categories.video, desc: 'Gemini Omni video studio', icon: Video },
    { id: 'presentation-creator', title: t.categories.presentation, desc: 'Editable decks with PPTX export', icon: Presentation },
    { id: 'document-creator', title: t.categories.document, desc: 'Resumes, proposals & invites', icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#060B18] dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#060B18]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="shrink-0">
            <BrandMark />
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.home}
            </a>
            <a href="#tools" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.exploreTools}
            </a>
            <a href="#pricing" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.pricing}
            </a>
            <a href="#faq" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t.nav.faq}
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <LanguageSwitcher compact />
            <ThemeToggle />
            {user ? (
              <button
                type="button"
                onClick={() => onEnterDashboard('overview')}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.dashboard}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.nav.login}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.nav.signUp}
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1224] px-4 py-4 space-y-4">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <a href="#home" onClick={() => setMobileMenuOpen(false)}>{t.nav.home}</a>
              <a href="#tools" onClick={() => setMobileMenuOpen(false)}>{t.nav.exploreTools}</a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>{t.nav.pricing}</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>{t.nav.faq}</a>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <LanguageSwitcher compact />
              <ThemeToggle />
            </div>
            <div className="flex gap-2.5">
              {user ? (
                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); onEnterDashboard('overview'); }}
                  className="flex-1 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium"
                >
                  {t.nav.dashboard}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => { setMobileMenuOpen(false); onOpenAuth('login'); }}
                    className="flex-1 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
                  >
                    {t.nav.login}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMobileMenuOpen(false); onOpenAuth('signup'); }}
                    className="flex-1 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium"
                  >
                    {t.nav.signUp}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden pt-16 pb-20 lg:pt-24 lg:pb-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              {t.hero.heading}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
              {t.hero.subtitle}
            </p>
          </div>

          {/* Interactive Multilingual Prompt Box */}
          <div className="mt-10 max-w-4xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 sm:p-5 shadow-xl shadow-slate-900/5 dark:shadow-black/40">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t.hero.promptPlaceholder}
              className="w-full resize-none bg-transparent text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none p-1"
            />
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="hidden sm:inline">{t.hero.categoryLabel}:</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    {(Object.keys(CATEGORY_TO_SECTION) as ProjectCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {t.categories[cat]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Globe2 className="w-3.5 h-3.5 shrink-0" />
                  <select
                    value={outputLang}
                    onChange={(e) => setOutputLang(e.target.value as OutputLanguage)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="auto">{t.hero.autoDetect}</option>
                    <option value="en">English</option>
                    <option value="mr">मराठी</option>
                    <option value="hi">हिंदी</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.hero.generateNow}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Clickable Multilingual Prompt Starters */}
          <div className="mt-5 max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">{t.hero.tryExamples}</span>
            <button
              type="button"
              onClick={() => { setPrompt(t.hero.exampleMarathi); setCategory('website'); setOutputLang('mr'); }}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer underline-offset-4 hover:underline"
            >
              मराठी Ecommerce
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => { setPrompt(t.hero.exampleHindi); setCategory('website'); setOutputLang('hi'); }}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer underline-offset-4 hover:underline"
            >
              हिंदी Restaurant
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => { setPrompt(t.hero.exampleEnglish); setCategory('website'); setOutputLang('en'); }}
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer underline-offset-4 hover:underline"
            >
              English Clinic Booking
            </button>
          </div>
          <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
            {t.hero.freeNotice}
          </p>

          {/* Hero Studio Visual */}
          <div className="mt-14 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800/80 shadow-2xl shadow-blue-950/15">
            <div className="relative aspect-[16/9]">
              <ImageWithFallback
                src={IMAGES.hero}
                alt="CreateX AI studio workspace sample illustration"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060B18]/70 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 text-xs text-slate-200/90">
                {t.landing.sampleIllustrationNote}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular AI Tools */}
      <section id="tools" className="py-20 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.landing.popularToolsTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              {t.landing.popularToolsSubtitle}
            </p>
          </div>

          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {tools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => (user ? onEnterDashboard(tool.id) : onOpenAuth('signup'))}
                  className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 hover:border-blue-500/60 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {tool.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{tool.desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                    {t.landing.openTool}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Feature Showcases (Asymmetric Alternating Sections with Generated Studio Samples) */}
      <section className="py-20 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.landing.showcasesTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              {t.landing.showcasesSubtitle}
            </p>
          </div>

          {/* 1. Website Builder */}
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
                {t.landing.sampleIllustrationNote}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {t.landing.websiteShowcaseTitle}
              </h3>
              <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {t.landing.websiteShowcaseDesc}
              </p>
              <button
                type="button"
                onClick={() => (user ? onEnterDashboard('website-builder') : onOpenAuth('signup'))}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {t.landing.openTool}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3]">
              <ImageWithFallback
                src={IMAGES.website}
                alt="Website Builder showcase illustration"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* 2. AI Image Generator */}
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div className="order-2 lg:order-1 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3]">
              <ImageWithFallback
                src={IMAGES.image}
                alt="AI Image Generator showcase illustration"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="order-1 lg:order-2">
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
                {t.landing.sampleIllustrationNote}
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {t.landing.imageShowcaseTitle}
              </h3>
              <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {t.landing.imageShowcaseDesc}
              </p>
              <button
                type="button"
                onClick={() => (user ? onEnterDashboard('image-generator') : onOpenAuth('signup'))}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-slate-900 dark:text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {t.landing.openTool}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 3. Poster Maker & Logo Maker Split */}
          <div className="grid md:grid-cols-2 gap-8">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                <ImageWithFallback
                  src={IMAGES.poster}
                  alt="Poster Maker showcase illustration"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-7 flex-1 flex flex-col">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {t.landing.posterShowcaseTitle}
                </h3>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 flex-1">
                  {t.landing.posterShowcaseDesc}
                </p>
                <button
                  type="button"
                  onClick={() => (user ? onEnterDashboard('poster-maker') : onOpenAuth('signup'))}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {t.landing.openTool}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden bg-slate-900">
                <ImageWithFallback
                  src={IMAGES.logo}
                  alt="Logo and brand design showcase illustration"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-7 flex-1 flex flex-col">
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {t.landing.logoShowcaseTitle}
                </h3>
                <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 flex-1">
                  {t.landing.logoShowcaseDesc}
                </p>
                <button
                  type="button"
                  onClick={() => (user ? onEnterDashboard('logo-maker') : onOpenAuth('signup'))}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  {t.landing.openTool}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 4. Social Media Creator & Video Studio */}
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {t.landing.videoShowcaseTitle}
              </h3>
              <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {t.landing.videoShowcaseDesc}
              </p>
              <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
                <h4 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {t.landing.socialShowcaseTitle}
                </h4>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {t.landing.socialShowcaseDesc}
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => (user ? onEnterDashboard('video-creator') : onOpenAuth('signup'))}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  {t.categories.video}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => (user ? onEnterDashboard('social-creator') : onOpenAuth('signup'))}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-sm font-medium transition-colors cursor-pointer"
                >
                  {t.categories.social}
                </button>
              </div>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[16/9]">
              <ImageWithFallback
                src={IMAGES.video}
                alt="Video creator cinematic sample illustration"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#091022]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.landing.howItWorksTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              {t.landing.howItWorksSubtitle}
            </p>
          </div>
          <div className="mt-12 grid md:grid-cols-3 gap-8">
            {[
              { title: t.landing.step1Title, desc: t.landing.step1Desc },
              { title: t.landing.step2Title, desc: t.landing.step2Desc },
              { title: t.landing.step3Title, desc: t.landing.step3Desc },
            ].map((step) => (
              <div key={step.title} className="pt-6 border-t border-slate-300 dark:border-slate-700">
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.landing.pricingTitle}
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              {t.landing.pricingSubtitle}
            </p>
          </div>

          <div className="mt-12 grid lg:grid-cols-3 gap-6">
            {/* Free */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-7 flex flex-col">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t.landing.freePlanTitle}
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {t.landing.freePlanDesc}
              </p>
              <div className="mt-6 flex items-baseline gap-2 tabular-nums">
                <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                  {t.landing.freePlanPrice}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · {pricing.freeCredits} credits
                </span>
              </div>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 flex-1">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> {pricing.freeCredits} free successful AI generations</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Use across Website, Poster, Logo & more</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> English, मराठी & हिंदी prompts</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Private cloud project saving</li>
              </ul>
              <button
                type="button"
                onClick={() => (user ? onEnterDashboard('overview') : onOpenAuth('signup'))}
                className="mt-8 w-full py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-sm font-medium transition-colors cursor-pointer"
              >
                {t.landing.getStartedFree}
              </button>
            </div>

            {/* Monthly ₹99 */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-7 flex flex-col">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {t.landing.monthlyPlanTitle}
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {t.landing.monthlyPlanDesc}
              </p>
              <div className="mt-6 flex items-baseline gap-2 tabular-nums">
                <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                  ₹{pricing.plans.monthly_99.priceInr}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  / {pricing.plans.monthly_99.durationDays} days
                </span>
              </div>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 flex-1">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Full AI Website & Web App Builder</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> AI Image, Poster & Logo Studios</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Social, Document, Presentation & Writer</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> ZIP, PNG, JPG, PDF, SVG & PPTX export</li>
              </ul>
              <button
                type="button"
                onClick={() => (user ? onEnterDashboard('subscription') : onOpenAuth('signup'))}
                className="mt-8 w-full py-2.5 rounded-lg border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {t.landing.subscribeNow}
              </button>
            </div>

            {/* Quarterly ₹249 */}
            <div className="rounded-xl border border-blue-500/80 bg-blue-600/[0.04] dark:bg-[#101C36] p-7 flex flex-col">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {t.landing.quarterlyPlanTitle}
                </h3>
                <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  {t.landing.popularLabel}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {t.landing.quarterlyPlanDesc}
              </p>
              <div className="mt-6 flex items-baseline gap-2 tabular-nums">
                <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                  ₹{pricing.plans.quarterly_249.priceInr}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  / {pricing.plans.quarterly_249.durationDays} days
                </span>
              </div>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-600 dark:text-slate-300 flex-1">
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Everything in Monthly Plan</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Save ₹48 compared to 3 renewals</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> Razorpay server-verified activation</li>
                <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-500 shrink-0" /> 90 days full studio access</li>
              </ul>
              <button
                type="button"
                onClick={() => (user ? onEnterDashboard('subscription') : onOpenAuth('signup'))}
                className="mt-8 w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {t.landing.subscribeNow}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.landing.faqTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t.landing.faqSubtitle}
            </p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-medium text-slate-900 dark:text-white text-sm sm:text-base">
                      {item.q[language]}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.a[language]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#050914] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div>
            <BrandMark />
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.landing.footerTagline}
            </p>
            <div className="mt-4">
              <LanguageSwitcher compact />
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              {t.landing.footerProduct}
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><button type="button" onClick={() => onEnterDashboard('website-builder')} className="hover:text-blue-500 cursor-pointer">{t.categories.website}</button></li>
              <li><button type="button" onClick={() => onEnterDashboard('image-generator')} className="hover:text-blue-500 cursor-pointer">{t.categories.image}</button></li>
              <li><button type="button" onClick={() => onEnterDashboard('poster-maker')} className="hover:text-blue-500 cursor-pointer">{t.categories.poster}</button></li>
              <li><button type="button" onClick={() => onEnterDashboard('logo-maker')} className="hover:text-blue-500 cursor-pointer">{t.categories.logo}</button></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              {t.landing.footerCompany}
            </h4>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><a href="#tools" className="hover:text-blue-500">{t.nav.exploreTools}</a></li>
              <li><a href="#pricing" className="hover:text-blue-500">{t.nav.pricing}</a></li>
              <li><a href="#faq" className="hover:text-blue-500">{t.nav.faq}</a></li>
              <li><button type="button" onClick={() => onOpenAuth('login')} className="hover:text-blue-500 cursor-pointer">{t.nav.login}</button></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              {t.landing.footerContact}
            </h4>
            <a
              href="mailto:support@createxai.studio"
              className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400 hover:text-blue-500"
            >
              <Mail className="w-4 h-4" />
              support@createxai.studio
            </a>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-500">
              © {new Date().getFullYear()} {t.landing.copyright}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
