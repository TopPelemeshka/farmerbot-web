// src/components/Header.jsx
import React from 'react';
import { useAuth } from '../hooks/useAuth';

export default function Header() {
  const { key, role, logout } = useAuth();

  const getRoleIcon = (r) => {
    if(!r) return '❌';
    switch(r) {
      case 'admin': return '👑';
      case 'management': return '🛠️';
      case 'read_only': return '👀';
      default: return '❓';
    }
  };

  return (
    <header style={{
      display:'flex',
      justifyContent:'space-between',
      alignItems:'center',
      padding:'1rem',
      borderBottom:'1px solid #ccc',
      backgroundColor: '#f5f5f5'
    }}>
      <div style={{display:'flex', alignItems:'center'}}>
        <img src="/logo.png" alt="Лого" style={{width:'50px', height:'50px', marginRight:'1rem'}} />
        <h1 style={{fontSize:'1.5rem'}}>ФермерБот</h1>
      </div>
      <div style={{display:'flex', alignItems:'center', position:'relative'}}>
        <input 
          value={key || ''}
          readOnly
          style={{fontSize:'1rem', padding:'0.5rem', marginRight:'1rem', width:'300px'}}
        />
        <span style={{marginRight:'1rem'}}>{getRoleIcon(role)}</span>
        <button onClick={logout} style={{fontSize:'1rem', padding:'0.5rem 1rem'}}>Выход</button>
      </div>
    </header>
  );
}
