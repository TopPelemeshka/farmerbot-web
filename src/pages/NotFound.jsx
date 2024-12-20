// src/pages/NotFound.jsx
import React from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useNavigate } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div style={{ width: '100vw', height: '100vh', display:'flex', flexDirection:'column', justifyContent:'center', alignItems:'center', backgroundColor: '#f0f2f5' }}>
      <Header />
      <div style={{ flex: '1 0 auto', padding: '1rem', textAlign: 'center' }}>
        <h2>404 - Страница не найдена</h2>
        <p>Извините, страница, которую вы ищете, не существует.</p>
        <button onClick={() => navigate('/')} style={{ padding: '0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#2196F3', color: '#fff', cursor: 'pointer' }}>Перейти на главную</button>
      </div>
      <Footer />
    </div>
  );
}
