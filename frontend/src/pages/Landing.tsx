import { useState, useEffect } from 'react';
import { ArrowRight, Check, GraduationCap, ShieldCheck } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import DashboardPreview from '../components/landing/DashboardPreview';
import {
  QuickReportingMockup,
  NotificationsMockup,
  AnalyticsMockup,
  VotingMockup,
  SecurityMockup,
  MobileMockup,
} from '../components/landing/FeatureMockups';

const FEATURES = [
  {
    title: 'Quick Reporting',
    Visual: QuickReportingMockup,
    points: [
      'Submit a complaint in seconds with a short, focused form',
      'Attach up to 5 photos so staff see the problem straight away',
      'Follow its status from Pending to Resolved',
    ],
  },
  {
    title: 'Smart Notifications',
    Visual: NotificationsMockup,
    points: [
      'In-app alerts the moment your complaint is assigned or updated',
      'Email confirmation when you submit and when the status changes',
      'Admins can broadcast hostel-wide announcements',
    ],
  },
  {
    title: 'Analytics at a Glance',
    Visual: AnalyticsMockup,
    points: [
      'Live counts of pending, in-progress and resolved complaints',
      'Spot the most common problem areas by domain',
      'Helps wardens prioritise where staff time goes',
    ],
  },
  {
    title: 'Community Voting',
    Visual: VotingMockup,
    points: [
      'Upvote issues that affect you too',
      'Sort by votes to see what matters most to the hostel',
      'Popular problems get noticed and fixed sooner',
    ],
  },
  {
    title: 'Secure by Design',
    Visual: SecurityMockup,
    points: [
      'Hashed passwords and short-lived JWT sessions with refresh tokens',
      'Role-based access for students, admins and super admins',
      'Students can only edit their own complaints',
    ],
  },
  {
    title: 'Works on Any Device',
    Visual: MobileMockup,
    points: [
      'Responsive layout for phones, tablets and laptops',
      'Report an issue right where you spot it',
      'No app install needed, just open the site',
    ],
  },
];

const PORTALS = [
  {
    href: '/student-login',
    Icon: GraduationCap,
    title: 'Student Portal',
    desc: 'Report new issues, check the status of your complaints, upvote community concerns, and stay updated on resolutions.',
    cta: 'Student Login',
  },
  {
    href: '/admin-login',
    Icon: ShieldCheck,
    title: 'Admin & Staff',
    desc: 'Manage complaints for your category, assign staff, update progress, and send announcements to students.',
    cta: 'Admin Login',
  },
];

