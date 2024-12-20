// src/components/Panel.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Panel({ title, info, link, fullClickable }) {
  const navigate = useNavigate();
  const handleClick = () => {
    navigate(link);
  };

  return (
    <div style={{
      border:'1px solid #ccc',
      borderRadius:'8px',
      display:'flex',
      flexDirection:'column',
      justifyContent:'space-between',
      padding:'1rem',
      cursor: fullClickable ? 'pointer' : 'default',
      backgroundColor: '#fff',
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
    }}
    onClick={fullClickable ? handleClick : undefined}
    >
      <div>
        <h2 style={{margin:'0 0 1rem 0'}}>{title}</h2>
        <div style={{fontSize:'1.2rem'}}>{info}</div>
      </div>
      {!fullClickable && (
        <button onClick={handleClick} style={{marginTop:'1rem', width:'100%', padding:'0.5rem', fontSize:'1rem', cursor: 'pointer'}}>Подробнее</button>
      )}
    </div>
  );
}
