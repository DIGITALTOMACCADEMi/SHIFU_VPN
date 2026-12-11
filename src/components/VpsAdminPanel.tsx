import React, { useEffect, useMemo, useState } from 'react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Edit3,
  Globe,
  Infinity as InfinityIcon,
  Key,
  Lock,
  LogIn,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  Radio,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  Server,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  addDaysIso,
  buildSshUri,
  DEFAULT_SSH_DAYS,
  DEFAULT_SSH_HOST,
  DEFAULT_SSH_LIMIT,
  DEFAULT_SSH_PASS,
  DEFAULT_SSH_PAYLOAD,
  DEFAULT_SSH_PORT,
  DEFAULT_SSH_REMARK,
  DEFAULT_SSH_USER,
  DEFAULT_UDPGW_PORT,
  formatBytes,
  formatDarkTunnelString,
  isValidAppId,
  parseDarkTunnelLine,
} from '../utils/ssh';

export type VpnProtocol = 'SSH-PAYLOAD' | 'SLOWDNS';

export type AdminRole = 'superadmin' | 'reseller';

export interface VpnClientRecord {
  clientId: string;
  clientName: string;
  remark: string;
  sshHost: string;
  sshPort: number;
  udpgwPort: number;
  sshUser: string;
  sshPass: string;
  payload: string;
  maxConnections: number;
  quotaGb: number;
  quotaBytes: number;
  consumedBytes: number;
  expireDate: string;
  status: 'active' | 'suspended';
  locked: boolean;
  usageKey: string;
  configRevision: number;
  serverRevision?: number;
  serverNotice?: string;
  protocol?: VpnProtocol;
  slowDnsNameserver?: string;
  slowDnsPubkey?: string;
  slowDnsResolver?: string;
  slowDnsSshPort?: number;
  ownerUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AdminRecord {
  uid: string;
  email: string;
  label: string;
  role: AdminRole;
  status: 'active' | 'suspended';
  quotaPackage: string;
  quotaBytesLimit: number; // -1 = unlimited
  quotaBytesUsed: number;
  maxClients: number; // 0 = unlimited
  createdBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface VpsAdminPanelProps {
  user: User | null;
  authReady: boolean;
  simulatorAppId: string;
  onShowToast: (msg: string) => void;
  onJumpToClientSimulator: () => void;
}

/** Emails super-admin hardcodés (admin principal) */
const SUPER_ADMIN_EMAILS = [
  'joeltomdark@gmail.com',
  'djiogofoyet@gmail.com',
  'djiogojunior3@gmail.com',
  'orangevpnkcorptech@gmail.com',
];

/** Rétrocompat — mêmes emails */
const ADMIN_EMAILS = SUPER_ADMIN_EMAILS;

/** Packages de quotas prédéfinis pour les revendeurs */
const QUOTA_PACKAGES: Record<string, number> = {
  unlimited: -1,
  '100gb': 100 * 1024 * 1024 * 1024,
  '200gb': 200 * 1024 * 1024 * 1024,
  '500gb': 500 * 1024 * 1024 * 1024,
  '1tb': 1024 * 1024 * 1024 * 1024,
};

/** Mot de passe d'accès sécurisé à l'espace admin (panel) */
const ADMIN_PANEL_PASSWORD = 'JOELSHIFUTOM1';

const SERVER_LIFESPAN_DAYS = 5;
const SERVER_ROTATION_DAYS = 4;

/** Encode un objet JSON en token shifu://config/... importable par l'APK */
function buildShifuConfigToken(payload: Record<string, unknown>): string {
  const json = JSON.stringify(payload);
  // base64url (sans padding) pour coller proprement dans un URI
  const b64 = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `shifu://config/${b64}`;
}

export const VpsAdminPanel: React.FC<VpsAdminPanelProps> = ({
  user,
  authReady,
  simulatorAppId,
  onShowToast,
  onJumpToClientSimulator,
}) => {
  const [isAdminVerified, setIsAdminVerified] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(true);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [signInError, setSignInError] = useState<string>('');
  // Accès sécurisé par mot de passe (JOELSHIFUTOM1) — session locale panel
  const [passwordUnlocked, setPasswordUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('shifu_admin_pw') === '1';
    } catch {
      return false;
    }
  });
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Multi-revendeur : rôle + document admin + liste revendeurs
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [myAdminDoc, setMyAdminDoc] = useState<AdminRecord | null>(null);
  const [resellers, setResellers] = useState<AdminRecord[]>([]);
  const [loadingResellers, setLoadingResellers] = useState<boolean>(false);
  const [resellerEmail, setResellerEmail] = useState<string>('');
  const [resellerLabel, setResellerLabel] = useState<string>('');
  const [resellerUid, setResellerUid] = useState<string>('');
  const [resellerPackage, setResellerPackage] = useState<string>('200gb');
  const [resellerCustomGb, setResellerCustomGb] = useState<string>('100');
  const [resellerMaxClients, setResellerMaxClients] = useState<number>(0);
  const [creatingReseller, setCreatingReseller] = useState<boolean>(false);
  const [confirmSuspendUid, setConfirmSuspendUid] = useState<string | null>(null);

  // Active Master Server state (already ordered for one-click user activation & 4-day rotation)
  const [activeRemark, setActiveRemark] = useState<string>(DEFAULT_SSH_REMARK);
  const [activeSshHost, setActiveSshHost] = useState<string>(DEFAULT_SSH_HOST);
  const [activeSshPort, setActiveSshPort] = useState<number>(DEFAULT_SSH_PORT);
  const [activeUdpgwPort, setActiveUdpgwPort] = useState<number>(DEFAULT_UDPGW_PORT);
  const [activeSshUser, setActiveSshUser] = useState<string>(DEFAULT_SSH_USER);
  const [activeSshPass, setActiveSshPass] = useState<string>(DEFAULT_SSH_PASS);
  const [activePayload, setActivePayload] = useState<string>(DEFAULT_SSH_PAYLOAD);
  const [activeExpiryDays, setActiveExpiryDays] = useState<number>(DEFAULT_SSH_DAYS);
  const [serverRevision, setServerRevision] = useState<number>(1);
  const [serverRotatedAt, setServerRotatedAt] = useState<string>(() => new Date().toISOString());

  // Server Replacement Form (4-day rotation interface)
  const [serverLineInput, setServerLineInput] = useState<string>(() =>
    formatDarkTunnelString(DEFAULT_SSH_HOST, DEFAULT_SSH_PORT, DEFAULT_SSH_USER, DEFAULT_SSH_PASS)
  );
  const [serverRemarkInput, setServerRemarkInput] = useState<string>(DEFAULT_SSH_REMARK);
  const [serverUdpgwInput, setServerUdpgwInput] = useState<number>(DEFAULT_UDPGW_PORT);
  const [serverPayloadInput, setServerPayloadInput] = useState<string>(DEFAULT_SSH_PAYLOAD);
  const [serverNotifInput, setServerNotifInput] = useState<string>(
    'Nouveau serveur SSH activé ! Reconnexion automatique sur le nouveau serveur.'
  );
  const [rotatingServer, setRotatingServer] = useState<boolean>(false);
  const [serverFormError, setServerFormError] = useState<string>('');
  const [touchedServerEditor, setTouchedServerEditor] = useState<boolean>(false);