export default function Landing() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrollPercent = (scrollTop / scrollHeight) * 100;
      setScrollProgress(scrollPercent);
      setIsHeaderScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };


  return (
    <div className="min-h-screen bg-gray-50 overflow-x-hidden" style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}>
      {/* Scroll Progress Bar */}
      <div
        className="fixed top-0 left-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-600 z-50 transition-all duration-100"
        style={{ width: `${scrollProgress}%` }}
      />

      {/* Header */}
      <header
        className={`sticky top-0 z-40 bg-white/90 backdrop-blur transition-all duration-300 ${
          isHeaderScrolled ? 'py-3 shadow-md' : 'py-4 shadow-sm'
        }`}
      >
        <nav className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          <a href="/" className="no-underline">
            <BrandLogo />
          </a>
          <ul className="hidden md:flex gap-8 list-none items-center m-0">
            {[
              { id: 'process', label: 'How It Works' },
              { id: 'features', label: 'Features' },
            ].map((item) => (
              <li key={item.id}>
                <button
                  onClick={() => scrollToSection(item.id)}
                  className="text-gray-600 font-medium text-sm hover:text-indigo-600 transition-colors relative group border-none bg-transparent cursor-pointer"
                >
                  {item.label}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-indigo-600 group-hover:w-full transition-all duration-300" />
                </button>
              </li>
            ))}
            <li>
              <button
                onClick={() => scrollToSection('portals')}
                className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm border-none cursor-pointer hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/40 transition-all duration-200"
              >
                Get Started
              </button>
            </li>
          </ul>
        </nav>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 md:py-24 px-6">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-violet-700 to-indigo-800" />
        <div className="absolute -top-24 right-1/4 w-96 h-96 bg-violet-400/30 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-0 -left-16 w-80 h-80 bg-indigo-400/30 rounded-full blur-3xl animate-float-delayed" />

        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 lg:gap-16 items-center relative z-10">
          <div className="text-white">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider bg-white/10 ring-1 ring-white/20 px-3 py-1.5 rounded-full mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" /> Hostel complaint management
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight mb-5" style={{ fontFamily: "'Space Grotesk', sans-serif", letterSpacing: '-0.02em' }}>
              Making hostel life easier, one complaint at a time
            </h1>
            <p className="text-lg mb-9 text-indigo-100 leading-relaxed max-w-xl">
              Report issues, upvote what matters to your hostel, and follow every fix from pending to resolved. Built for students and the staff who look after them.
            </p>
            <div className="flex gap-4 flex-wrap">
              <button
                onClick={() => scrollToSection('portals')}
                className="flex items-center gap-2 bg-white text-indigo-700 px-7 py-3.5 rounded-xl font-semibold text-base border-none cursor-pointer hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200"
              >
                Get Started <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={() => scrollToSection('process')}
                className="bg-transparent text-white px-7 py-3.5 rounded-xl font-semibold text-base border-2 border-white/40 cursor-pointer hover:bg-white/10 hover:border-white transition-all duration-200"
              >
                How It Works
              </button>
            </div>
          </div>
          <DashboardPreview />
        </div>
      </section>

      {/* Choose Your Portal Section */}
      <section id="portals" className="py-20 px-6 bg-gray-50">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Choose Your Portal
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Select the login that matches your role in the hostel community
          </p>
        </div>

        {/* Both cards share one style so neither looks pre-selected */}
        <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {PORTALS.map(({ href, Icon, title, desc, cta }) => (
            <a
              key={href}
              href={href}
              className="group flex flex-col bg-white border border-gray-200 rounded-2xl p-10 shadow-sm transition-all duration-300 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-1.5 no-underline focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200"
            >
              <span className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-6 transition-colors duration-300 group-hover:bg-indigo-600 group-hover:text-white">
                <Icon className="w-8 h-8" />
              </span>
              <h3 className="text-2xl font-bold text-gray-900 mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                {title}
              </h3>
              <p className="text-gray-600 leading-relaxed mb-8 flex-1">{desc}</p>
              <span className="w-full bg-gradient-to-r from-indigo-500 to-violet-600 text-white px-6 py-3.5 rounded-xl font-semibold text-base flex items-center justify-center gap-2 transition-shadow duration-300 group-hover:shadow-lg group-hover:shadow-indigo-500/30">
                {cta} <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="process" className="py-20 px-6 bg-white">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            How It Works
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            A simple three-step process from problem to solution
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {[
            { num: '1', title: 'Submit', desc: 'Students report issues through the portal with details and optional photos' },
            { num: '2', title: 'Track', desc: 'Admins assign complaints to staff and update progress as work happens' },
            { num: '3', title: 'Resolve', desc: 'Once fixed, students get an in-app notification and an email' },
          ].map((step) => (
            <div key={step.num} className="bg-gray-50 border border-gray-100 rounded-2xl p-8 text-center transition-all duration-300 hover:border-indigo-200 hover:bg-white hover:shadow-lg hover:shadow-indigo-500/10 hover:-translate-y-1">
              <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-violet-600 text-white rounded-full flex items-center justify-center font-bold text-xl mx-auto mb-5 shadow-md shadow-indigo-500/30">
                {step.num}
              </div>
              <h4 className="text-2xl font-semibold text-gray-900 mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                {step.title}
              </h4>
              <p className="text-gray-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-6 bg-gray-50">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
            Features That Matter
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Everything you need to manage hostel operations effectively
          </p>
        </div>

        <div className="max-w-6xl mx-auto divide-y divide-gray-200/70">
          {FEATURES.map(({ title, Visual, points }, i) => (
            <div key={title} className="grid md:grid-cols-2 gap-10 lg:gap-16 items-center py-12 first:pt-0 last:pb-0">
              {/* alternate sides on desktop; visual always first on mobile */}
              <div className={`w-full max-w-lg mx-auto ${i % 2 === 1 ? 'md:order-2' : ''}`}>
                <Visual />
              </div>
              <div>
                <h3 className="text-3xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                  {title}
                </h3>
                <ul className="space-y-3.5 list-none p-0">
                  {points.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-gray-700 leading-relaxed">
                      <span className="flex items-center justify-center w-6 h-6 bg-indigo-50 text-indigo-600 rounded-full flex-shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-14 px-6">
        <div className="max-w-6xl mx-auto flex flex-col items-center text-center">
          <BrandLogo dark />
          <p className="text-sm mt-6 opacity-70">Built by students, for students</p>
          <p className="text-sm mt-2 opacity-70">© {new Date().getFullYear()} Trouble Trackers. All rights reserved.</p>
        </div>
      </footer>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) translateX(0px); }
          33% { transform: translateY(-30px) translateX(20px); }
          66% { transform: translateY(20px) translateX(-20px); }
        }
        .animate-float {
          animation: float 20s infinite ease-in-out;
        }
        .animate-float-delayed {
          animation: float 20s infinite ease-in-out 3s;
        }
      `}</style>
    </div>
  );
}