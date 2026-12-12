import React, { useState } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from '../firebase';

interface AuthLoginProps {
  onLoginSuccess: (role: string, uid: string) => void;
  onError: (msg: string) => void;
}

export const AuthLogin: React.FC<AuthLoginProps> = ({ onLoginSuccess, onError }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!username || !password) {
      onError('Identifiant et mot de passe requis');
      return;
    }
    setLoading(true);
    try {
      const functions = getFunctions();
      const loginFn = httpsCallable(functions, 'loginWithUsernamePassword');
      const result = await loginFn({ username, password });
      const data = result.data as { customToken: string; role: string; uid: string };

      await signInWithCustomToken(auth, data.customToken);
      onLoginSuccess(data.role, data.uid);
    } catch (err: any) {
      const msg = err.message || 'Échec de connexion';
      onError(msg.includes('Invalid credentials') ? 'Identifiants incorrects' : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 380, margin: '40px auto', padding: 24, background: '#1a1a1a', borderRadius: 12, color: '#fff' }}>
      <h2 style={{ textAlign: 'center', marginBottom: 24 }}>SHIFU VPN — Accès Admin / Revendeur</h2>
      <input
        type="text"
        placeholder="Identifiant"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 12, borderRadius: 8, border: '1px solid #333', background: '#222', color: '#fff' }}
      />
      <div style={{ position: 'relative' }}>
        <input
          type={showPassword ? 'text' : 'password'}
          placeholder="Mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ width: '100%', padding: 12, marginBottom: 16, borderRadius: 8, border: '1px solid #333', background: '#222', color: '#fff' }}
        />
      </div>
      <button
        onClick={handleLogin}
        disabled={loading}
        style={{ width: '100%', padding: 14, background: '#e11d48', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer' }}
      >
        {loading ? 'Connexion…' : 'Se connecter'}
      </button>
      <p style={{ fontSize: 12, color: '#888', textAlign: 'center', marginTop: 16 }}>
        Accès réservé au Super Administrateur et aux Revendeurs.
      </p>
    </div>
  );
};
