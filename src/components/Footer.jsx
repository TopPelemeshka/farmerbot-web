// src/components/Footer.jsx
import React from 'react';

export default function Footer() {
  return (
    <footer className="relative w-full flex justify-between items-center p-4 border-t bg-green-100/80 text-gray-700 text-sm">
      <div>©2024 ФермерБот. Все права защищены.</div>
      <a
        href="/documentation"
        target="_blank"
        rel="noopener noreferrer"
        className="px-3 py-1 border border-gray-600 rounded no-underline text-gray-700 hover:bg-white hover:text-black transition-colors"
      >
        Документация
      </a>
    </footer>
  );
}
