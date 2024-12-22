// src/pages/NotFound.jsx
import React from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useNavigate } from 'react-router-dom';

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="w-screen h-screen flex flex-col bg-gray-100">
      <Header />
      <div className="flex-1 p-4 flex flex-col justify-center items-center text-center">
        <h2 className="text-2xl font-semibold mb-2">404 - Страница не найдена</h2>
        <p className="mb-4">Извините, страница, которую вы ищете, не существует.</p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Перейти на главную
        </button>
      </div>
      <Footer />
    </div>
  );
}
