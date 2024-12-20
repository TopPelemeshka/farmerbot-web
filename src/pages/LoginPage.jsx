// src/pages/LoginPage.jsx
import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import Notification from '../components/Notification';

export default function LoginPage() {
  const [key, setKey] = useState('');
  const { login, error } = useAuth();
  const [notification, setNotification] = useState({ message: '', type: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(key);
    if (error) {
      setNotification({ message: 'Неверный ключ.', type: 'error' });
    }
  };

  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  return (
    <div style={{
      display:'flex',
      flexDirection:'column',
      justifyContent:'center',
      alignItems:'center',
      height:'100vh',
      backgroundColor: '#f0f2f5'
    }}>
      <img src="/logo.png" alt="Лого" style={{ width:'100px', height:'100px', marginBottom:'1rem' }}/>
      <h1>ФермерБот</h1>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <input 
          placeholder="Введите API-ключ"
          value={key}
          onChange={e=>setKey(e.target.value)}
          style={{fontSize:'1.2rem', padding:'0.5rem', marginBottom:'1rem', width:'300px', borderRadius: '4px', border: '1px solid #ccc'}}
          required
        />
        <button type="submit" style={{fontSize:'1.2rem', padding:'0.5rem 1rem', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: '#fff', cursor: 'pointer'}}>OK</button>
      </form>
      {notification.message && <Notification message={notification.message} type={notification.type} onClose={closeNotification} />}
    </div>
  );
}
