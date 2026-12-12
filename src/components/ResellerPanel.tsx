import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthLogin } from './AuthLogin';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

/**
 * Panel Revendeur — /reseller/:slug
 * 1. Charge le panel par slug
 * 2. Vérifie statut / expiration
 * 3. Affiche login ou dashboard isolé
 */
export const ResellerPanel: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  const [tokens, setTokens] = useState<any[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [tokenQuota, setTokenQuota] = useState('10');
  const [creating, setCreating] = useState(false);
  const [loadingTokens, setLoadingTokens] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoadingTokens(true);
      try {
        const q = query(
          collection(db, 'access_tokens'),
          where('ownerUid', '==', user.uid)
        );
        const snap = await getDocs(q);
        setTokens(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingTokens(false);
      }
    })();
  }, [user]);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      try {
        // Recherche par slug (collection reseller_panels)
        // Note : en production utiliser une query ou un index
        const q = await getDoc(doc(db, 'reseller_panels', slug)); // ou query
        if (!q.exists()) {
          // Fallback : chercher par champ slug
          setError('Panel introuvable');
          setLoading(false);
          return;
        }
        const data = q.data();
        if (data.status !== 'active') {
          setError(`Panel ${data.status}`);
          setLoading(false);
          return;
        }
        setPanel({ id: q.id, ...data });
      } catch (e: any) {
        setError(e.message || 'Erreur de chargement');
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  if (loading) {
    return <div className="p-8 text-center">Chargement du panel…</div>;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0D0A11]">
        <div className="text-center space-y-3">
          <h2 className="text-xl font-bold text-rose-500">Panel inaccessible</h2>
          <p className="text-slate-500">{error}</p>
          <button onClick={() => navigate('/')} className="text-pink-500 underline">Retour</button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0D0A11] flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold">{panel?.name || 'Panel Revendeur'}</h1>
            <p className="text-sm text-slate-500">/{slug}</p>
          </div>
          <AuthLogin
            onLoginSuccess={() => {
              // Auth state will update
            }}
            onError={(msg) => alert(msg)}
          />
        </div>
      </div>
    );
  }

  const handleCreateToken = async () => {
    if (!tokenName || !user) return;
    setCreating(true);
    try {
      const functions = getFunctions();
      const createFn = httpsCallable(functions, 'createToken');
      const result = await createFn({
        name: tokenName,
        type: 'individual',
        quotaGb: Number(tokenQuota),
        maxDevices: 1,
        maxSimultaneous: 1,
      });
      const data = result.data as any;
      alert(`Token créé : ${data.token}`);
      setTokenName('');
      // Reload tokens
      const q = query(collection(db, 'access_tokens'), where('ownerUid', '==', user.uid));
      const snap = await getDocs(q);
      setTokens(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e: any) {
      alert(e.message || 'Erreur création token');
    } finally {
      setCreating(false);
    }
  };

  // Dashboard isolé (placeholder — filtrage réel par claims/ownerUid)
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0D0A11] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{panel?.name}</h1>
            <p className="text-sm text-slate-500">Panel revendeur · {slug}</p>
          </div>
          <button
            onClick={() => auth.signOut()}
            className="px-4 py-2 rounded-lg bg-rose-500 text-white text-sm"
          >
            Déconnexion
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#15101A] rounded-2xl p-5 border">
            <p className="text-xs text-slate-500">Quota attribué</p>
            <p className="text-2xl font-bold">—</p>
          </div>
          <div className="bg-white dark:bg-[#15101A] rounded-2xl p-5 border">
            <p className="text-xs text-slate-500">Tokens créés</p>
            <p className="text-2xl font-bold">—</p>
          </div>
          <div className="bg-white dark:bg-[#15101A] rounded-2xl p-5 border">
            <p className="text-xs text-slate-500">Statut</p>
            <p className="text-2xl font-bold text-emerald-500">Actif</p>
          </div>
        </div>

        <div className="bg-white dark:bg-[#15101A] rounded-2xl p-6 border">
          <h2 className="font-bold mb-4">Créer un token</h2>
          <div className="flex gap-2 mb-6">
            <input
              value={tokenName}
              onChange={e => setTokenName(e.target.value)}
              placeholder="Nom du token"
              className="flex-1 px-3 py-2 rounded-lg border text-sm"
            />
            <input
              value={tokenQuota}
              onChange={e => setTokenQuota(e.target.value)}
              placeholder="Quota (Go)"
              type="number"
              className="w-24 px-3 py-2 rounded-lg border text-sm"
            />
            <button
              onClick={handleCreateToken}
              disabled={creating}
              className="px-4 py-2 bg-pink-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
            >
              {creating ? '…' : 'Créer'}
            </button>
          </div>

          <h2 className="font-bold mb-4">Mes tokens ({tokens.length})</h2>
          {loadingTokens ? (
            <p className="text-sm text-slate-500">Chargement…</p>
          ) : tokens.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun token créé pour le moment.</p>
          ) : (
            <div className="space-y-2">
              {tokens.map(t => {
                const used = t.consumedBytes || 0;
                const total = t.quotaBytes || 1;
                const pct = Math.min(100, Math.round((used / total) * 100));
                return (
                  <div key={t.id} className="border-b border-slate-100 dark:border-slate-800 py-3 space-y-1">
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-medium">{t.name}</span>
                      <span className="font-mono text-xs text-pink-500">{t.token?.slice(0, 18)}…</span>
                      <span className={`text-xs font-semibold ${t.status === 'active' ? 'text-emerald-500' : 'text-rose-500'}`}>{t.status}</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                      <div className="bg-pink-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>{(used / (1024*1024*1024)).toFixed(2)} / {(total / (1024*1024*1024)).toFixed(1)} Go</span>
                      <button
                        onClick={async () => {
                          try {
                            const functions = getFunctions();
                            const suspendFn = httpsCallable(functions, 'suspendToken');
                            const action = t.status === 'active' ? 'suspend' : 'reactivate';
                            await suspendFn({ tokenId: t.id, action });
                            // Reload
                            const q = query(collection(db, 'access_tokens'), where('ownerUid', '==', user.uid));
                            const snap = await getDocs(q);
                            setTokens(snap.docs.map(d => ({ id: d.id, ...d.data() })));
                          } catch (e: any) {
                            alert(e.message || 'Erreur');
                          }
                        }}
                        className="text-rose-500 hover:underline"
                      >
                        {t.status === 'active' ? 'Suspendre' : 'Réactiver'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