  // Quick User Activation Form (ID only + optional name/days/quota, locked by default)
  const [clientIdInput, setClientIdInput] = useState<string>('');
  const [clientNameInput, setClientNameInput] = useState<string>('');
  const [isUnlimitedInput, setIsUnlimitedInput] = useState<boolean>(true);
  const [quotaGbInput, setQuotaGbInput] = useState<string>('5');
  const [maxConnectionsInput, setMaxConnectionsInput] = useState<number>(DEFAULT_SSH_LIMIT);
  const [expireDaysInput, setExpireDaysInput] = useState<number>(DEFAULT_SSH_DAYS);
  const [lockConfigInput, setLockConfigInput] = useState<boolean>(true);
  const [protocolInput, setProtocolInput] = useState<VpnProtocol>('SSH-PAYLOAD');
  const [slowDnsNsInput, setSlowDnsNsInput] = useState<string>('');
  const [slowDnsPubkeyInput, setSlowDnsPubkeyInput] = useState<string>('');
  const [slowDnsResolverInput, setSlowDnsResolverInput] = useState<string>('1.1.1.1');
  const [slowDnsSshPortInput, setSlowDnsSshPortInput] = useState<number>(22);
  const [submittingClient, setSubmittingClient] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  // Live clients list
  const [clients, setClients] = useState<VpnClientRecord[]>([]);
  const [loadingClients, setLoadingClients] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'expired'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit modal state
  const [editingClient, setEditingClient] = useState<VpnClientRecord | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editRemark, setEditRemark] = useState<string>('');
  const [editServerLine, setEditServerLine] = useState<string>('');
  const [editUdpgwPort, setEditUdpgwPort] = useState<number>(7300);
  const [editPayload, setEditPayload] = useState<string>('');
  const [editMaxConnections, setEditMaxConnections] = useState<number>(1);
  const [editUnlimited, setEditUnlimited] = useState<boolean>(true);
  const [editQuotaGb, setEditQuotaGb] = useState<string>('5');
  const [editExpireDate, setEditExpireDate] = useState<string>('');
  const [editLocked, setEditLocked] = useState<boolean>(true);
  const [editResetUsage, setEditResetUsage] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  // Parsed preview of the server line in the replacement form
  const parsedServerLine = useMemo(() => parseDarkTunnelLine(serverLineInput), [serverLineInput]);

  // Verify admin privileges once auth state resolves
  // Super-admin hardcodé, document admins/{uid}, ou session mot de passe JOELSHIFUTOM1
  useEffect(() => {
    let active = true;
    const verifyRole = async () => {
      if (!authReady) return;

      if (!user) {
        if (active) {
          setIsAdminVerified(passwordUnlocked);
          setAdminRole(passwordUnlocked ? 'superadmin' : null);
          setMyAdminDoc(null);
          setCheckingAdmin(false);
        }
        return;
      }

      setCheckingAdmin(true);
      const email = (user.email || '').toLowerCase();

      // 1) Super-admin hardcodé
      if (user.emailVerified && SUPER_ADMIN_EMAILS.includes(email)) {
        if (active) {
          setIsAdminVerified(true);
          setAdminRole('superadmin');
          setMyAdminDoc(null);
          setCheckingAdmin(false);
        }
        return;
      }

      // 2) Document admins/{uid}
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (active) {
          if (adminSnap.exists()) {
            const d = adminSnap.data() as AdminRecord;
            if (d.status === 'active' && (d.role === 'superadmin' || d.role === 'reseller')) {
              setIsAdminVerified(true);
              setAdminRole(d.role);
              setMyAdminDoc({ ...d, uid: user.uid });
            } else {
              setIsAdminVerified(false);
              setAdminRole(null);
              setMyAdminDoc(null);
            }
          } else {
            setIsAdminVerified(false);
            setAdminRole(null);
            setMyAdminDoc(null);
          }
          setCheckingAdmin(false);
        }
      } catch {
        if (active) {
          setIsAdminVerified(false);
          setAdminRole(null);
          setMyAdminDoc(null);
          setCheckingAdmin(false);
        }
      }
    };

    verifyRole();
    return () => {
      active = false;
    };
  }, [user, authReady, passwordUnlocked]);

  // Listen to Master VPS Settings & Connected Users in real time
  useEffect(() => {
    // Firestore temps réel nécessite une session Google (rules isAdmin)
    if (!authReady || !user || !isAdminVerified) {
      setClients([]);
      return;
    }

    setLoadingClients(true);

    const settingsRef = doc(db, 'vps_settings', 'default');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const r = typeof d.defaultRemark === 'string' && d.defaultRemark.trim() ? d.defaultRemark : DEFAULT_SSH_REMARK;
          const h = typeof d.defaultSshHost === 'string' && d.defaultSshHost.trim() ? d.defaultSshHost : DEFAULT_SSH_HOST;
          const p = typeof d.defaultSshPort === 'number' && d.defaultSshPort > 0 ? d.defaultSshPort : DEFAULT_SSH_PORT;
          const uPort = typeof d.defaultUdpgwPort === 'number' && d.defaultUdpgwPort >= 0 ? d.defaultUdpgwPort : DEFAULT_UDPGW_PORT;
          const u = typeof d.defaultSshUser === 'string' && d.defaultSshUser.trim() ? d.defaultSshUser : DEFAULT_SSH_USER;
          const pw = typeof d.defaultSshPass === 'string' && d.defaultSshPass.trim() ? d.defaultSshPass : DEFAULT_SSH_PASS;
          const pay = typeof d.defaultPayload === 'string' && d.defaultPayload.trim() ? d.defaultPayload : DEFAULT_SSH_PAYLOAD;
          const expDays = typeof d.defaultExpiryDays === 'number' && d.defaultExpiryDays > 0 ? d.defaultExpiryDays : DEFAULT_SSH_DAYS;
          const sRev = typeof d.serverRevision === 'number' && d.serverRevision >= 1 ? d.serverRevision : 1;
          const sRot = typeof d.serverRotatedAt === 'string' && d.serverRotatedAt ? d.serverRotatedAt : new Date().toISOString();

          setActiveRemark(r);
          setActiveSshHost(h);
          setActiveSshPort(p);
          setActiveUdpgwPort(uPort);
          setActiveSshUser(u);
          setActiveSshPass(pw);
          setActivePayload(pay);
          setActiveExpiryDays(expDays);
          setServerRevision(sRev);
          setServerRotatedAt(sRot);

          if (!touchedServerEditor) {
            setServerLineInput(formatDarkTunnelString(h, p, u, pw));
            setServerRemarkInput(r);
            setServerUdpgwInput(uPort);
            setServerPayloadInput(pay);
            if (typeof d.serverNotifMessage === 'string' && d.serverNotifMessage.trim()) {
              setServerNotifInput(d.serverNotifMessage);
            }
          }
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'vps_settings/default');
      }
    );

    const clientsQuery = query(collection(db, 'vpn_clients'), limit(200));
    const unsubClients = onSnapshot(
      clientsQuery,
      (snapshot) => {
        const list: VpnClientRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            clientId: String(data.clientId || d.id),
            clientName: String(data.clientName || ''),
            remark: String(data.remark || DEFAULT_SSH_REMARK),
            sshHost: String(data.sshHost || DEFAULT_SSH_HOST),
            sshPort: Number(data.sshPort || DEFAULT_SSH_PORT),
            udpgwPort: Number(data.udpgwPort ?? DEFAULT_UDPGW_PORT),
            sshUser: String(data.sshUser || DEFAULT_SSH_USER),
            sshPass: String(data.sshPass || DEFAULT_SSH_PASS),
            payload: String(data.payload || DEFAULT_SSH_PAYLOAD),
            maxConnections: Number(data.maxConnections || DEFAULT_SSH_LIMIT),
            quotaGb: Number(data.quotaGb || 0),
            quotaBytes: Number(data.quotaBytes || 0),
            consumedBytes: Number(data.consumedBytes || 0),
            expireDate: String(data.expireDate || ''),
            status: data.status === 'suspended' ? 'suspended' : 'active',
            locked: Boolean(data.locked),
            usageKey: String(data.usageKey || ''),
            configRevision: Number(data.configRevision || 1),
            serverRevision: typeof data.serverRevision === 'number' ? data.serverRevision : 1,
            serverNotice: typeof data.serverNotice === 'string' ? data.serverNotice : '',
            protocol: data.protocol === 'SLOWDNS' ? 'SLOWDNS' : 'SSH-PAYLOAD',
            slowDnsNameserver: typeof data.slowDnsNameserver === 'string' ? data.slowDnsNameserver : '',
            slowDnsPubkey: typeof data.slowDnsPubkey === 'string' ? data.slowDnsPubkey : '',
            slowDnsResolver: typeof data.slowDnsResolver === 'string' ? data.slowDnsResolver : '1.1.1.1',
            slowDnsSshPort: Number(data.slowDnsSshPort || 22),
            ownerUid: String(data.ownerUid || ''),
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          };
        });
        list.sort((a, b) => {
          const ta = a.updatedAt && typeof a.updatedAt.toMillis === 'function' ? a.updatedAt.toMillis() : 0;
          const tb = b.updatedAt && typeof b.updatedAt.toMillis === 'function' ? b.updatedAt.toMillis() : 0;
          return tb - ta;
        });

        // Revendeur : uniquement ses propres clients
        let filtered = list;
        if (adminRole === 'reseller' && user) {
          filtered = list.filter((c) => c.ownerUid === user.uid);
        }

        setClients(filtered);
        setLoadingClients(false);
      },
      (err) => {
        setLoadingClients(false);
        handleFirestoreError(err, OperationType.LIST, 'vpn_clients');
      }
    );

    return () => {
      unsubSettings();
      unsubClients();
    };
  }, [authReady, user, isAdminVerified, touchedServerEditor, adminRole]);

  // Super-admin : charger la liste des revendeurs en temps réel
  useEffect(() => {
    if (!authReady || !user || !isAdminVerified || adminRole !== 'superadmin') {
      setResellers([]);
      return;
    }

    setLoadingResellers(true);
    const unsub = onSnapshot(
      collection(db, 'admins'),
      (snapshot) => {
        const list: AdminRecord[] = snapshot.docs
          .map((d) => {
            const data = d.data() as AdminRecord;
            return { ...data, uid: d.id };
          })
          .filter((a) => a.role === 'reseller');
        list.sort((a, b) => (a.label || a.email || '').localeCompare(b.label || b.email || ''));
        setResellers(list);
        setLoadingResellers(false);
      },
      (err) => {
        setLoadingResellers(false);
        handleFirestoreError(err, OperationType.LIST, 'admins');
      }
    );
    return () => unsub();
  }, [authReady, user, isAdminVerified, adminRole]);

  // Server Age & 4-day rotation warning computation
  const serverCycleStats = useMemo(() => {
    const rotatedTime = new Date(serverRotatedAt).getTime();
    const validRotated = isNaN(rotatedTime) ? Date.now() : rotatedTime;
    const elapsedMs = Math.max(0, Date.now() - validRotated);
    const elapsedDays = elapsedMs / (1000 * 60 * 60 * 24);
    const remainingDays = Math.max(0, SERVER_LIFESPAN_DAYS - elapsedDays);
    const needsRotation = elapsedDays >= SERVER_ROTATION_DAYS;
    const isExpired = elapsedDays >= SERVER_LIFESPAN_DAYS;
    const progressPct = Math.min(100, Math.round((elapsedDays / SERVER_LIFESPAN_DAYS) * 100));
    return {
      elapsedDays,
      elapsedDaysLabel: elapsedDays < 1 ? `${Math.max(1, Math.round(elapsedDays * 24))}h` : `${elapsedDays.toFixed(1)} j`,
      remainingDaysLabel: remainingDays <= 0 ? 'Expiré' : `${remainingDays.toFixed(1)} j`,
      needsRotation,
      isExpired,
      progressPct,
      rotatedDateFormatted: new Date(validRotated).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }, [serverRotatedAt]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setSignInError('');
    try {
      await signInWithPopup(auth, googleProvider);
      onShowToast('Connexion administrateur SHIFU VPN réussie.');
    } catch (error: unknown) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code || '')
          : '';
      const rawMsg = error instanceof Error ? error.message : 'Échec de connexion Google.';
      let friendly = rawMsg;
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        friendly = `Domaine non autorisé dans Firebase Auth (${host}). Ajoutez ce domaine dans Firebase Console → Authentication → Settings → Domaines autorisés.`;
      } else if (code === 'auth/popup-blocked') {
        friendly =
          "La fenêtre de connexion Google a été bloquée par le navigateur (auth/popup-blocked). Autorisez les popups pour ce site.";
      } else if (code === 'auth/popup-closed-by-user') {
        friendly = 'Fenêtre de connexion fermée avant la validation.';
      }
      setSignInError(friendly);
      onShowToast(`Connexion refusée : ${friendly}`);
    } finally {
      setSigningIn(false);
    }
  };

  /** Connexion sécurisée par mot de passe panel (JOELSHIFUTOM1) */
  const handlePasswordLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    const entered = passwordInput.trim();
    if (entered === ADMIN_PANEL_PASSWORD) {
      try {
        sessionStorage.setItem('shifu_admin_pw', '1');
      } catch {
        /* ignore */
      }
      setPasswordUnlocked(true);
      setIsAdminVerified(true);
      setPasswordInput('');
      onShowToast('Espace admin déverrouillé (mot de passe). Connectez-vous aussi avec Google pour écrire dans Firestore.');
    } else {
      setPasswordError('Mot de passe incorrect. Accès refusé.');
      onShowToast('Mot de passe admin incorrect.');
    }
  };

  const handlePasswordLogout = () => {
    try {
      sessionStorage.removeItem('shifu_admin_pw');
    } catch {
      /* ignore */
    }
    setPasswordUnlocked(false);
    if (!user) {
      setIsAdminVerified(false);
    }
    onShowToast('Session mot de passe fermée.');
  };

  /** Génère un token shifu://config/... pour un client (importable dans l'APK) */
  const buildClientImportToken = (client: VpnClientRecord): string => {
    const protocol: VpnProtocol = client.protocol === 'SLOWDNS' ? 'SLOWDNS' : 'SSH-PAYLOAD';
    const base: Record<string, unknown> = {
      remark: client.remark || 'SHIFU VPN',
      sshHost: client.sshHost,
      sshPort: client.sshPort,
      udpgwPort: client.udpgwPort,
      sshUser: client.sshUser,
      sshPass: client.sshPass,
      payload: client.payload,
      limit: client.maxConnections,
      locked: client.locked !== false,
      expire_date: client.expireDate || undefined,
      dataQuotaBytes: client.quotaBytes > 0 ? client.quotaBytes : 0,
      protocol,
      clientId: client.clientId,
    };
    if (protocol === 'SLOWDNS') {
      base.slowDnsNameserver = client.slowDnsNameserver || '';
      base.slowDnsPubkey = client.slowDnsPubkey || '';
      base.slowDnsResolver = client.slowDnsResolver || '1.1.1.1';
      base.slowDnsSshPort = client.slowDnsSshPort || 22;
      // Champs alias attendus par certaines apps SlowDNS
      base.nameserver = client.slowDnsNameserver || '';
      base.pubkey = client.slowDnsPubkey || '';
      base.resolver = client.slowDnsResolver || '1.1.1.1';
    }
    return buildShifuConfigToken(base);
  };

  /** Token du serveur actif (activation générique / tout le monde) */
  const buildActiveServerToken = (): string => {
    return buildShifuConfigToken({
      remark: activeRemark || 'SHIFU VPN',
      sshHost: activeSshHost,
      sshPort: activeSshPort,
      udpgwPort: activeUdpgwPort,
      sshUser: activeSshUser,
      sshPass: activeSshPass,
      payload: activePayload,
      limit: DEFAULT_SSH_LIMIT,
      locked: true,
      expire_date: addDaysIso(activeExpiryDays),
      dataQuotaBytes: 0,
      protocol: 'SSH-PAYLOAD',
    });
  };

  // ACTION 1: Activate a user account by ID using the active ordered server configuration (locked in APK)
  const handleActivateClientById = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFormError('Connectez-vous avec votre compte Google administrateur pour activer un client.');
      onShowToast('Connexion Google administrateur requise pour enregistrer.');
      return;
    }
    setFormError('');

    const cleanId = clientIdInput.trim().toUpperCase();
    const cleanName = (clientNameInput.trim() || `Client ${cleanId.slice(-4)}`).slice(0, 80);
    const cleanLimit = Math.max(1, Math.min(100, Math.round(Number(maxConnectionsInput) || 1)));
    const quotaNum = isUnlimitedInput ? 0 : parseFloat(quotaGbInput.replace(',', '.'));

    if (!isValidAppId(cleanId)) {
      setFormError("L'ID de l'APK doit respecter le format SHIFU-XXXX-XXXX (ou XB-XXXX-XXXX / SHIFU_VPN-XXXX-XXXX-XXXX).");
      return;
    }
    if (cleanName.length < 2) {
      setFormError('Le nom du client doit contenir au moins 2 caractères.');
      return;
    }
    if (!isUnlimitedInput && (isNaN(quotaNum) || quotaNum <= 0 || quotaNum > 100000)) {
      setFormError('Veuillez saisir un quota valide (> 0 Go) ou choisir Ilimitado.');
      return;
    }
    if (protocolInput === 'SLOWDNS') {
      if (!slowDnsNsInput.trim() || !slowDnsPubkeyInput.trim()) {
        setFormError('SlowDNS : nameserver (NS) et clé publique (pubkey) sont obligatoires.');
        return;
      }
    }

    const quotaBytes = isUnlimitedInput ? 0 : Math.round(quotaNum * 1024 * 1024 * 1024);
    const expireDate = addDaysIso(expireDaysInput || activeExpiryDays || DEFAULT_SSH_DAYS);
    const effectivePayload =
      protocolInput === 'SLOWDNS'
        ? activePayload && activePayload.length >= 5
          ? activePayload
          : 'SLOWDNS_PLACEHOLDER'
        : activePayload;
    const protocolFields = {
      protocol: protocolInput as VpnProtocol,
      slowDnsNameserver: protocolInput === 'SLOWDNS' ? slowDnsNsInput.trim().slice(0, 255) : '',
      slowDnsPubkey: protocolInput === 'SLOWDNS' ? slowDnsPubkeyInput.trim().slice(0, 128) : '',
      slowDnsResolver:
        protocolInput === 'SLOWDNS'
          ? (slowDnsResolverInput.trim() || '1.1.1.1').slice(0, 64)
          : '1.1.1.1',
      slowDnsSshPort:
        protocolInput === 'SLOWDNS'
          ? Math.max(1, Math.min(65535, Math.round(slowDnsSshPortInput || 22)))
          : 22,
    };

    // Contrôle quota revendeur avant activation
    if (adminRole === 'reseller' && myAdminDoc) {
      const limit = myAdminDoc.quotaBytesLimit ?? -1;
      const used = myAdminDoc.quotaBytesUsed ?? 0;
      if (limit >= 0 && quotaBytes > 0) {
        if (used + quotaBytes > limit) {
          setFormError(
            `Quota insuffisant. Restant : ${formatBytes(Math.max(0, limit - used))}. ` +
              `Vous demandez ${formatBytes(quotaBytes)}.`
          );
          return;
        }
      }
      if (myAdminDoc.maxClients > 0) {
        const myCount = clients.filter((c) => c.ownerUid === user!.uid).length;
        if (myCount >= myAdminDoc.maxClients) {
          setFormError(`Limite de clients atteinte (${myAdminDoc.maxClients}).`);
          return;
        }
      }
    }

    setSubmittingClient(true);
    try {
      const existingSnap = await getDoc(doc(db, 'vpn_clients', cleanId));

      if (existingSnap.exists()) {
        const prev = existingSnap.data();
        const nextRev = Number(prev.configRevision || 1) + 1;
        await updateDoc(doc(db, 'vpn_clients', cleanId), {
          clientName: cleanName,
          remark: activeRemark.slice(0, 80),
          sshHost: activeSshHost,
          sshPort: activeSshPort,
          udpgwPort: activeUdpgwPort,
          sshUser: activeSshUser.slice(0, 80),
          sshPass: activeSshPass.slice(0, 128),
          payload: effectivePayload,
          maxConnections: cleanLimit,
          quotaGb: quotaNum,
          quotaBytes,
          consumedBytes: Number(prev.consumedBytes || 0),
          expireDate,
          status: 'active',
          locked: lockConfigInput,
          usageKey: String(prev.usageKey || `uk_${cleanId}_${Date.now()}`),
          configRevision: nextRev,
          serverRevision,
          serverNotice: `Compte activé (${protocolInput}) sur ${activeRemark} (Rev #${serverRevision})`,
          ...protocolFields,
          updatedAt: serverTimestamp(),
        });
        onShowToast(`Compte ${cleanId} réactivé (${protocolInput}) en temps réel !`);
      } else {
        await setDoc(doc(db, 'vpn_clients', cleanId), {
          clientId: cleanId,
          clientName: cleanName,
          remark: activeRemark.slice(0, 80),
          sshHost: activeSshHost,
          sshPort: activeSshPort,
          udpgwPort: activeUdpgwPort,
          sshUser: activeSshUser.slice(0, 80),
          sshPass: activeSshPass.slice(0, 128),
          payload: effectivePayload,
          maxConnections: cleanLimit,
          quotaGb: quotaNum,
          quotaBytes,
          consumedBytes: 0,
          expireDate,
          status: 'active',
          locked: lockConfigInput,
          usageKey: `uk_${cleanId.replace(/[^A-Z0-9]/g, '')}_${Date.now().toString(36)}`,
          configRevision: 1,
          serverRevision,
          serverNotice: `Compte activé (${protocolInput}) sur ${activeRemark}`,
          ...protocolFields,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onShowToast(
          `Compte ${cleanId} activé (${protocolInput}) ! Config envoyée vers l'APK.`
        );

        // Incrémenter l'usage quota du revendeur (nouveaux clients uniquement)
        if (adminRole === 'reseller' && myAdminDoc && quotaBytes > 0 && user) {
          try {
            await updateDoc(doc(db, 'admins', user.uid), {
              quotaBytesUsed: (myAdminDoc.quotaBytesUsed || 0) + quotaBytes,
              updatedAt: serverTimestamp(),
            });
            setMyAdminDoc((prev) =>
              prev
                ? { ...prev, quotaBytesUsed: (prev.quotaBytesUsed || 0) + quotaBytes }
                : prev
            );
          } catch {
            // non bloquant
          }
        }
      }

      setClientIdInput('');
      setClientNameInput('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFormError(`Erreur d'activation : ${msg}`);
      onShowToast(`Échec de l'activation : ${msg}`);
      handleFirestoreError(err, OperationType.WRITE, `vpn_clients/${cleanId}`);
    } finally {
      setSubmittingClient(false);
    }
  };

  // Super-admin : créer un revendeur
  const handleCreateReseller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || adminRole !== 'superadmin') return;

    const uid = resellerUid.trim();
    if (!uid || uid.length < 10) {
      onShowToast('UID Firebase du revendeur invalide');
      return;
    }

    const limit =
      resellerPackage === 'custom'
        ? Math.round(parseFloat(resellerCustomGb) * 1024 * 1024 * 1024)
        : QUOTA_PACKAGES[resellerPackage] ?? -1;

    setCreatingReseller(true);
    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: resellerEmail.trim().toLowerCase(),
        label: resellerLabel.trim() || resellerEmail.trim(),
        role: 'reseller',
        status: 'active',
        quotaPackage: resellerPackage,
        quotaBytesLimit: limit,
        quotaBytesUsed: 0,
        maxClients: Math.max(0, resellerMaxClients),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onShowToast('Revendeur créé avec succès');
      setResellerEmail('');
      setResellerLabel('');
      setResellerUid('');
      setResellerPackage('200gb');
      setResellerMaxClients(0);
    } catch (err) {
      console.error(err);
      onShowToast('Erreur création revendeur');
      handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
    } finally {
      setCreatingReseller(false);
    }
  };

  // Super-admin : suspendre / réactiver un revendeur
  const handleToggleResellerStatus = async (reseller: AdminRecord) => {
    if (adminRole !== 'superadmin') return;
    const next = reseller.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, 'admins', reseller.uid), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      onShowToast(
        next === 'suspended'
          ? `Revendeur ${reseller.label || reseller.email} suspendu`
          : `Revendeur ${reseller.label || reseller.email} réactivé`
      );
      setConfirmSuspendUid(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `admins/${reseller.uid}`);
    }
  };

  // ACTION 2: Replace Server (Every 4 days) -> Update master server & push real-time notification + new credentials to ALL active users
  const handleValidateNewServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminRole !== 'superadmin') {
      setServerFormError('Seuls les super-admins peuvent remplacer le serveur.');
      onShowToast('Action réservée au super-admin.');
      return;
    }
    if (!user) {
      setServerFormError('Connectez-vous avec votre compte Google administrateur pour enregistrer le serveur.');
      onShowToast('Connexion Google administrateur requise pour enregistrer.');
      return;
    }
    setServerFormError('');

    const parsed = parseDarkTunnelLine(serverLineInput);
    if (!parsed) {
      setServerFormError(
        'Format serveur invalide. Utilisez : host:port@user:pass (ex: www.peddygist.com:80@shifu:Aerrty31)'
      );
      return;
    }

    const cleanRemark = (serverRemarkInput || DEFAULT_SSH_REMARK).trim().slice(0, 80);
    const cleanUdpgw = Math.max(0, Math.min(65535, Math.round(Number(serverUdpgwInput) || DEFAULT_UDPGW_PORT)));
    const cleanPayload = serverPayloadInput.trim();
    const cleanNotif = (
      serverNotifInput.trim() ||
      'Nouveau serveur SSH activé ! Reconnexion automatique effectuée.'
    ).slice(0, 300);

    if (cleanPayload.length < 5 || cleanPayload.length > 4000) {
      setServerFormError('Le Payload doit contenir entre 5 et 4000 caractères.');
      return;
    }

    const nextServerRev = serverRevision + 1;
    const rotatedIso = new Date().toISOString();

    setRotatingServer(true);
    try {
      // 1. Update Master Server in vps_settings/default
      await setDoc(doc(db, 'vps_settings', 'default'), {
        defaultRemark: cleanRemark,
        defaultSshHost: parsed.sshHost,
        defaultSshPort: parsed.sshPort,
        defaultUdpgwPort: cleanUdpgw,
        defaultSshUser: parsed.sshUser.slice(0, 80),
        defaultSshPass: parsed.sshPass.slice(0, 128),
        defaultPayload: cleanPayload,
        defaultExpiryDays: SERVER_LIFESPAN_DAYS,
        serverRevision: nextServerRev,
        serverRotatedAt: rotatedIso,
        serverNotifMessage: cleanNotif,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      // 2. Push new locked server + real-time notification to ALL active users in batches
      const activeClients = clients.filter((c) => c.status === 'active');
      const chunkSize = 400;
      for (let i = 0; i < activeClients.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = activeClients.slice(i, i + chunkSize);
        for (const c of chunk) {
          const ref = doc(db, 'vpn_clients', c.clientId);
          batch.update(ref, {
            remark: cleanRemark,
            sshHost: parsed.sshHost,
            sshPort: parsed.sshPort,
            udpgwPort: cleanUdpgw,
            sshUser: parsed.sshUser.slice(0, 80),
            sshPass: parsed.sshPass.slice(0, 128),
            payload: cleanPayload,
            locked: true,
            configRevision: c.configRevision + 1,
            serverRevision: nextServerRev,
            serverNotice: cleanNotif,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      setTouchedServerEditor(false);
      onShowToast(
        `Nouveau serveur validé (Rev #${nextServerRev}) ! ${activeClients.length} utilisateur(s) basculé(s) et notifié(s) en temps réel.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setServerFormError(`Erreur serveur : ${msg}`);
      onShowToast(`Échec mise à jour serveur : ${msg}`);
      handleFirestoreError(err, OperationType.WRITE, 'vps_settings/default');
    } finally {
      setRotatingServer(false);
    }
  };

  // Push latest active server to a single user who might be on an older server
  const handleSyncClientToLatestServer = async (client: VpnClientRecord) => {
    const docPath = `vpn_clients/${client.clientId}`;
    try {
      await updateDoc(doc(db, 'vpn_clients', client.clientId), {
        remark: activeRemark.slice(0, 80),
        sshHost: activeSshHost,
        sshPort: activeSshPort,
        udpgwPort: activeUdpgwPort,
        sshUser: activeSshUser.slice(0, 80),
        sshPass: activeSshPass.slice(0, 128),
        payload: activePayload,
        locked: true,
        configRevision: client.configRevision + 1,
        serverRevision,
        serverNotice: `Serveur mis à jour vers ${activeRemark} (Rev #${serverRevision})`,
        updatedAt: serverTimestamp(),
      });
      onShowToast(`${client.clientName} basculé sur le serveur actif (Rev #${serverRevision}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const handleToggleClientStatus = async (client: VpnClientRecord) => {
    const nextStatus = client.status === 'active' ? 'suspended' : 'active';
    const docPath = `vpn_clients/${client.clientId}`;
    try {
      await updateDoc(doc(db, 'vpn_clients', client.clientId), {
        status: nextStatus,
        configRevision: client.configRevision + 1,
        updatedAt: serverTimestamp(),
      });
      onShowToast(
        nextStatus === 'active'
          ? `Compte ${client.clientName} (${client.clientId}) réactivé.`
          : `Compte ${client.clientName} (${client.clientId}) suspendu en temps réel.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const handleExtend5Days = async (client: VpnClientRecord) => {
    const docPath = `vpn_clients/${client.clientId}`;
    const currentExp = new Date(client.expireDate);
    const baseDate = !isNaN(currentExp.getTime()) && currentExp.getTime() > Date.now() ? currentExp : new Date();
    baseDate.setDate(baseDate.getDate() + 5);
    const nextExpire = baseDate.toISOString().split('T')[0];

    try {
      await updateDoc(doc(db, 'vpn_clients', client.clientId), {
        clientName: client.clientName,
        remark: client.remark,
        sshHost: client.sshHost,
        sshPort: client.sshPort,
        udpgwPort: client.udpgwPort,
        sshUser: client.sshUser,
        sshPass: client.sshPass,
        payload: client.payload,
        maxConnections: client.maxConnections,
        quotaGb: client.quotaGb,
        quotaBytes: client.quotaBytes,
        consumedBytes: client.consumedBytes,
        expireDate: nextExpire,
        status: 'active',
        locked: client.locked,
        usageKey: client.usageKey,
        configRevision: client.configRevision + 1,
        serverRevision: client.serverRevision || serverRevision,
        serverNotice: `Abonnement prolongé jusqu'au ${nextExpire}`,
        updatedAt: serverTimestamp(),
      });
      onShowToast(`+5 jours ajoutés à ${client.clientName} (Expire le ${nextExpire}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const handleSetUnlimited = async (client: VpnClientRecord) => {
    const docPath = `vpn_clients/${client.clientId}`;
    try {
      await updateDoc(doc(db, 'vpn_clients', client.clientId), {
        clientName: client.clientName,
        remark: client.remark,
        sshHost: client.sshHost,
        sshPort: client.sshPort,
        udpgwPort: client.udpgwPort,
        sshUser: client.sshUser,
        sshPass: client.sshPass,
        payload: client.payload,
        maxConnections: client.maxConnections,
        quotaGb: 0,
        quotaBytes: 0,
        consumedBytes: client.consumedBytes,
        expireDate: client.expireDate,
        status: 'active',
        locked: client.locked,
        usageKey: client.usageKey,
        configRevision: client.configRevision + 1,
        serverRevision: client.serverRevision || serverRevision,
        serverNotice: client.serverNotice || '',
        updatedAt: serverTimestamp(),
      });
      onShowToast(`${client.clientName} passé en Datos: Ilimitado.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const handleQuickAdd5Gb = async (client: VpnClientRecord) => {
    const nextGb = client.quotaGb <= 0 ? 5 : Number((client.quotaGb + 5).toFixed(2));
    const nextBytes = Math.round(nextGb * 1024 * 1024 * 1024);
    const docPath = `vpn_clients/${client.clientId}`;
    try {
      await updateDoc(doc(db, 'vpn_clients', client.clientId), {
        clientName: client.clientName,
        remark: client.remark,
        sshHost: client.sshHost,
        sshPort: client.sshPort,
        udpgwPort: client.udpgwPort,
        sshUser: client.sshUser,
        sshPass: client.sshPass,
        payload: client.payload,
        maxConnections: client.maxConnections,
        quotaGb: nextGb,
        quotaBytes: nextBytes,
        consumedBytes: client.consumedBytes,
        expireDate: client.expireDate,
        status: 'active',
        locked: client.locked,
        usageKey: client.usageKey,
        configRevision: client.configRevision + 1,
        serverRevision: client.serverRevision || serverRevision,
        serverNotice: client.serverNotice || '',
        updatedAt: serverTimestamp(),
      });
      onShowToast(`+5 Go ajoutés à ${client.clientName} (Total : ${nextGb} Go).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }
  };

  const openEditModal = (client: VpnClientRecord) => {
    setEditingClient(client);
    setEditName(client.clientName);
    setEditRemark(client.remark);
    setEditServerLine(formatDarkTunnelString(client.sshHost, client.sshPort, client.sshUser, client.sshPass));
    setEditUdpgwPort(client.udpgwPort);
    setEditPayload(client.payload);
    setEditMaxConnections(client.maxConnections);
    setEditUnlimited(client.quotaGb <= 0 || client.quotaBytes <= 0);
    setEditQuotaGb(client.quotaGb > 0 ? String(client.quotaGb) : '5');
    setEditExpireDate(client.expireDate);
    setEditLocked(client.locked);
    setEditResetUsage(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;

    const cleanName = editName.trim();
    const cleanRemark = (editRemark || DEFAULT_SSH_REMARK).trim();
    const parsedEditServer = parseDarkTunnelLine(editServerLine);
    const cleanUdpgw = Math.max(0, Math.min(65535, Math.round(Number(editUdpgwPort) || 7300)));
    const cleanPayload = editPayload.trim();
    const cleanLimit = Math.max(1, Math.min(100, Math.round(Number(editMaxConnections) || 1)));
    const quotaNum = editUnlimited ? 0 : parseFloat(editQuotaGb.replace(',', '.'));

    if (
      cleanName.length < 2 ||
      !parsedEditServer ||
      cleanPayload.length < 5 ||
      !editExpireDate ||
      (!editUnlimited && (isNaN(quotaNum) || quotaNum <= 0))
    ) {
      onShowToast('Veuillez vérifier le format serveur (host:port@user:pass) et les champs.');
      return;
    }

    setSavingEdit(true);
    const docPath = `vpn_clients/${editingClient.clientId}`;
    try {
      const nextUsageKey = editResetUsage
        ? `uk_${editingClient.clientId.replace(/[^A-Z0-9]/g, '')}_${Date.now().toString(36)}`
        : editingClient.usageKey;

      await updateDoc(doc(db, 'vpn_clients', editingClient.clientId), {
        clientName: cleanName,
        remark: cleanRemark.slice(0, 80),
        sshHost: parsedEditServer.sshHost,
        sshPort: parsedEditServer.sshPort,
        udpgwPort: cleanUdpgw,
        sshUser: parsedEditServer.sshUser.slice(0, 80),
        sshPass: parsedEditServer.sshPass.slice(0, 128),
        payload: cleanPayload,
        maxConnections: cleanLimit,
        quotaGb: quotaNum,
        quotaBytes: editUnlimited ? 0 : Math.round(quotaNum * 1024 * 1024 * 1024),
        consumedBytes: editResetUsage ? 0 : editingClient.consumedBytes,
        expireDate: editExpireDate,
        status: editingClient.status,
        locked: editLocked,
        usageKey: nextUsageKey,
        configRevision: editingClient.configRevision + 1,
        serverRevision: editingClient.serverRevision || serverRevision,
        serverNotice: 'Profil mis à jour par l’administrateur',
        updatedAt: serverTimestamp(),
      });
      onShowToast(`Profil ${cleanName} mis à jour et poussé vers l'APK.`);
      setEditingClient(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    const docPath = `vpn_clients/${clientId}`;
    try {
      await deleteDoc(doc(db, 'vpn_clients', clientId));
      setConfirmDeleteId(null);
      onShowToast(`Client ${clientId} révoqué et supprimé du Panel.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const copyText = (key: string, value: string, label: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    onShowToast(`${label} copié.`);
  };

  const isClientExpired = (c: VpnClientRecord) => {
    if (!c.expireDate) return false;
    const exp = new Date(c.expireDate);
    if (isNaN(exp.getTime())) return false;
    exp.setHours(23, 59, 59, 999);
    return exp.getTime() < Date.now();
  };

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients.filter((c) => {
      const expired = isClientExpired(c);
      if (statusFilter === 'active' && (c.status !== 'active' || expired)) return false;
      if (statusFilter === 'suspended' && c.status !== 'suspended') return false;
      if (statusFilter === 'expired' && !expired) return false;
      if (!q) return true;
      return (
        c.clientId.toLowerCase().includes(q) ||
        c.clientName.toLowerCase().includes(q) ||
        c.remark.toLowerCase().includes(q) ||
        c.sshHost.toLowerCase().includes(q) ||
        c.sshUser.toLowerCase().includes(q)
      );
    });
  }, [clients, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const activeCount = clients.filter((c) => c.status === 'active' && !isClientExpired(c)).length;
    const suspendedCount = clients.filter((c) => c.status === 'suspended').length;
    const expiredCount = clients.filter((c) => isClientExpired(c)).length;
    return {
      total: clients.length,
      activeCount,
      suspendedCount,
      expiredCount,
    };
  }, [clients]);

  if (!authReady || checkingAdmin) {
    return (
      <div className="max-w-md mx-auto rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200 dark:border-pink-900/40 p-8 text-center space-y-4">
        <RefreshCw size={28} className="mx-auto text-pink-500 animate-spin" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Vérification de la session administrateur SHIFU VPN...
        </p>
      </div>
    );
  }

  if (!user && !passwordUnlocked) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-[#15101A] border border-pink-200/80 dark:border-pink-900/40 p-7 shadow-lg shadow-pink-500/5 space-y-6 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-pink-500/20 to-rose-600/20 border border-pink-500/30 text-pink-500 flex items-center justify-center">
          <Server size={26} />
        </div>
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/25 text-[11px] font-bold text-pink-600 dark:text-pink-400">
            <ShieldCheck size={13} />
            Espace Administrateur
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Panel d’Activation • SHIFU VPN Pro
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
            Activez vos utilisateurs en un clic par <strong className="text-pink-500">ID APK</strong> avec configuration verrouillée automatique et rotation serveur.
          </p>
        </div>

        <div className="rounded-2xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/40 p-4 text-left space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock size={14} className="text-pink-500" />
            Fonctionnement Zéro-Config :
          </div>
          <p>1. L’utilisateur ouvre l’application et copie son ID (<code className="font-mono text-pink-500">SHIFU-XXXX-XXXX</code>).</p>
          <p>2. Dans ce Panel, activez l’ID en <strong>SSH-Payload</strong> ou <strong>SlowDNS</strong> (quota + expiration).</p>
          <p>3. Super-admin : rotation serveur SSH tous les 4 jours — bascule temps réel pour tous les clients.</p>
          <p className="pt-1">Support dev : <a className="text-pink-600 font-semibold" href="https://wa.me/237654145540">+237 654 145 540</a></p>
        </div>

        {signInError && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-left text-xs text-rose-500 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <span>{signInError}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-pink-500/25"
          >
            <LogIn size={17} />
            <span>{signingIn ? 'Connexion en cours...' : 'Se connecter avec Gmail'}</span>
          </button>

          {/* Accès sécurisé par mot de passe JOELSHIFUTOM1 */}
          <div className="rounded-2xl border border-pink-200/70 dark:border-pink-900/40 bg-pink-50/40 dark:bg-[#0D0A11] p-4 space-y-3 text-left">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Lock size={14} className="text-pink-500" />
              <span>Espace admin sécurisé (mot de passe)</span>
            </div>
            <form onSubmit={handlePasswordLogin} className="space-y-2">
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError('');
                  }}
                  placeholder="Mot de passe admin"
                  autoComplete="current-password"
                  className="w-full min-h-[42px] rounded-xl border border-pink-200 dark:border-pink-900/50 bg-white dark:bg-[#15101A] px-3 pr-10 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-pink-500/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-pink-500"
                  title={showPassword ? 'Masquer' : 'Afficher'}
                >
                  {showPassword ? <Lock size={14} /> : <Key size={14} />}
                </button>
              </div>
              {passwordError && (
                <p className="text-[11px] text-rose-500 font-medium">{passwordError}</p>
              )}
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-slate-900 dark:bg-pink-600 hover:bg-slate-800 dark:hover:bg-pink-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <ShieldCheck size={15} />
                <span>Déverrouiller l’espace admin</span>
              </button>
            </form>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Le mot de passe ouvre l’interface. Pour activer des clients et écrire dans Firestore, connectez-vous aussi avec un compte Google admin.
            </p>
          </div>

          <a
            href="https://wa.me/237654145540"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <Smartphone size={15} />
            <span>Support développeur : +237 654 145 540</span>
          </a>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            WhatsApp / appel — SHIFU VPN
          </p>
        </div>
      </div>
    );
  }

  if (!isAdminVerified) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl bg-white dark:bg-[#15101A] border border-rose-500/30 p-7 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
          <Lock size={22} />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Accès réservé à l’administrateur
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Le compte <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{user?.email}</span> n’est pas autorisé à administrer SHIFU VPN.
        </p>
        {user?.uid && (
          <div className="rounded-xl bg-slate-50 dark:bg-[#1E1626] border border-slate-200 dark:border-slate-700 p-3 text-left">
            <p className="text-[10px] text-slate-500 mb-1 font-semibold uppercase tracking-wider">UID Firebase (à envoyer à l’admin principal)</p>
            <p className="font-mono text-xs text-pink-600 dark:text-pink-400 break-all select-all">{user.uid}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2.5 justify-center pt-1">
          <button
            onClick={async () => {
              await signOut(auth);
              handleGoogleSignIn();
            }}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-semibold flex items-center gap-2"
          >
            <LogIn size={15} />
            <span>Changer de compte</span>
          </button>
          <button
            onClick={onJumpToClientSimulator}
            className="min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-[#1E1626] text-slate-700 dark:text-slate-200 text-xs font-semibold"
          >
            Voir l’App Client
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pro Admin Header Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 px-5 py-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-pink-500/20">
            <ShieldCheck size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                Panel d’Activation SHIFU VPN
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                En ligne
              </span>
              {adminRole === 'superadmin' && (
                <span className="px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-600 dark:text-violet-400 text-[10px] font-bold uppercase tracking-wider">
                  Super-Admin
                </span>
              )}
              {adminRole === 'reseller' && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold uppercase tracking-wider">
                  Revendeur
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Session : <span className="font-mono font-semibold text-pink-600 dark:text-pink-400">{user?.email || 'Mode mot de passe'}</span>
              {adminRole === 'reseller' && myAdminDoc && (
                <span className="ml-2">
                  · Quota :{' '}
                  <span className="font-semibold text-pink-600">
                    {myAdminDoc.quotaBytesLimit < 0
                      ? 'Illimité'
                      : `${formatBytes(myAdminDoc.quotaBytesUsed || 0)} / ${formatBytes(myAdminDoc.quotaBytesLimit)}`}
                  </span>
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const panelUrl = `${window.location.origin}/#panel`;
              copyText('panel-url', panelUrl, 'Lien direct du Panel');
            }}
            className="min-h-[36px] px-3 rounded-xl bg-pink-50 dark:bg-[#1E1626] border border-pink-200/80 dark:border-pink-900/40 text-pink-600 dark:text-pink-400 hover:border-pink-500 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            {copiedKey === 'panel-url' ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
            <span>Copier lien Panel</span>
          </button>

          <button
            type="button"
            onClick={onJumpToClientSimulator}
            className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-[#1E1626] hover:bg-slate-200 dark:hover:bg-[#2A1F36] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Smartphone size={14} className="text-pink-500" />
            <span>Client VPN</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              handlePasswordLogout();
              if (user) await signOut(auth);
            }}
            className="min-h-[36px] px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <LogOut size={14} />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {passwordUnlocked && !user && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed space-y-1">
            <p className="font-bold">Session mot de passe active — écriture Firestore limitée</p>
            <p>
              Vous avez déverrouillé l’espace admin avec le mot de passe. Pour activer des clients,
              faire tourner le serveur ou modifier les quotas, connectez-vous avec votre compte Google administrateur.
            </p>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
            >
              <LogIn size={13} />
              {signingIn ? 'Connexion…' : 'Connecter Gmail admin'}
            </button>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/30 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Comptes totaux</span>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {stats.total}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-pink-500/10 text-pink-500 flex items-center justify-center">
            <Users size={19} />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/30 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Utilisateurs actifs</span>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {stats.activeCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
            <ShieldCheck size={19} />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/30 p-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Suspendus / Expirés</span>
            <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              {stats.suspendedCount + stats.expiredCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <PauseCircle size={19} />
          </div>
        </div>

        {adminRole === 'superadmin' && (
        <div
          className={`rounded-2xl border p-4 flex items-center justify-between ${
            serverCycleStats.isExpired
              ? 'bg-rose-500/10 border-rose-500/40'
              : serverCycleStats.needsRotation
              ? 'bg-amber-500/10 border-amber-500/40'
              : 'bg-white dark:bg-[#15101A] border-pink-200/70 dark:border-pink-900/30'
          }`}
        >
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Serveur (Cycle 4j / 5j max)
            </span>
            <div
              className={`text-lg font-extrabold tabular-nums mt-0.5 ${
                serverCycleStats.isExpired
                  ? 'text-rose-500'
                  : serverCycleStats.needsRotation
                  ? 'text-amber-500'
                  : 'text-pink-600 dark:text-pink-400'
              }`}
            >
              Rev #{serverRevision} • {serverCycleStats.remainingDaysLabel}
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              serverCycleStats.needsRotation
                ? 'bg-amber-500/15 text-amber-500 animate-pulse'
                : 'bg-pink-500/10 text-pink-500'
            }`}
          >
            <Clock size={19} />
          </div>
        </div>
        )}
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 cols): Activation par ID + Remplacement Serveur 4 jours */}
        <div className="lg:col-span-5 space-y-6">
          {/* CARD 1: Quick Activation by User ID (Server info already ordered & locked) */}
          <form
            onSubmit={handleActivateClientById}
            className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-2">
                <UserPlus size={18} className="text-pink-500" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Activer un Compte par ID
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Envoie la config serveur verrouillée vers l’APK
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  handlePasswordLogout();
                  if (user) await signOut(auth);
                }}
                title={user ? `Déconnecter ${user.email}` : 'Fermer la session admin'}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-100 dark:bg-[#1E1626] hover:bg-slate-200 dark:hover:bg-[#2A1F36] text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1.5"
              >
                <LogOut size={13} />
                <span>{passwordUnlocked && !user ? 'Quitter' : 'Admin'}</span>
              </button>
            </div>

            {/* Active Server Ready Banner */}
            <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                  <Lock size={12} />
                  Serveur prêt en ordre (Rev #{serverRevision})
                </span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {activeRemark}
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200 break-all">
                {formatDarkTunnelString(activeSshHost, activeSshPort, activeSshUser, activeSshPass)} • UDPGW:{activeUdpgwPort}
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-medium">
                {formError}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  ID de l’utilisateur (APK)
                </label>
                <button
                  type="button"
                  onClick={() => setClientIdInput(simulatorAppId)}
                  className="text-[11px] font-semibold text-pink-600 dark:text-pink-400 hover:underline"
                >
                  Utiliser ID Aperçu ({simulatorAppId})
                </button>
              </div>
              <input
                type="text"
                required
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value.toUpperCase())}
                placeholder="Ex: SHIFU-7K9P-3M2X"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-pink-300/70 dark:border-pink-800/50 text-sm font-mono font-extrabold text-pink-600 dark:text-pink-400 placeholder:text-slate-400 placeholder:font-normal focus:border-pink-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-6">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nom (optionnel)
                </label>
                <input
                  type="text"
                  value={clientNameInput}
                  onChange={(e) => setClientNameInput(e.target.value)}
                  placeholder="Ex: Client VIP"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jours
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  required
                  value={expireDaysInput}
                  onChange={(e) => setExpireDaysInput(Number(e.target.value))}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Limit
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={maxConnectionsInput}
                  onChange={(e) => setMaxConnectionsInput(Number(e.target.value))}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Quota / Datos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Datos (Volume Data)
                </label>
                <div className="flex items-center gap-1">
                  {[3, 5, 7, 15, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExpireDaysInput(d)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        expireDaysInput === d
                          ? 'bg-pink-500 text-white'
                          : 'bg-slate-100 dark:bg-[#0D0A11] text-slate-500'
                      }`}
                    >
                      {d}j
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsUnlimitedInput(true)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                    isUnlimitedInput
                      ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-[#0D0A11] text-slate-600 dark:text-slate-300 hover:text-pink-500'
                  }`}
                >
                  <InfinityIcon size={13} />
                  <span>Ilimitado</span>
                </button>
                {['2', '5', '10', '25', '50', '100'].map((gb) => (
                  <button
                    key={gb}
                    type="button"
                    onClick={() => {
                      setIsUnlimitedInput(false);
                      setQuotaGbInput(gb);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                      !isUnlimitedInput && quotaGbInput === gb
                        ? 'bg-pink-500 text-white'
                        : 'bg-slate-100 dark:bg-[#0D0A11] text-slate-600 dark:text-slate-300 hover:bg-pink-500/10 hover:text-pink-500'
                    }`}
                  >
                    {gb} Go
                  </button>
                ))}
              </div>
              {!isUnlimitedInput && (
                <div className="relative">
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    required
                    value={quotaGbInput}
                    onChange={(e) => setQuotaGbInput(e.target.value)}
                    className="w-full min-h-[38px] pl-3.5 pr-11 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                  />
                  <span className="absolute right-3.5 top-2 text-xs font-bold text-pink-500">Go</span>
                </div>
              )}
            </div>

            {/* Protocole : SSH-Payload ou SlowDNS */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Protocole envoyé à l’APK
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setProtocolInput('SSH-PAYLOAD')}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                    protocolInput === 'SSH-PAYLOAD'
                      ? 'bg-pink-500/15 border-pink-500 text-pink-600 dark:text-pink-400'
                      : 'bg-slate-50 dark:bg-[#0D0A11] border-slate-200 dark:border-pink-900/40 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  SSH-Payload
                </button>
                <button
                  type="button"
                  onClick={() => setProtocolInput('SLOWDNS')}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                    protocolInput === 'SLOWDNS'
                      ? 'bg-indigo-500/15 border-indigo-500 text-indigo-600 dark:text-indigo-400'
                      : 'bg-slate-50 dark:bg-[#0D0A11] border-slate-200 dark:border-pink-900/40 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  SlowDNS
                </button>
              </div>
            </div>

            {protocolInput === 'SLOWDNS' && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3 space-y-2">
                <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Paramètres SlowDNS (dnstt)
                </p>
                <input
                  type="text"
                  value={slowDnsNsInput}
                  onChange={(e) => setSlowDnsNsInput(e.target.value)}
                  placeholder="Nameserver (ex: ns.exemple.com)"
                  className="w-full min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#15101A] border border-indigo-200 dark:border-indigo-900/50 text-xs"
                />
                <input
                  type="text"
                  value={slowDnsPubkeyInput}
                  onChange={(e) => setSlowDnsPubkeyInput(e.target.value)}
                  placeholder="Clé publique (pubkey)"
                  className="w-full min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#15101A] border border-indigo-200 dark:border-indigo-900/50 text-xs font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={slowDnsResolverInput}
                    onChange={(e) => setSlowDnsResolverInput(e.target.value)}
                    placeholder="Resolver (1.1.1.1)"
                    className="w-full min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#15101A] border border-indigo-200 dark:border-indigo-900/50 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={slowDnsSshPortInput}
                    onChange={(e) => setSlowDnsSshPortInput(Number(e.target.value) || 22)}
                    placeholder="Port SSH"
                    className="w-full min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#15101A] border border-indigo-200 dark:border-indigo-900/50 text-xs"
                  />
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Host / user / pass SSH viennent du serveur actif ci-dessus. L’APK basculera en mode SlowDNS.
                </p>
              </div>
            )}

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200/80 dark:border-pink-900/35 cursor-pointer">
              <div>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Lock size={13} className="text-pink-500" />
                  Verrouiller dans l’APK (Recommandé)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  L’utilisateur voit uniquement le bouton START
                </span>
              </div>
              <input
                type="checkbox"
                checked={lockConfigInput}
                onChange={(e) => setLockConfigInput(e.target.checked)}
                className="w-4 h-4 accent-pink-500"
              />
            </label>

            <button
              type="submit"
              disabled={submittingClient}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-pink-500/20"
            >
              <Send size={16} />
              <span>{submittingClient ? 'Activation...' : 'Activer le compte & Envoyer'}</span>
            </button>
          </form>

          {/* CARD 2: 4-Day Server Replacement — SUPER-ADMIN uniquement */}
          {adminRole === 'superadmin' && (
          <form
            onSubmit={handleValidateNewServer}
            className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-2">
                <RotateCw size={18} className="text-pink-500" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Remplacer le Serveur (Cycle 4 jours)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Serveurs valables 5 jours • Bascule tous les utilisateurs en temps réel
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-pink-500/15 text-pink-500">
                Rev #{serverRevision}
              </span>
            </div>

            {/* 4-Day / 5-Day Lifespan Progress Bar */}
            <div
              className={`rounded-xl border p-3 space-y-2 ${
                serverCycleStats.isExpired
                  ? 'bg-rose-500/10 border-rose-500/40'
                  : serverCycleStats.needsRotation
                  ? 'bg-amber-500/10 border-amber-500/40'
                  : 'bg-slate-50 dark:bg-[#0D0A11] border-slate-200 dark:border-pink-900/35'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  {serverCycleStats.needsRotation && (
                    <AlertTriangle size={13} className={serverCycleStats.isExpired ? 'text-rose-500' : 'text-amber-500'} />
                  )}
                  Durée serveur : {serverCycleStats.elapsedDaysLabel} / 5 jours
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  MAJ : {serverCycleStats.rotatedDateFormatted}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    serverCycleStats.isExpired
                      ? 'bg-rose-500'
                      : serverCycleStats.needsRotation
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-emerald-500 to-pink-500'
                  }`}
                  style={{ width: `${Math.max(6, serverCycleStats.progressPct)}%` }}
                />
              </div>
              {serverCycleStats.needsRotation && (
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  4 jours écoulés : entrez un nouveau compte SSH + Payload ci-dessous pour éviter toute coupure !
                </p>
              )}
            </div>

            {serverFormError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-medium">
                {serverFormError}
              </div>
            )}

            {/* Dedicated Server Field: host:port@user:pass */}
            <div>
              <label className="block text-xs font-bold text-pink-600 dark:text-pink-400 mb-1">
                Serveur (host:port@user:pass)
              </label>
              <input
                type="text"
                required
                value={serverLineInput}
                onChange={(e) => {
                  setTouchedServerEditor(true);
                  setServerLineInput(e.target.value);
                }}
                placeholder="www.peddygist.com:80@shifu:Aerrty31"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-400/60 dark:border-pink-700/60 text-xs font-mono font-bold text-pink-700 dark:text-pink-300 focus:border-pink-500 focus:outline-none"
              />
              {parsedServerLine ? (
                <div className="mt-1.5 flex flex-wrap gap-2 text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                  <span>✓ Host: {parsedServerLine.sshHost}</span>
                  <span>• Port: {parsedServerLine.sshPort}</span>
                  <span>• User: {parsedServerLine.sshUser}</span>
                  <span>• Pass: {parsedServerLine.sshPass}</span>
                </div>
              ) : (
                <div className="mt-1 text-[10px] text-rose-500 font-medium">
                  Format attendu : www.peddygist.com:80@shifu:Aerrty31
                </div>
              )}
            </div>

            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-8">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Remark / Nom du serveur
                </label>
                <input
                  type="text"
                  required
                  value={serverRemarkInput}
                  onChange={(e) => {
                    setTouchedServerEditor(true);
                    setServerRemarkInput(e.target.value);
                  }}
                  placeholder="KCORP TECH"
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-semibold text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
              <div className="col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Udpgw
                </label>
                <input
                  type="number"
                  min={0}
                  max={65535}
                  required
                  value={serverUdpgwInput}
                  onChange={(e) => {
                    setTouchedServerEditor(true);
                    setServerUdpgwInput(Number(e.target.value));
                  }}
                  className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Dedicated Payload Field */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nouveau Payload (HTTP / WebSocket)
              </label>
              <textarea
                rows={4}
                required
                value={serverPayloadInput}
                onChange={(e) => {
                  setTouchedServerEditor(true);
                  setServerPayloadInput(e.target.value);
                }}
                placeholder="GET / HTTP/1.1[crlf]Host: [host][crlf]..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-[11px] font-mono text-pink-700 dark:text-pink-300 focus:border-pink-500 focus:outline-none resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Notification temps réel envoyée aux utilisateurs
              </label>
              <input
                type="text"
                value={serverNotifInput}
                onChange={(e) => {
                  setTouchedServerEditor(true);
                  setServerNotifInput(e.target.value);
                }}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs text-slate-700 dark:text-slate-200 focus:border-pink-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={rotatingServer}
              className="w-full min-h-[46px] rounded-xl bg-slate-900 dark:bg-[#24182E] hover:bg-slate-800 dark:hover:bg-[#312040] disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors border border-pink-500/40 shadow-md shadow-pink-500/10"
            >
              <RotateCw size={15} className={rotatingServer ? 'animate-spin text-pink-400' : 'text-pink-400'} />
              <span>
                {rotatingServer
                  ? 'Basculement en cours...'
                  : `Valider le nouveau serveur & Notifier (${stats.activeCount} actif(s))`}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                copyText('token-active-server', buildActiveServerToken(), 'Token serveur actif')
              }
              className="w-full min-h-[40px] rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
              title="Token shifu://config/... pour activer un client (ou plusieurs) via import dans l'APK"
            >
              {copiedKey === 'token-active-server' ? <Check size={14} /> : <Key size={14} />}
              <span>Copier le token d’activation (SSH-Payload)</span>
            </button>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Ce token peut être importé dans l’APK (menu ⋮ → Importer le token admin) pour activer un utilisateur sans passer par l’ID, ou partagé pour une activation manuelle.
            </p>
          </form>
          )}

          {/* CARD 3: Gestion des revendeurs — SUPER-ADMIN uniquement */}
          {adminRole === 'superadmin' && (
            <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-violet-200/70 dark:border-violet-900/35 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-violet-100 dark:border-violet-950/60">
                <Users size={18} className="text-violet-500" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Gestion des Revendeurs
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Créer des panneaux pour d’autres revendeurs avec quotas personnalisés
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateReseller} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      UID Firebase du revendeur *
                    </label>
                    <input
                      type="text"
                      value={resellerUid}
                      onChange={(e) => setResellerUid(e.target.value)}
                      placeholder="Copié depuis la page « non autorisé »"
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D0A11] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Email Gmail
                    </label>
                    <input
                      type="email"
                      value={resellerEmail}
                      onChange={(e) => setResellerEmail(e.target.value)}
                      placeholder="revendeur@gmail.com"
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D0A11] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Label / Boutique
                    </label>
                    <input
                      type="text"
                      value={resellerLabel}
                      onChange={(e) => setResellerLabel(e.target.value)}
                      placeholder="Boutique Douala"
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D0A11] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Package quota
                    </label>
                    <select
                      value={resellerPackage}
                      onChange={(e) => setResellerPackage(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D0A11] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    >
                      <option value="unlimited">Illimité</option>
                      <option value="100gb">100 Go</option>
                      <option value="200gb">200 Go</option>
                      <option value="500gb">500 Go</option>
                      <option value="1tb">1 To</option>
                      <option value="custom">Personnalisé (Go)</option>
                    </select>
                  </div>
                  {resellerPackage === 'custom' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Quota personnalisé (Go)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={resellerCustomGb}
                        onChange={(e) => setResellerCustomGb(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D0A11] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Max clients (0 = illimité)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={resellerMaxClients}
                      onChange={(e) => setResellerMaxClients(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D0A11] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={creatingReseller}
                  className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-violet-500/20"
                >
                  <UserPlus size={16} />
                  <span>{creatingReseller ? 'Création...' : 'Créer le revendeur'}</span>
                </button>
              </form>

              {/* Liste des revendeurs */}
              <div className="space-y-2 pt-2">
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  Revendeurs ({resellers.length})
                </p>
                {loadingResellers && (
                  <p className="text-xs text-slate-500">Chargement...</p>
                )}
                {!loadingResellers && resellers.length === 0 && (
                  <p className="text-xs text-slate-500">Aucun revendeur pour le moment.</p>
                )}
                {resellers.map((r) => (
                  <div
                    key={r.uid}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D0A11] p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {r.label || r.email}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono truncate">{r.email}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Quota :{' '}
                        {r.quotaBytesLimit < 0
                          ? 'Illimité'
                          : `${formatBytes(r.quotaBytesUsed || 0)} / ${formatBytes(r.quotaBytesLimit)}`}
                        {r.maxClients > 0 ? ` · max ${r.maxClients} clients` : ''}
                        {' · '}
                        <span className={r.status === 'active' ? 'text-emerald-500' : 'text-rose-500'}>
                          {r.status === 'active' ? 'Actif' : 'Suspendu'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        confirmSuspendUid === r.uid
                          ? handleToggleResellerStatus(r)
                          : setConfirmSuspendUid(r.uid)
                      }
                      className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold transition-colors ${
                        r.status === 'active'
                          ? 'bg-rose-500/10 text-rose-600 hover:bg-rose-500/20'
                          : 'bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20'
                      }`}
                    >
                      {confirmSuspendUid === r.uid
                        ? 'Confirmer ?'
                        : r.status === 'active'
                        ? 'Suspendre'
                        : 'Réactiver'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (7 cols): User Accounts Management */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-2">
                <Radio size={18} className="text-pink-500" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Gestion des Comptes Utilisateurs
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Utilisateurs connectés au serveur • Synchronisation APK temps réel
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onJumpToClientSimulator}
                className="min-h-[36px] px-3 rounded-xl bg-pink-500/10 hover:bg-pink-500/15 border border-pink-500/30 text-pink-600 dark:text-pink-400 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Smartphone size={14} />
                <span>Aperçu APK Client</span>
              </button>
            </div>

            {/* Search & Filter */}
            <div className="flex flex-wrap gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={15} className="absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher par ID (SHIFU-..., XB-...), nom, serveur ou user..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40">
                {[
                  { id: 'all', label: 'Tous' },
                  { id: 'active', label: 'Actifs' },
                  { id: 'suspended', label: 'Suspendus' },
                  { id: 'expired', label: 'Expirés' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id as 'all' | 'active' | 'suspended' | 'expired')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      statusFilter === f.id
                        ? 'bg-white dark:bg-[#24192F] text-pink-600 dark:text-pink-400 shadow-sm'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clients List */}
            {loadingClients ? (
              <div className="py-12 text-center space-y-2">
                <RefreshCw size={24} className="mx-auto text-pink-500 animate-spin" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chargement des comptes utilisateurs...
                </p>
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="py-12 text-center space-y-2 rounded-2xl bg-slate-50 dark:bg-[#0D0A11] border border-dashed border-pink-200 dark:border-pink-900/40 p-6">
                <Shield size={28} className="mx-auto text-pink-400" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Aucun utilisateur trouvé
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  Entrez un ID <code className="font-mono text-pink-500">SHIFU-XXXX-XXXX</code> à gauche et cliquez sur <strong>Activer le compte</strong> pour pousser la configuration verrouillée vers son APK.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredClients.map((client) => {
                  const isUnlimited = client.quotaGb <= 0 || client.quotaBytes <= 0;
                  const pct =
                    !isUnlimited && client.quotaBytes > 0
                      ? Math.min(100, Math.round((client.consumedBytes / client.quotaBytes) * 100))
                      : 0;
                  const isSuspended = client.status === 'suspended';
                  const expired = isClientExpired(client);
                  const needsServerSync =
                    client.sshHost !== activeSshHost ||
                    client.sshUser !== activeSshUser ||
                    client.sshPass !== activeSshPass;

                  const clientSshUri = buildSshUri({
                    remark: client.remark,
                    sshHost: client.sshHost,
                    sshPort: client.sshPort,
                    udpgwPort: client.udpgwPort,
                    sshUser: client.sshUser,
                    sshPass: client.sshPass,
                    payload: client.payload,
                  });

                  return (
                    <div
                      key={client.clientId}
                      className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                        isSuspended || expired
                          ? 'bg-amber-500/5 border-amber-500/30'
                          : 'bg-slate-50/80 dark:bg-[#0D0A11] border-slate-200/80 dark:border-pink-900/35'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-pink-500/15 text-pink-600 dark:text-pink-400 border border-pink-500/25">
                              {client.clientId}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(`id-${client.clientId}`, client.clientId, 'ID App')}
                              className="text-slate-400 hover:text-pink-500 transition-colors"
                              title="Copier l'ID"
                            >
                              {copiedKey === `id-${client.clientId}` ? (
                                <Check size={14} className="text-emerald-500" />
                              ) : (
                                <Copy size={14} />
                              )}
                            </button>
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {client.clientName}
                            </span>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                                isSuspended
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : expired
                                  ? 'bg-rose-500/15 text-rose-500'
                                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {isSuspended ? 'Suspendu' : expired ? 'Expiré' : 'Actif'}
                            </span>
                            {client.locked && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-pink-500/10 text-pink-600 dark:text-pink-300 inline-flex items-center gap-1">
                                <Lock size={10} /> Verrouillé
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            <span>
                              Serveur: <strong className="text-slate-700 dark:text-slate-200">{client.sshHost}:{client.sshPort}@{client.sshUser}:{client.sshPass}</strong>
                            </span>
                            <span>
                              Expire: <strong className={expired ? 'text-rose-500' : 'text-slate-700 dark:text-slate-200'}>{client.expireDate}</strong>
                            </span>
                            <span>Rev #{client.configRevision}</span>
                            {needsServerSync ? (
                              <span className="text-amber-500 font-semibold">• Ancien serveur</span>
                            ) : (
                              <span className="text-emerald-500 font-semibold">• Serveur à jour</span>
                            )}
                          </div>
                        </div>

                        <div className="text-right tabular-nums">
                          <div className="text-sm font-extrabold text-pink-600 dark:text-pink-400 font-mono flex items-center justify-end gap-1">
                            {isUnlimited ? (
                              <>
                                <InfinityIcon size={15} />
                                <span>Ilimitado</span>
                              </>
                            ) : (
                              <span>{client.quotaGb} Go</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatBytes(client.consumedBytes)} utilisés
                          </div>
                        </div>
                      </div>

                      {!isUnlimited && (
                        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              pct >= 90 ? 'bg-rose-500' : 'bg-gradient-to-r from-pink-500 to-rose-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {needsServerSync && (
                            <button
                              type="button"
                              onClick={() => handleSyncClientToLatestServer(client)}
                              className="px-2.5 py-1.5 rounded-lg bg-pink-500 text-white text-[11px] font-bold flex items-center gap-1 shadow-sm"
                            >
                              <RotateCw size={12} />
                              <span>Basculer nouveau serveur</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleExtend5Days(client)}
                            className="px-2.5 py-1.5 rounded-lg bg-pink-500/10 hover:bg-pink-500/20 text-pink-600 dark:text-pink-400 text-[11px] font-semibold flex items-center gap-1"
                          >
                            <CalendarPlus size={12} />
                            <span>+5 Jours</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickAdd5Gb(client)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold flex items-center gap-1"
                          >
                            <Plus size={12} />
                            <span>+5 Go</span>
                          </button>

                          {!isUnlimited && (
                            <button
                              type="button"
                              onClick={() => handleSetUnlimited(client)}
                              className="px-2.5 py-1.5 rounded-lg bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-fuchsia-600 dark:text-fuchsia-400 text-[11px] font-semibold flex items-center gap-1"
                            >
                              <InfinityIcon size={12} />
                              <span>Ilimitado</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleClientStatus(client)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 ${
                              isSuspended
                                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {isSuspended ? <PlayCircle size={12} /> : <PauseCircle size={12} />}
                            <span>{isSuspended ? 'Activer' : 'Suspendre'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(client)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-[#1E1626] hover:bg-slate-200 dark:hover:bg-[#2A1F36] text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1"
                          >
                            <Edit3 size={12} />
                            <span>Modifier</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => copyText(`uri-${client.clientId}`, clientSshUri, 'URI SSH')}
                            className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-[#1E1626] text-slate-500 dark:text-slate-400 hover:text-pink-500 text-[11px] font-semibold flex items-center gap-1"
                            title="Copier l'URI SSH"
                          >
                            {copiedKey === `uri-${client.clientId}` ? <Check size={12} /> : <Copy size={12} />}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `token-${client.clientId}`,
                                buildClientImportToken(client),
                                'Token importable'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[11px] font-semibold flex items-center gap-1"
                            title="Générer un token shifu://config/... à coller dans l'APK (Importer le token admin)"
                          >
                            {copiedKey === `token-${client.clientId}` ? (
                              <Check size={12} />
                            ) : (
                              <Key size={12} />
                            )}
                            <span>Token</span>
                          </button>
                        </div>

                        {confirmDeleteId === client.clientId ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteClient(client.clientId)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(client.clientId)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                            title="Supprimer ce client"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Client Modal */}
      {editingClient && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#15101A] border border-pink-200 dark:border-pink-900/50 p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-2">
                <Key size={18} className="text-pink-500" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Modifier le Compte • {editingClient.clientId}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    La mise à jour s’applique en temps réel sur l’APK
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nom du client
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Remark
                </label>
                <input
                  type="text"
                  required
                  value={editRemark}
                  onChange={(e) => setEditRemark(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Serveur (host:port@user:pass)
              </label>
              <input
                type="text"
                required
                value={editServerLine}
                onChange={(e) => setEditServerLine(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono text-pink-600 dark:text-pink-400 focus:border-pink-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Udpgw
                </label>
                <input
                  type="number"
                  min={0}
                  max={65535}
                  required
                  value={editUdpgwPort}
                  onChange={(e) => setEditUdpgwPort(Number(e.target.value))}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Limit (connexions)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={editMaxConnections}
                  onChange={(e) => setEditMaxConnections(Number(e.target.value))}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Datos
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditUnlimited(!editUnlimited)}
                    className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                      editUnlimited
                        ? 'bg-pink-500 text-white'
                        : 'bg-slate-100 dark:bg-[#0D0A11] text-slate-500'
                    }`}
                  >
                    {editUnlimited ? 'Ilimitado' : 'Limité (Go)'}
                  </button>
                </div>
                {editUnlimited ? (
                  <div className="min-h-[38px] px-3 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center gap-1.5 text-xs font-bold text-pink-500">
                    <InfinityIcon size={14} />
                    <span>Datos : Ilimitado</span>
                  </div>
                ) : (
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    required
                    value={editQuotaGb}
                    onChange={(e) => setEditQuotaGb(e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date d’expiration
                </label>
                <input
                  type="date"
                  required
                  value={editExpireDate}
                  onChange={(e) => setEditExpireDate(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payload HTTP / SSH
              </label>
              <textarea
                rows={3}
                required
                value={editPayload}
                onChange={(e) => setEditPayload(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-[11px] font-mono text-pink-700 dark:text-pink-300 focus:border-pink-500 focus:outline-none resize-y"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Verrouiller les paramètres dans l’APK
                </span>
                <input
                  type="checkbox"
                  checked={editLocked}
                  onChange={(e) => setEditLocked(e.target.checked)}
                  className="w-4 h-4 accent-pink-500"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 cursor-pointer">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Réinitialiser le compteur consommé (0 B)
                </span>
                <input
                  type="checkbox"
                  checked={editResetUsage}
                  onChange={(e) => setEditResetUsage(e.target.checked)}
                  className="w-4 h-4 accent-pink-500"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                className="min-h-[40px] px-4 rounded-xl bg-slate-100 dark:bg-[#1E1626] text-slate-700 dark:text-slate-300 text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Globe size={14} />
                <span>{savingEdit ? 'Enregistrement...' : 'Appliquer & Synchroniser'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
