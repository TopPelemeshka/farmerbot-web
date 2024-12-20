// src/components/Footer.jsx
import React from 'react';

export default function Footer() {
  return (
    <footer style={{
      position:'relative',
      bottom:0,
      width:'100%',
      display:'flex',
      justifyContent:'space-between',
      alignItems:'center',
      padding:'1rem',
      borderTop:'1px solid #ccc',
      backgroundColor: '#f5f5f5'
    }}>
      <div>
        ©2024 ФермерБот. Все права защищены.
      </div>
      <a href="/api-docs" target="_blank" rel="noopener noreferrer" style={{padding:'0.5rem 1rem', border:'1px solid #333', borderRadius: '4px', textDecoration: 'none', color: '#333'}}>Документация</a>
    </footer>
  );
}
