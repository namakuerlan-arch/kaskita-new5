'use client';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDaftar = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setMessage('❌ Email dan password wajib diisi!');
      return;
    }
    if (password.length < 6) {
      setMessage('❌ Password minimal 6 karakter!');
      return;
    }
    setLoading(true);
    setMessage('');
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) {
      setMessage('❌ ' + error.message);
    } else {
      setMessage('✅ Daftar berhasil! Silakan login.');
    }
    setLoading(false);
  };

  const handleMasuk = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setMessage('❌ Email dan password wajib diisi!');
      return;
    }
    setLoading(true);
    setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage('❌ ' + error.message);
    } else {
      setMessage('✅ Login berhasil!');
      window.location.href = '/dashboard';
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#f5f5f5' }}>
      <form style={{ background: '#fff', padding: 32, borderRadius: 12, width: 360, boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
        <h2 style={{ marginBottom: 24 }}>💚 KasKita</h2>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={{ width: '100%', padding: 12, marginBottom: 12, border: '1px solid #ccc', borderRadius: 6, boxSizing: 'border-box' }}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={{ width: '100%', padding: 12, marginBottom: 16, border: '1px solid #ccc', borderRadius: 6, boxSizing: 'border-box' }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={handleMasuk} disabled={loading} style={{ flex: 1, background: '#1a7f5c', color: '#fff', padding: '10px 16px', borderRadius: 6, border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
            {loading ? 'Proses...' : 'Masuk'}
          </button>
          <button type="button" onClick={handleDaftar} disabled={loading} style={{ flex: 1, padding: '10px 16px', borderRadius: 6, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' }}>
            Daftar
          </button>
        </div>
        {message && <p style={{ marginTop: 16, color: message.includes('❌') ? 'red' : 'green' }}>{message}</p>}
      </form>
    </div>
  );
}
