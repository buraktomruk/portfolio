import React, { useState, useEffect, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Skills from './components/Skills';
import Projects from './components/Projects';
import Education from './components/Education';
import Footer from './components/Footer';
const AIChatWidget = lazy(() => import('./components/AIChatWidget'));
import BackToTopButton from './components/BackToTopButton';
import { useTranslation } from 'react-i18next';

const App = () => {
  const { i18n } = useTranslation();
  const [currentLang, setCurrentLang] = useState(i18n.resolvedLanguage === 'de' ? 'de' : 'en');
  
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark' ||
        (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
      const totalScroll = document.documentElement.scrollTop;
      const windowHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scroll = `${totalScroll / windowHeight}`;
      setScrollProgress(Number(scroll) * 100);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
    // iOS Safari tints the top bar from this meta tag; keep it in sync with the page background.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkMode ? '#0f172a' : '#f8fafc');
  }, [darkMode]);

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
  };

  const changeLanguage = (lang) => {
    i18n.changeLanguage(lang);
    setCurrentLang(lang);
  };

  useEffect(() => {
    const language = i18n.resolvedLanguage === 'de' ? 'de' : 'en';
    document.documentElement.lang = language;
    setCurrentLang(language);
  }, [i18n.resolvedLanguage]);

  const scrollToSection = (id) => {
    const element = document.getElementById(id);
    if (element) {
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      element.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <div className="page-top-gradient-accent min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 dark:bg-slate-900 dark:text-slate-100 dark:selection:bg-blue-900 transition-colors duration-300">
      <div 
        className="fixed top-0 left-0 h-1 bg-gradient-to-r from-blue-500 to-purple-600 z-[100] transition-all duration-150 ease-out"
        style={{ width: `${scrollProgress}%` }}
      />
      <Navbar 
        isScrolled={isScrolled} 
        scrollToSection={scrollToSection} 
        darkMode={darkMode} 
        toggleDarkMode={toggleDarkMode} 
        changeLanguage={changeLanguage}
        currentLang={currentLang}
      />
      <Hero />
      <About />
      <Skills />
      <Education />
      <Projects />
      <Footer />
      <Suspense fallback={null}>
        <AIChatWidget />
      </Suspense>
      <BackToTopButton />
    </div>
  );
};

export default App;
