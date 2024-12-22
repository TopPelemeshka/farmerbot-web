// src/components/Panel.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Panel({ title, info, link, fullClickable }) {
  const navigate = useNavigate();
  const handleClick = () => {
    navigate(link);
  };

  return (
    <div
      className={`
        border border-gray-200 bg-white rounded p-4 flex flex-col justify-between 
        transition-shadow 
        ${fullClickable ? 'cursor-pointer hover:shadow-lg' : 'hover:shadow-md'}
      `}
      onClick={fullClickable ? handleClick : undefined}
    >
      <div>
        <h2 className="m-0 mb-4 text-lg font-semibold">{title}</h2>
        <div className="text-base">{info}</div>
      </div>
      {!fullClickable && (
        <button
          onClick={handleClick}
          className="mt-4 w-full px-3 py-2 text-base bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
        >
          Подробнее
        </button>
      )}
    </div>
  );
}
