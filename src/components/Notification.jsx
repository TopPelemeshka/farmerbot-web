// src/components/Notification.jsx
import React from 'react';

export default function Notification({ message, type, onClose }) {
  if (!message) return null;

  let backgroundClass = '';
  let borderClass = '';

  if (type === 'error') {
    backgroundClass = 'bg-red-100';
    borderClass = 'border-red-300';
  } else if (type === 'success') {
    backgroundClass = 'bg-green-100';
    borderClass = 'border-green-300';
  } else {
    backgroundClass = 'bg-blue-100';
    borderClass = 'border-blue-300';
  }

  return (
    <div
      className={`fixed bottom-5 right-5 z-50 min-w-[200px] p-4 rounded flex justify-between items-center 
        border ${backgroundClass} ${borderClass} drop-shadow-md`}
    >
      <span className="pr-3">{message}</span>
      <button
        onClick={onClose}
        className="bg-transparent border-none text-lg cursor-pointer hover:text-gray-600"
      >
        ✖️
      </button>
    </div>
  );
}


