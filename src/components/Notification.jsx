// src/components/Notification.jsx
import React from 'react';

export default function Notification({ message, type, onClose }) {
  if (!message) return null;

  const backgroundColor = type === 'error' ? '#f8d7da' :
                          type === 'success' ? '#d4edda' :
                          '#d1ecf1';
  const borderColor = type === 'error' ? '#f5c6cb' :
                      type === 'success' ? '#c3e6cb' :
                      '#bee5eb';

  return (
    <div style={{
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      backgroundColor,
      border: `1px solid ${borderColor}`,
      padding: '1rem',
      borderRadius: '5px',
      zIndex: 1000,
      minWidth: '200px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
    }}>
      <span>{message}</span>
      <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1rem' }}>✖️</button>
    </div>
  );
}
