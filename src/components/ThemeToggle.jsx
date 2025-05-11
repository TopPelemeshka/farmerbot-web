// src/components/ThemeToggle.jsx
import React, { useState, useEffect } from 'react';
import { IconSunFilled, IconMoonFilled } from '@tabler/icons-react';

const ThemeToggle = () => {
  // --- НАЧАЛО ИЗМЕНЕНИЙ ДЛЯ ТЕМЫ ПО УМОЛЧАНИЮ ---
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      const storedTheme = localStorage.getItem('theme');
      if (storedTheme) return storedTheme;
      // Если тема не сохранена, по умолчанию устанавливаем 'dark'
      return 'dark'; // <--- ИЗМЕНЕНО: 'light' на 'dark'
    }
    // Для SSR или случаев, когда window не доступен (хотя в CSR это редкость для этой логики)
    return 'dark'; // <--- ИЗМЕНЕНО: 'light' на 'dark'
  });
  // --- КОНЕЦ ИЗМЕНЕНИЙ ДЛЯ ТЕМЫ ПО УМОЛЧАНИЮ ---

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('theme', theme);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const isDark = theme === 'dark';

  return (
    <button
      onClick={toggleTheme}
      className={`relative inline-flex items-center h-6 rounded-full w-11 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-primary-dark dark:focus:ring-offset-primary focus:ring-green-400 dark:focus:ring-green-500 ${
        isDark ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'
      }`}
      aria-pressed={isDark}
      title={isDark ? 'Переключить на светлую тему' : 'Переключить на темную тему'}
    >
      <span className="sr-only">Переключить тему</span>
      <span
        className={`inline-block w-4 h-4 transform bg-white dark:bg-gray-300 rounded-full transition-transform duration-200 ease-in-out ${
          isDark ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
      <span
        className={`absolute left-1 top-1/2 -translate-y-1/2 transition-opacity duration-200 ease-in-out ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <IconSunFilled size={14} className="text-yellow-500" />
      </span>
      <span
        className={`absolute right-1 top-1/2 -translate-y-1/2 transition-opacity duration-200 ease-in-out ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <IconMoonFilled size={14} className="text-slate-800" />
      </span>
    </button>
  );
};

export default ThemeToggle;