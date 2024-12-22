// src/components/Layout.jsx
import React from 'react';
import Header from './Header';
import Footer from './Footer';

/**
 * Общий Layout, который оборачивает каждую страницу.
 * Здесь можно расположить Header, Footer и общие стили контейнера.
 */
export default function Layout({ children }) {
  return (
    <div className="layout-container" style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      backgroundColor: '#f0f2f5',
    }}>
      <Header />
      {/* Основной контент */}
      <div style={{ flex: '1 0 auto', padding: '1rem', overflow: 'auto' }}>
        {children}
      </div>
      <Footer />
    </div>
  );
}
