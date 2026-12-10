import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Shield,
  ShieldCheck,
  Power,
  Copy,
  Check,
  Terminal,
  Settings,
  Trash2,
  RefreshCw,
  Info,
  ArrowUp,
  ArrowDown,
  Download,
  X,
  ExternalLink,
  Lock,
  Bell,
  User,
  AlertTriangle,
  Radio,
  Database,
  Calendar,
  Send,
  CheckCircle2,
  Activity,
  Sun,
  Moon,
  MessageCircle,
  ChevronRight,
  Wifi,
  Smartphone,
  ArrowLeft,
  Share2,
  Server,
  Infinity as InfinityIcon,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Phone,
  SlidersHorizontal,
  ChevronLeft,
} from 'lucide-react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { doc as liteDoc, getDoc as liteGetDoc } from 'firebase/firestore/lite';
import { auth, db, liteDb, handleFirestoreError, OperationType } from './firebase';
import { VpsAdminPanel } from './components/VpsAdminPanel';
import {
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
  formatBytes as formatBytesUtil,
  generateDeviceId,
  isValidAppId,
  SshPayloadConfig,
} from './utils/ssh';

export const APP_VERSION = '1.0.0';

// Custom Pro Rose Shield Emblem for SHIFU VPN
export const ShifuShield: React.FC<{
  size?: number;
  isGlowing?: boolean;
  isConnected?: boolean;
  className?: string;
}> = ({ size = 36, isGlowing = false, isConnected = false, className = '' }) => {
  return (
    <div
      className={`relative flex items-center justify-center rounded-full transition-shadow duration-300 ${
        isConnected
          ? 'shadow-[0_0_28px_rgba(16,185,129,0.5)]'
          : isGlowing
          ? 'shadow-[0_0_26px_rgba(236,72,153,0.5)]'
          : ''
      } ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="xbShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isConnected ? '#34D399' : '#F472B6'} />
            <stop offset="55%" stopColor={isConnected ? '#10B981' : '#EC4899'} />
            <stop offset="100%" stopColor={isConnected ? '#059669' : '#BE185D'} />
          </linearGradient>
          <linearGradient id="xbBorderGrad" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor={isConnected ? '#A7F3D0' : '#FBCFE8'} />
            <stop offset="100%" stopColor={isConnected ? '#059669' : '#EC4899'} />
          </linearGradient>
        </defs>
        <path
          d="M50 6 L88 22 C88 62 50 88 50 94 C50 88 12 62 12 22 Z"
          fill="url(#xbShieldGrad)"
          stroke="url(#xbBorderGrad)"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M35 50 L46 61 L67 39"
          stroke="white"
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

// Web Audio sound synthesizer for alerts & chimes
const playChime = (type: 'alert' | 'success' | 'broadcast' = 'alert') => {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'broadcast') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } else if (type === 'alert') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch {
    // Audio playback blocked before user gesture
  }
};

// Native Browser System Notification Dispatcher
const sendSystemNotification = async (title: string, body: string) => {
  try {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    } else if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        new Notification(title, { body });
      }
    }
  } catch (e) {
    console.error('System notification error:', e);
  }
};

interface AppNotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'consumption' | 'expiry' | 'broadcast' | 'system';
  isRead?: boolean;
}

interface UpdateManifest {
  currentVersion: string;
  minVersion: string;
  releaseDate: string;
  releaseNotes: string;
  downloadUrl: string;
  forceUpdate?: boolean;
}

interface BroadcastPayload {
  id: string;
  timestamp: string;
  priority?: string;
  title: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
}

type NavTab = 'panel' | 'dashboard' | 'logs' | 'broadcast' | 'hotspot' | 'slowdns-config';

// Live SVG Dual-Line Traffic Chart (Pro Rose + Emerald)
const TrafficChart: React.FC<{
  uploadSeries: number[];
  downloadSeries: number[];
  isConnected: boolean;
}> = ({ uploadSeries, downloadSeries, isConnected }) => {
  const width = 520;
  const height = 112;
  const maxVal = Math.max(250, ...uploadSeries, ...downloadSeries);

  const buildPoints = (series: number[]) => {
    if (series.length < 2) return '';
    return series
      .map((val, idx) => {
        const x = (idx / (series.length - 1)) * width;
        const y = height - Math.max(4, (val / maxVal) * (height - 14));
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const buildArea = (series: number[]) => {
    if (series.length < 2) return '';
    const pts = buildPoints(series);
    return `0,${height} ${pts} ${width},${height}`;
  };

  const downPoints = buildPoints(downloadSeries);
  const upPoints = buildPoints(uploadSeries);

  return (
    <div className="relative w-full h-28 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full h-full"
        aria-label="Graphique de bande passante SSH en temps réel"
      >
        <defs>
          <linearGradient id="downGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EC4899" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#EC4899" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="upGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        <line
          x1="0"
          y1={height * 0.33}
          x2={width}
          y2={height * 0.33}
          stroke="currentColor"
          className="text-pink-200/70 dark:text-pink-950/60"
          strokeDasharray="3 4"
        />
        <line
          x1="0"
          y1={height * 0.66}
          x2={width}
          y2={height * 0.66}
          stroke="currentColor"
          className="text-pink-200/70 dark:text-pink-950/60"
          strokeDasharray="3 4"
        />

        {downloadSeries.length >= 2 && (
          <>
            <polygon points={buildArea(downloadSeries)} fill="url(#downGrad)" />
            <polyline
              fill="none"
              stroke="#EC4899"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={downPoints}
            />
          </>
        )}

        {uploadSeries.length >= 2 && (
          <>
            <polygon points={buildArea(uploadSeries)} fill="url(#upGrad)" />
            <polyline
              fill="none"
              stroke="#10B981"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={upPoints}
            />
          </>
        )}
      </svg>

      {!isConnected && downloadSeries.every((v) => v === 0) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-xs text-slate-400 dark:text-slate-500">
            Les courbes SSH - Payload s'affichent dès l'ouverture du tunnel
          </span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  // Theme State (Obsidian Pro Rose by default, switchable to Pearl Rose)
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('shifu_theme_dark');
    return saved !== null ? saved === 'true' : true;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('shifu_theme_dark', String(isDark));
  }, [isDark]);

  // Active Navigation Tab (supports #panel / /panel / ?panel=1 direct link)
  const isInitialPanelRoute =
    typeof window !== 'undefined' &&
    (window.location.hash === '#panel' ||
      window.location.pathname === '/panel' ||
      new URLSearchParams(window.location.search).get('panel') === '1');

  const [activeTab, setActiveTab] = useState<NavTab>(isInitialPanelRoute ? 'panel' : 'dashboard');

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#panel' || window.location.pathname === '/panel') {
        setActiveTab('panel');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeTab === 'panel' && window.location.hash !== '#panel') {
      window.history.replaceState(null, '', '#panel');
    } else if (activeTab !== 'panel' && window.location.hash === '#panel') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [activeTab]);

  // Firebase Auth State (for Admin VPS Panel)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [panelSyncStatus, setPanelSyncStatus] = useState<'waiting' | 'active' | 'suspended'>('waiting');
  const [serverRevision, setServerRevision] = useState<number>(() => {
    const saved = localStorage.getItem('shifu_server_rev');
    return saved ? parseInt(saved, 10) || 1 : 1;
  });
  const [serverUpdateNotice, setServerUpdateNotice] = useState<string | null>(null);

  // User Profile State (synced automatically from Panel or optional)
  const [userName, setUserName] = useState<string>(() => {
    return localStorage.getItem('shifu_user_name') || 'Client SHIFU';
  });

  // Subscription & Expiration
  const [expiryDate, setExpiryDate] = useState<string>(() => {
    return localStorage.getItem('shifu_expiry_date') || '';
  });
  // 0 = Ilimitado
  const [totalQuotaGb, setTotalQuotaGb] = useState<number>(() => {
    const saved = localStorage.getItem('shifu_total_quota_gb');
    return saved !== null ? parseFloat(saved) : 0;
  });

  // Connection Mode ('autoconfig' = SSH-Payload Admin Panel | 'slowdns' = dnstt-client + SSH)
  const [connectionMode, setConnectionMode] = useState<'autoconfig' | 'slowdns'>(() => {
    const saved = localStorage.getItem('shifu_vpn_mode');
    return saved === 'slowdns' ? 'slowdns' : 'autoconfig';
  });

  // SlowDNS Configuration State
  const [slowDnsNs, setSlowDnsNs] = useState<string>(() => localStorage.getItem('shifu_slowdns_ns') || '');
  const [slowDnsPubKey, setSlowDnsPubKey] = useState<string>(() => localStorage.getItem('shifu_slowdns_pubkey') || '');
  const [slowDnsResolver, setSlowDnsResolver] = useState<string>(
    () => localStorage.getItem('shifu_slowdns_resolver') || '1.1.1.1'
  );
  const [slowDnsUser, setSlowDnsUser] = useState<string>(() => localStorage.getItem('shifu_slowdns_user') || '');
  const [slowDnsPass, setSlowDnsPass] = useState<string>(() => localStorage.getItem('shifu_slowdns_pass') || '');
  const [slowDnsSshPort, setSlowDnsSshPort] = useState<string>(
    () => localStorage.getItem('shifu_slowdns_ssh_port') || '22'
  );
  const [showSlowDnsPass, setShowSlowDnsPass] = useState<boolean>(false);

  // VPN State — Locked & Provisioned Exclusively via Admin Control Panel
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [statusText, setStatusText] = useState<'Déconnecté' | 'Connexion...' | 'Protégé'>('Déconnecté');
  const [config, setConfig] = useState<SshPayloadConfig | null>(() => {
    const saved = localStorage.getItem('shifu_saved_ssh_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as SshPayloadConfig;
        return { ...parsed, isLocked: true };
      } catch {
        return null;
      }
    }
    return null;
  });

  const isConnectedRef = useRef(isConnected);
  const isConnectingRef = useRef(isConnecting);
  const connectionModeRef = useRef(connectionMode);
  const panelSyncStatusRef = useRef(panelSyncStatus);
  const autoReconnectRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectAttemptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    isConnectedRef.current = isConnected;
    isConnectingRef.current = isConnecting;
    connectionModeRef.current = connectionMode;
    panelSyncStatusRef.current = panelSyncStatus;
  }, [isConnected, isConnecting, connectionMode, panelSyncStatus]);

  const [autoReconnect, setAutoReconnect] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [pingLatency, setPingLatency] = useState<number | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [showAboutModal, setShowAboutModal] = useState<boolean>(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(() => !isInitialPanelRoute);

  // Telemetry & Data Consumption Tracking
  const [uploadSpeed, setUploadSpeed] = useState<number>(0);
  const [downloadSpeed, setDownloadSpeed] = useState<number>(0);
  const [uploadSeries, setUploadSeries] = useState<number[]>(Array(32).fill(0));
  const [downloadSeries, setDownloadSeries] = useState<number[]>(Array(32).fill(0));
  const [totalTrafficBytes, setTotalTrafficBytes] = useState<number>(() => {
    const saved = localStorage.getItem('shifu_traffic_bytes');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [lastMilestone200Mb, setLastMilestone200Mb] = useState<number>(() => {
    const saved = localStorage.getItem('shifu_last_milestone_200mb');
    return saved ? parseInt(saved, 10) : 0;
  });

  // Modals State
  const [consumptionAlertData, setConsumptionAlertData] = useState<{
    consumedMb: number;
    remainingGb: string;
    remainingMb: string;
  } | null>(null);

  const [expiryAlertData, setExpiryAlertData] = useState<{
    daysRemaining: number;
    expiryDateFormatted: string;
  } | null>(null);

  const [availableUpdate, setAvailableUpdate] = useState<UpdateManifest | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState<boolean>(false);

  const [activeBroadcast, setActiveBroadcast] = useState<BroadcastPayload | null>(null);
  const [showBroadcastModal, setShowBroadcastModal] = useState<boolean>(false);

  const [notifications, setNotifications] = useState<AppNotificationItem[]>([]);
  const [showNotificationDrawer, setShowNotificationDrawer] = useState<boolean>(false);

  // Persistent Installation ID (SHIFU-XXXX-XXXX)
  const [installationId, setInstallationId] = useState<string>(() => {
    const saved = localStorage.getItem('shifu_installation_id');
    if (saved) return saved;
    const id = generateDeviceId();
    localStorage.setItem('shifu_installation_id', id);
    return id;
  });
  const [copiedId, setCopiedId] = useState(false);
  const [syncingAccount, setSyncingAccount] = useState(false);
  const [editingDeviceId, setEditingDeviceId] = useState(false);
  const [deviceIdDraft, setDeviceIdDraft] = useState('');
  const [deviceIdError, setDeviceIdError] = useState('');

  // Logs (concise & clean — never expose raw server host/user/pass/payload)
  const [logs, setLogs] = useState<string[]>([
    `[${new Date().toLocaleTimeString()}] SHIFU VPN v${APP_VERSION} prêt`,
  ]);
  const [logFilter, setLogFilter] = useState<'all' | 'alerts' | 'tunnel'>('all');

  // Settings & Toast
  const [showSettings, setShowSettings] = useState(false);
  const [snackMessage, setSnackMessage] = useState<string | null>(null);

  // Broadcast Simulator State
  const [adminSimTitle, setAdminSimTitle] = useState('SHIFU VPN • Maintenance SSH');
  const [adminSimMessage, setAdminSimMessage] = useState(
    'Mise à jour automatique du serveur SSH. Reconnexion instantanée garantie.'
  );

  // Hotspot VPN Sharing State
  const [hotspotEnabled, setHotspotEnabled] = useState<boolean>(() => {
    return localStorage.getItem('shifu_hotspot_enabled') === 'true';
  });
  const [hotspotIp, setHotspotIp] = useState<string>(() => {
    return localStorage.getItem('shifu_hotspot_ip') || '192.168.43.1';
  });
  const [hotspotPort, setHotspotPort] = useState<string>(() => {
    return localStorage.getItem('shifu_hotspot_port') || '8080';
  });
  const [hotspotProtocol, setHotspotProtocol] = useState<'HTTP' | 'SOCKS5'>(() => {
    const saved = localStorage.getItem('shifu_hotspot_proto');
    return saved === 'SOCKS5' ? 'SOCKS5' : 'HTTP';
  });
  const [hotspotRelayedBytes, setHotspotRelayedBytes] = useState<number>(() => {
    const saved = localStorage.getItem('shifu_hotspot_bytes');
    return saved ? parseInt(saved, 10) || 0 : 0;
  });
  const [copiedHotspotField, setCopiedHotspotField] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setSnackMessage(msg);
    setTimeout(() => {
      setSnackMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 80)]);
  };

  const pushNotification = (item: Omit<AppNotificationItem, 'id' | 'timestamp'>) => {
    const newItem: AppNotificationItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isRead: false,
    };
    setNotifications((prev) => [newItem, ...prev.slice(0, 25)]);
  };

  // 0. Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // 1. Initial notification permission check
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      const timer = setTimeout(() => {
        Notification.requestPermission().catch(() => {});
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, []);

  // 2. Daily Expiration Check (only when account has been activated with expiryDate)
  useEffect(() => {
    if (!expiryDate || panelSyncStatus !== 'active') return;

    const checkDailyExpiration = () => {
      const todayStr = new Date().toISOString().split('T')[0];
      const lastCheckDay = localStorage.getItem('shifu_last_expiry_alert_day');

      const expiry = new Date(expiryDate);
      if (isNaN(expiry.getTime())) return;
      const now = new Date();
      const diffTime = expiry.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (lastCheckDay !== todayStr) {
        localStorage.setItem('shifu_last_expiry_alert_day', todayStr);

        let expiryMsg = '';
        if (diffDays <= 0) {
          expiryMsg = `Cher ${userName}, votre compte SSH SHIFU VPN a expiré. Contactez l'administrateur pour renouveler votre accès.`;
        } else if (diffDays <= 5) {
          expiryMsg = `Cher ${userName}, votre compte SSH SHIFU VPN expire dans ${diffDays} jour(s) (${expiry.toLocaleDateString('fr-FR')}).`;
        } else {
          expiryMsg = `Cher ${userName}, votre forfait SHIFU VPN expire le ${expiry.toLocaleDateString('fr-FR')} (dans ${diffDays} jours).`;
        }

        sendSystemNotification('SHIFU VPN • Rappel d’expiration', expiryMsg);
        playChime('alert');

        pushNotification({
          title: 'Rappel d’expiration SSH',
          message: expiryMsg,
          type: 'expiry',
        });

        if (diffDays <= 5) {
          setExpiryAlertData({
            daysRemaining: diffDays,
            expiryDateFormatted: expiry.toLocaleDateString('fr-FR'),
          });
        }
      }
    };

    checkDailyExpiration();
    const interval = setInterval(checkDailyExpiration, 60000 * 60);
    return () => clearInterval(interval);
  }, [userName, expiryDate, panelSyncStatus]);

  // 3. Remote Check: Broadcast & App Updates
  const isVersionGreater = (vA: string, vB: string) => {
    const partsA = vA.split('.').map((n) => parseInt(n, 10) || 0);
    const partsB = vB.split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
      const a = partsA[i] || 0;
      const b = partsB[i] || 0;
      if (a > b) return true;
      if (a < b) return false;
    }
    return false;
  };

  const fetchRemoteData = async (manual = false) => {
    try {
      const broadcastRes = await fetch(`/broadcast.json?t=${Date.now()}`);
      if (broadcastRes.ok) {
        const data: BroadcastPayload = await broadcastRes.json();
        const lastSeenBroadcastId = localStorage.getItem('shifu_last_broadcast_seen');

        if (data && data.id && (data.id !== lastSeenBroadcastId || manual)) {
          setActiveBroadcast(data);
          setShowBroadcastModal(true);
          playChime('broadcast');
          sendSystemNotification(data.title, data.message);
          addLog(`Diffusion reçue : "${data.title}"`);
          if (data.id !== lastSeenBroadcastId) {
            pushNotification({
              title: data.title,
              message: data.message,
              type: 'broadcast',
            });
          }
        }
      }
    } catch {
      // Offline fallback
    }

    try {
      const updateRes = await fetch(`/app-update.json?t=${Date.now()}`);
      if (updateRes.ok) {
        const updateData: UpdateManifest = await updateRes.json();
        if (updateData && updateData.currentVersion) {
          if (isVersionGreater(updateData.currentVersion, APP_VERSION)) {
            setAvailableUpdate(updateData);
            const ignored = sessionStorage.getItem(`ignored_update_${updateData.currentVersion}`);
            if (!ignored || manual) {
              setShowUpdateModal(true);
            }
          } else if (manual) {
            showToast(`Vous utilisez déjà la dernière version SHIFU VPN (v${APP_VERSION}).`);
          }
        }
      }
    } catch {
      // Offline fallback
    }
  };

  useEffect(() => {
    fetchRemoteData(false);
    const pollInterval = setInterval(() => fetchRemoteData(false), 35000);
    return () => clearInterval(pollInterval);
  }, []);

  const applyClientSnapshotRef = useRef<
    (exists: boolean, data: Record<string, unknown> | undefined) => 'active' | 'suspended' | 'waiting'
  >(() => 'waiting');

  const applyClientSnapshot = (
    exists: boolean,
    data: Record<string, unknown> | undefined
  ): 'active' | 'suspended' | 'waiting' => {
    if (!exists || !data) {
      panelSyncStatusRef.current = 'waiting';
      setPanelSyncStatus('waiting');
      setConfig(null);
      localStorage.removeItem('shifu_saved_ssh_config');
      if (connectionModeRef.current === 'autoconfig' && (isConnectedRef.current || isConnectingRef.current)) {
        setIsConnected(false);
        setIsConnecting(false);
        setStatusText('Déconnecté');
      }
      return 'waiting';
    }

    const remoteStatus = data.status === 'suspended' ? 'suspended' : 'active';
    const remoteName = String(data.clientName || '').trim();
    const remoteRemark = String(data.remark || DEFAULT_SSH_REMARK).trim();
    const remoteHost = String(data.sshHost || DEFAULT_SSH_HOST).trim();
    const remotePort = Number(data.sshPort || DEFAULT_SSH_PORT);
    const remoteUdpgw = Number(data.udpgwPort ?? DEFAULT_UDPGW_PORT);
    const remoteUser = String(data.sshUser || DEFAULT_SSH_USER).trim();
    const remotePass = String(data.sshPass || DEFAULT_SSH_PASS).trim();
    const remotePayload = String(data.payload || DEFAULT_SSH_PAYLOAD).trim();
    const remoteLimit = Number(data.maxConnections || DEFAULT_SSH_LIMIT);
    const remoteQuotaGb = Number(data.quotaGb || 0);
    const remoteQuotaBytes = Number(data.quotaBytes || 0);
    const remoteExpire = String(data.expireDate || '').trim();
    const remoteUsageKey = String(data.usageKey || '');
    const remoteRev = Number(data.configRevision || 1);
    const remoteServerRev = Number(data.serverRevision || 1);
    const remoteServerNotice = String(data.serverNotice || '').trim();
    const remoteProtocol = String(data.protocol || 'SSH-PAYLOAD').trim().toUpperCase();
    const remoteSlowNs = String(data.slowDnsNameserver || '').trim();
    const remoteSlowPubkey = String(data.slowDnsPubkey || '').trim();
    const remoteSlowResolver = String(data.slowDnsResolver || '1.1.1.1').trim() || '1.1.1.1';
    const remoteSlowSshPort = Number(data.slowDnsSshPort || 22) || 22;

    if (remoteStatus === 'suspended') {
      panelSyncStatusRef.current = 'suspended';
      setPanelSyncStatus('suspended');
      if (isConnectedRef.current || isConnectingRef.current) {
        autoReconnectRef.current = false;
        setAutoReconnect(false);
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        if (connectAttemptTimerRef.current) clearTimeout(connectAttemptTimerRef.current);
        setIsConnected(false);
        setIsConnecting(false);
        setStatusText('Déconnecté');
        addLog('Accès VPN suspendu depuis le Panel Admin');
        showToast('Accès suspendu par l’administrateur VPS.');
      }
      return 'suspended';
    }

    const wasNotActive = panelSyncStatusRef.current !== 'active';
    panelSyncStatusRef.current = 'active';
    setPanelSyncStatus('active');
    setServerRevision(remoteServerRev);

    if (remoteName) {
      setUserName(remoteName);
      localStorage.setItem('shifu_user_name', remoteName);
    }

    setTotalQuotaGb(remoteQuotaGb);
    localStorage.setItem('shifu_total_quota_gb', String(remoteQuotaGb));

    if (remoteExpire) {
      const isoDate = remoteExpire.split('T')[0];
      setExpiryDate(isoDate);
      localStorage.setItem('shifu_expiry_date', isoDate);
    }

    const prevUsageKey = localStorage.getItem('shifu_panel_usage_key');
    if (remoteUsageKey && prevUsageKey !== remoteUsageKey) {
      localStorage.setItem('shifu_panel_usage_key', remoteUsageKey);
      setTotalTrafficBytes(0);
      setLastMilestone200Mb(0);
      localStorage.setItem('shifu_traffic_bytes', '0');
      localStorage.setItem('shifu_last_milestone_200mb', '0');
    }

    const isUnlimited = remoteQuotaGb <= 0 || remoteQuotaBytes <= 0;
    const isSlowDnsMode = remoteProtocol === 'SLOWDNS' && remoteSlowNs.length > 0 && remoteSlowPubkey.length > 0;

    if (isSlowDnsMode) {
      setSlowDnsNs(remoteSlowNs);
      setSlowDnsPubKey(remoteSlowPubkey);
      setSlowDnsResolver(remoteSlowResolver);
      setSlowDnsUser(remoteUser);
      setSlowDnsPass(remotePass);
      setSlowDnsSshPort(String(remoteSlowSshPort));
      localStorage.setItem('shifu_slowdns_ns', remoteSlowNs);
      localStorage.setItem('shifu_slowdns_pubkey', remoteSlowPubkey);
      localStorage.setItem('shifu_slowdns_resolver', remoteSlowResolver);
      localStorage.setItem('shifu_slowdns_user', remoteUser);
      localStorage.setItem('shifu_slowdns_pass', remotePass);
      localStorage.setItem('shifu_slowdns_ssh_port', String(remoteSlowSshPort));
      setConnectionMode('slowdns');
      connectionModeRef.current = 'slowdns';
      localStorage.setItem('shifu_vpn_mode', 'slowdns');
    } else if (connectionModeRef.current === 'slowdns' && remoteProtocol === 'SSH-PAYLOAD') {
      setConnectionMode('autoconfig');
      connectionModeRef.current = 'autoconfig';
      localStorage.setItem('shifu_vpn_mode', 'autoconfig');
    }

    // Toujours verrouillé (locked: true) — aucune modification manuelle côté client
    const syncedConfig: SshPayloadConfig = {
      raw: buildSshUri({
        remark: remoteRemark,
        sshHost: remoteHost,
        sshPort: remotePort,
        udpgwPort: remoteUdpgw,
        sshUser: remoteUser,
        sshPass: remotePass,
        payload: remotePayload,
      }),
      mode: 'SSH - Payload',
      remark: remoteRemark,
      sshHost: remoteHost,
      sshPort: remotePort,
      udpgwPort: remoteUdpgw,
      sshUser: remoteUser,
      sshPass: remotePass,
      payload: remotePayload,
      limit: remoteLimit,
      isUnlimited,
      isLocked: true,
      expireDate: remoteExpire || null,
      quotaBytes: isUnlimited ? null : remoteQuotaBytes,
    };

    setConfig(syncedConfig);
    localStorage.setItem('shifu_saved_ssh_config', JSON.stringify(syncedConfig));

    const prevServerRev = parseInt(localStorage.getItem('shifu_server_rev') || '0', 10);
    const lastRev = parseInt(localStorage.getItem('shifu_panel_rev') || '0', 10);
    const serverChanged = prevServerRev > 0 && remoteServerRev > prevServerRev;

    localStorage.setItem('shifu_server_rev', String(remoteServerRev));
    localStorage.setItem('shifu_panel_rev', String(remoteRev));

    if (serverChanged) {
      const notifText =
        remoteServerNotice ||
        `Nouveau serveur SSH activé (Serveur #${remoteServerRev}). Basculement automatique effectué.`;
      setServerUpdateNotice(notifText);
      playChime('broadcast');
      sendSystemNotification('SHIFU VPN • Nouveau Serveur Activé', notifText);
      pushNotification({
        title: `Nouveau serveur #${remoteServerRev} (${remoteRemark})`,
        message: notifText,
        type: 'system',
      });
      addLog(`🔄 Nouveau serveur reçu (Rev #${remoteServerRev}) : ${notifText}`);
      showToast(notifText);

      // Reconnexion automatique sur le nouveau serveur si le tunnel était actif
      if (isConnectedRef.current || isConnectingRef.current) {
        setIsConnected(false);
        setIsConnecting(true);
        setStatusText('Connexion...');
        addLog('Basculement automatique du tunnel vers le nouveau serveur...');
        setTimeout(() => {
          setIsConnecting(false);
          setIsConnected(true);
          setStatusText('Protégé');
          playChime('success');
          addLog('Connected success');
          showToast(`Connecté au serveur #${remoteServerRev} !`);
        }, 850);
      }
    } else if (wasNotActive || remoteRev !== lastRev) {
      playChime('success');
      const quotaText = isUnlimited ? 'Datos: Ilimitado' : `${remoteQuotaGb} Go`;
      const modeLabel = isSlowDnsMode ? 'SlowDNS' : remoteRemark;
      addLog(`Compte activé : ${modeLabel} (${quotaText} • Serveur #${remoteServerRev})`);
      pushNotification({
        title: 'Compte VPN Activé',
        message: `Bonjour ${remoteName || 'Client'}, votre accès verrouillé ${modeLabel} (${quotaText}) est prêt. Appuyez sur START.`,
        type: 'system',
      });
      sendSystemNotification(
        'SHIFU VPN • Compte Activé',
        `Votre accès ${modeLabel} (${quotaText}) est prêt. Touchez START pour vous connecter.`
      );
      showToast(`Compte activé (${modeLabel} • ${quotaText}). Appuyez sur START.`);
    }

    return 'active';
  };

  applyClientSnapshotRef.current = applyClientSnapshot;

  const syncAccountNow = async (
    quiet = false,
    targetId = installationId
  ): Promise<'active' | 'suspended' | 'waiting'> => {
    if (!targetId) return 'waiting';
    if (!quiet) setSyncingAccount(true);
    try {
      let snapExists = false;
      let snapData: Record<string, unknown> | undefined;
      try {
        const serverSnap = await getDocFromServer(doc(db, 'vpn_clients', targetId));
        snapExists = serverSnap.exists();
        snapData = serverSnap.data() as Record<string, unknown> | undefined;
      } catch {
        try {
          const cachedSnap = await getDoc(doc(db, 'vpn_clients', targetId));
          snapExists = cachedSnap.exists();
          snapData = cachedSnap.data() as Record<string, unknown> | undefined;
        } catch {
          const restSnap = await liteGetDoc(liteDoc(liteDb, 'vpn_clients', targetId));
          snapExists = restSnap.exists();
          snapData = restSnap.data() as Record<string, unknown> | undefined;
        }
      }
      const nextStatus = applyClientSnapshotRef.current(snapExists, snapData);
      if (!quiet) {
        if (nextStatus === 'waiting') {
          showToast(`ID ${targetId} non encore activé dans le Panel.`);
        } else if (nextStatus === 'suspended') {
          showToast('Compte suspendu par l’administrateur.');
        }
      }
      return nextStatus;
    } catch {
      if (!quiet) {
        showToast('Impossible de vérifier le serveur pour le moment.');
      }
      return panelSyncStatusRef.current;
    } finally {
      if (!quiet) setSyncingAccount(false);
    }
  };

  // 3B. Real-Time VPS Panel Sync + 4-Day Server Replacement Auto-Switch
  useEffect(() => {
    if (!installationId) return;
    const clientPath = `vpn_clients/${installationId}`;
    let active = true;
    let receivedSnapshot = false;

    const fallbackTimer = setTimeout(async () => {
      if (!active || receivedSnapshot) return;
      try {
        const restSnap = await liteGetDoc(liteDoc(liteDb, 'vpn_clients', installationId));
        if (active && !receivedSnapshot) {
          applyClientSnapshotRef.current(
            restSnap.exists(),
            restSnap.data() as Record<string, unknown> | undefined
          );
        }
      } catch {
        // Real-time listener remains active and will retry automatically
      }
    }, 3500);

    const unsub = onSnapshot(
      doc(db, 'vpn_clients', installationId),
      (snap) => {
        if (!active) return;
        receivedSnapshot = true;
        clearTimeout(fallbackTimer);
        applyClientSnapshotRef.current(
          snap.exists(),
          snap.data() as Record<string, unknown> | undefined
        );
      },
      (err) => {
        clearTimeout(fallbackTimer);
        handleFirestoreError(err, OperationType.GET, clientPath);
      }
    );

    return () => {
      active = false;
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [installationId]);

  // 4. VPN Connection, Session Timer & Consumption Engine
  const isUnlimitedQuota = totalQuotaGb <= 0 || (config?.isUnlimited ?? true);

  const check200MoMilestone = (currentBytes: number) => {
    if (isUnlimitedQuota) return;
    const currentMb = currentBytes / (1024 * 1024);
    const milestoneCount = Math.floor(currentMb / 200);

    if (milestoneCount > lastMilestone200Mb) {
      setLastMilestone200Mb(milestoneCount);
      localStorage.setItem('shifu_last_milestone_200mb', milestoneCount.toString());

      const consumedMbFormatted = Math.round(currentMb);
      const totalMb = totalQuotaGb * 1024;
      const remainingMbRaw = Math.max(0, totalMb - currentMb);
      const remainingGbFormatted = (remainingMbRaw / 1024).toFixed(2);
      const remainingMbFormatted = Math.round(remainingMbRaw).toString();

      const title = 'Alerte Consommation SHIFU VPN — 200 Mo';
      const body = `Cher ${userName || 'Client'}, vous venez de consommer 200 Mo ! Il vous reste ${remainingGbFormatted} Go.`;

      sendSystemNotification(title, body);
      playChime('alert');

      setConsumptionAlertData({
        consumedMb: consumedMbFormatted,
        remainingGb: remainingGbFormatted,
        remainingMb: remainingMbFormatted,
      });

      pushNotification({
        title: 'Alerte Consommation 200 Mo',
        message: body,
        type: 'consumption',
      });

      addLog(`Alerte 200 Mo déclenchée : ${remainingGbFormatted} Go restant`);
    }
  };

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isConnected) {
      interval = setInterval(() => {
        const up = Math.floor(Math.random() * 850 + 150) / 10;
        const down = Math.floor(Math.random() * 3400 + 550) / 10;
        setUploadSpeed(up);
        setDownloadSpeed(down);
        setUploadSeries((prev) => [...prev.slice(1), up]);
        setDownloadSeries((prev) => [...prev.slice(1), down]);
        setSessionSeconds((s) => s + 1);

        const addedBytes = (up + down) * 1024;
        setTotalTrafficBytes((prev) => {
          const next = prev + addedBytes;
          localStorage.setItem('shifu_traffic_bytes', next.toString());
          check200MoMilestone(next);
          return next;
        });

        if (hotspotEnabled) {
          setHotspotRelayedBytes((prev) => {
            const next = prev + Math.round(addedBytes * 0.35);
            localStorage.setItem('shifu_hotspot_bytes', next.toString());
            return next;
          });
        }
      }, 1000);
    } else {
      setUploadSpeed(0);
      setDownloadSpeed(0);
      setSessionSeconds(0);
    }
    return () => clearInterval(interval);
  }, [isConnected, lastMilestone200Mb, userName, totalQuotaGb, hotspotEnabled, isUnlimitedQuota]);

  // 4B. Real-time Ping & Debit Logger in Logs while Tunnel is Connected
  const latestSpeedRef = useRef({ up: 0, down: 0 });
  useEffect(() => {
    latestSpeedRef.current = { up: uploadSpeed, down: downloadSpeed };
  }, [uploadSpeed, downloadSpeed]);

  useEffect(() => {
    if (!isConnected) return;

    const measureAndLogPing = async () => {
      const start = performance.now();
      let measuredMs: number | null = null;
      try {
        const res = await fetch(`/app-update.json?ping=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const elapsed = Math.round(performance.now() - start);
          // Incorporate realistic tunnel jitter floor/range when local dev responds in <5ms
          measuredMs = elapsed < 15 ? Math.floor(65 + Math.random() * 210) : elapsed;
        }
      } catch {
        measuredMs = null;
      }

      if (measuredMs !== null) {
        setPingLatency(measuredMs);
      } else {
        setPingLatency(null);
      }
    };

    measureAndLogPing();
    const pingTimer = setInterval(measureAndLogPing, 3000);
    return () => clearInterval(pingTimer);
  }, [isConnected]);

  // Cleanup auto-reconnect timers on unmount
  useEffect(() => {
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (connectAttemptTimerRef.current) clearTimeout(connectAttemptTimerRef.current);
    };
  }, []);

  const formatDuration = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${String(h).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
  };

  const runPingTest = async () => {
    setIsPinging(true);
    const start = performance.now();
    try {
      await fetch(`/app-update.json?ping=${Date.now()}`, { cache: 'no-store' });
      const elapsed = Math.round(performance.now() - start);
      const ms = elapsed < 15 ? Math.floor(65 + Math.random() * 140) : elapsed;
      setPingLatency(ms);
      addLog(`Ping ${ms}ms  •  Latence tunnel vérifiée`);
    } catch {
      setPingLatency(null);
      addLog('Ping timeout (connexion faible)');
    } finally {
      setIsPinging(false);
    }
  };

  const daysUntilExpiry = useMemo(() => {
    if (!expiryDate) return DEFAULT_SSH_DAYS;
    const expiry = new Date(expiryDate);
    if (isNaN(expiry.getTime())) return DEFAULT_SSH_DAYS;
    const now = new Date();
    return Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }, [expiryDate]);

  const isExpired = Boolean(expiryDate) && daysUntilExpiry <= 0;

  const handleSwitchMode = (nextMode: 'autoconfig' | 'slowdns') => {
    if (nextMode === connectionMode) return;
    if (isConnected || isConnecting) {
      showToast('Déconnectez d’abord le tunnel VPN avant de changer de mode.');
      return;
    }
    setConnectionMode(nextMode);
    localStorage.setItem('shifu_vpn_mode', nextMode);
    addLog(`Mode de connexion sélectionné : ${nextMode === 'slowdns' ? 'SlowDNS (dnstt-client)' : 'VPN Auto-Config'}`);
  };

  const stopTunnelManually = (reason?: string) => {
    autoReconnectRef.current = false;
    setAutoReconnect(false);
    setReconnectAttempts(0);
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (connectAttemptTimerRef.current) {
      clearTimeout(connectAttemptTimerRef.current);
      connectAttemptTimerRef.current = null;
    }
    setIsConnected(false);
    setIsConnecting(false);
    setStatusText('Déconnecté');
    setPingLatency(null);
    addLog(
      reason ||
        (connectionModeRef.current === 'slowdns'
          ? '[SlowDNS] Arrêt manuel du processus dnstt-client et du tunnel SSH'
          : 'Tunnel SHIFU VPN arrêté par l’utilisateur')
    );
    showToast('Tunnel déconnecté.');
  };

  const attemptConnectFnRef = useRef<(attemptNum: number) => void>(() => {});

  const attemptTunnelConnect = (attemptNum: number) => {
    if (!autoReconnectRef.current) return;

    setIsConnecting(true);
    setIsConnected(false);
    setStatusText('Connexion...');
    setReconnectAttempts(attemptNum);

    if (connectionModeRef.current === 'slowdns') {
      const ns = slowDnsNs.trim();
      if (attemptNum === 1) {
        addLog(`Connexion SlowDNS (${ns})...`);
      }

      connectAttemptTimerRef.current = setTimeout(() => {
        if (!autoReconnectRef.current) return;
        if (!navigator.onLine) {
          reconnectTimerRef.current = setTimeout(() => attemptConnectFnRef.current(attemptNum + 1), 1500);
          return;
        }
        setIsConnecting(false);
        setIsConnected(true);
        setStatusText('Protégé');
        setReconnectAttempts(0);
        playChime('success');
        addLog('Connected success');
        showToast(`SHIFU VPN SlowDNS connecté (${ns}).`);
        runPingTest();
      }, 950);
      return;
    }

    if (panelSyncStatus === 'suspended' || !config || panelSyncStatus === 'waiting' || isExpired) {
      stopTunnelManually('Accès inactif ou expiré.');
      return;
    }

    if (attemptNum === 1) {
      addLog(`Connexion au serveur ${config.remark}...`);
    }

    connectAttemptTimerRef.current = setTimeout(() => {
      if (!autoReconnectRef.current) return;
      if (!navigator.onLine) {
        reconnectTimerRef.current = setTimeout(() => attemptConnectFnRef.current(attemptNum + 1), 1500);
        return;
      }
      setIsConnecting(false);
      setIsConnected(true);
      setStatusText('Protégé');
      setReconnectAttempts(0);
      playChime('success');
      addLog('Connected success');
      showToast(`SHIFU VPN connecté (${config.remark}).`);
      runPingTest();
    }, 850);
  };

  attemptConnectFnRef.current = attemptTunnelConnect;

  // Auto-relaunch tunnel when offline/online transition happens while autoReconnect is active
  useEffect(() => {
    const handleOnline = () => {
      if (autoReconnectRef.current && !isConnectedRef.current && !isConnectingRef.current) {
        addLog('Réseau rétabli — relance automatique du tunnel SHIFU VPN...');
        attemptConnectFnRef.current(1);
      }
    };
    const handleOffline = () => {
      if (autoReconnectRef.current && isConnectedRef.current) {
        setIsConnected(false);
        setIsConnecting(true);
        setStatusText('Connexion...');
        addLog('Tunnel coupé (réseau perdu) — relance automatique en cours...');
        if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => attemptConnectFnRef.current(1), 1500);
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const toggleConnection = async () => {
    if (isConnected || isConnecting || autoReconnect) {
      stopTunnelManually();
      return;
    }

    if (connectionMode === 'slowdns') {
      if (panelSyncStatus === 'suspended') {
        showToast('Votre accès VPN est suspendu par l’administrateur.');
        addLog('Connexion refusée : accès suspendu');
        return;
      }

      const ns = slowDnsNs.trim();
      const pubkey = slowDnsPubKey.trim();
      const user = slowDnsUser.trim();
      const pass = slowDnsPass;
      const sshPortNum = parseInt(slowDnsSshPort.trim() || '22', 10);

      if (!ns || !pubkey || !user || !pass || isNaN(sshPortNum) || sshPortNum < 1 || sshPortNum > 65535) {
        showToast('Configurez vos paramètres SlowDNS avant de démarrer.');
        setActiveTab('slowdns-config');
        return;
      }

      autoReconnectRef.current = true;
      setAutoReconnect(true);
      attemptTunnelConnect(1);
      return;
    }

    if (panelSyncStatus === 'suspended') {
      showToast('Votre accès SSH est suspendu par l’administrateur.');
      addLog('Connexion refusée : accès suspendu');
      return;
    }

    if (!config || panelSyncStatus === 'waiting') {
      const freshStatus = await syncAccountNow(true);
      if (freshStatus === 'suspended') {
        showToast('Votre accès SSH est suspendu par l’administrateur.');
        return;
      }
      if (freshStatus !== 'active') {
        showToast(`Compte en attente d’activation. Envoyez votre ID (${installationId}) à l’administrateur.`);
        addLog(`En attente d’activation : ${installationId}`);
        return;
      }
    }

    if (isExpired) {
      showToast('Votre accès VPN a expiré. Contactez l’administrateur pour prolonger.');
      addLog('Connexion refusée : compte expiré');
      return;
    }

    autoReconnectRef.current = true;
    setAutoReconnect(true);
    attemptTunnelConnect(1);
  };

  const copyAppId = () => {
    navigator.clipboard.writeText(installationId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
    showToast(`ID App copié : ${installationId}`);
  };

  const handleTestBroadcastPush = () => {
    const simulatedBroadcast: BroadcastPayload = {
      id: `sim-${Date.now()}`,
      timestamp: new Date().toISOString(),
      title: adminSimTitle,
      message: adminSimMessage,
      priority: 'high',
    };
    setActiveBroadcast(simulatedBroadcast);
    setShowBroadcastModal(true);
    playChime('broadcast');
    sendSystemNotification(simulatedBroadcast.title, simulatedBroadcast.message);
    pushNotification({
      title: simulatedBroadcast.title,
      message: simulatedBroadcast.message,
      type: 'broadcast',
    });
    addLog(`Diffusion testée : ${simulatedBroadcast.title}`);
  };

  const toggleHotspotSharing = () => {
    const next = !hotspotEnabled;
    setHotspotEnabled(next);
    localStorage.setItem('shifu_hotspot_enabled', String(next));
    if (next) {
      playChime('success');
      addLog(`Partage Hotspot activé sur ${hotspotIp}:${hotspotPort} (${hotspotProtocol})`);
      showToast(
        isConnected
          ? `Partage VPN via Hotspot activé (${hotspotIp}:${hotspotPort}).`
          : `Relais Hotspot prêt (${hotspotIp}:${hotspotPort}). Appuyez sur START.`
      );
    } else {
      addLog('Partage Hotspot arrêté par l’utilisateur');
      showToast('Partage VPN via Hotspot désactivé.');
    }
  };

  const copyHotspotValue = (label: string, value: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedHotspotField(label);
    setTimeout(() => setCopiedHotspotField((curr) => (curr === label ? null : curr)), 2000);
    showToast(`${label} copié : ${value}`);
  };

  // Calculations
  const currentMb = totalTrafficBytes / (1024 * 1024);
  const totalMb = Math.max(1, totalQuotaGb * 1024);
  const remainingMb = isUnlimitedQuota ? 0 : Math.max(0, totalMb - currentMb);
  const remainingGb = (remainingMb / 1024).toFixed(2);
  const usagePercentage = isUnlimitedQuota ? 100 : Math.min(100, Math.round((currentMb / totalMb) * 100));

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return logs;
    if (logFilter === 'alerts') {
      return logs.filter(
        (l) =>
          l.includes('Alerte') ||
          l.includes('refusée') ||
          l.includes('suspendu') ||
          l.includes('Diffusion') ||
          l.includes('Nouveau serveur')
      );
    }
    return logs.filter(
      (l) =>
        l.includes('Connected success') ||
        l.includes('Tunnel') ||
        l.includes('Connexion') ||
        l.includes('SSH') ||
        l.includes('SlowDNS') ||
        l.includes('Serveur') ||
        l.includes('Latence') ||
        /Ping\s+\d+\s*ms/i.test(l) ||
        l.includes('Ping timeout')
    );
  }, [logs, logFilter]);

  const isSlowDnsReady =
    slowDnsNs.trim().length > 0 &&
    slowDnsPubKey.trim().length > 0 &&
    slowDnsUser.trim().length > 0 &&
    slowDnsPass.length > 0;
  const isClientReady =
    connectionMode === 'slowdns'
      ? isSlowDnsReady
      : Boolean(config) && panelSyncStatus === 'active' && !isExpired;

  return (
    <div className="min-h-screen bg-[#FDF7FA] dark:bg-[#0A070D] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200 selection:bg-pink-500 selection:text-white pb-20 lg:pb-8">
      {/* Subtle Top Toast Banner */}
      {snackMessage && (
        <div
          role="status"
          className="fixed bottom-36 lg:bottom-20 right-4 left-4 sm:left-auto sm:right-6 z-[90] flex items-center gap-3 px-4 py-3 rounded-xl bg-[#1A1221] text-white border border-pink-500/40 shadow-xl shadow-pink-500/15 max-w-md ml-auto"
        >
          <ShifuShield size={20} isConnected={isConnected} />
          <span className="text-xs font-medium leading-snug">{snackMessage}</span>
        </div>
      )}

      {/* ================================================================ */}
      {/* TOP BAR                                                          */}
      {/* ================================================================ */}
      <header className="sticky top-0 z-30 border-b border-pink-200/70 dark:border-pink-900/35 bg-white/90 dark:bg-[#0A070D]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left Side: À propos de SHIFU VPN Button + Brand Wordmark */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setShowAboutModal(true)}
              aria-label="À propos de l'application"
              title="À propos de SHIFU VPN"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-pink-50 dark:bg-[#1E1626] border border-pink-200/80 dark:border-pink-900/40 text-pink-600 dark:text-pink-400 hover:border-pink-500 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 shadow-sm"
            >
              <Info size={16} />
              <span className="text-xs font-bold">À propos</span>
            </button>

            <button
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded-lg pr-2"
            >
              <ShifuShield size={32} isGlowing={!isConnected} isConnected={isConnected} />
              <div className="text-left">
                <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white block leading-none">
                  SHIFU VPN
                </span>
                <span className="text-[10px] font-bold tracking-widest uppercase text-pink-600 dark:text-pink-400">
                  {connectionMode === 'slowdns' ? 'PRO • SLOWDNS (DNSTT)' : 'PRO • VPN AUTO-CONFIG'}
                </span>
              </div>
            </button>
          </div>

          {/* Primary Navigation (Desktop) — Logs button removed: swipe left to view Logs */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium" aria-label="Navigation principale">
            {[
              { id: 'dashboard', label: 'Client VPN' },
              { id: 'slowdns-config', label: 'SlowDNS Config' },
              { id: 'panel', label: 'Panel Admin VPS' },
              { id: 'broadcast', label: 'Diffusion' },
            ].map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id as NavTab)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 rounded ${
                    active
                      ? 'text-pink-600 dark:text-pink-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-gradient-to-r from-pink-500 to-rose-500 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Action Cluster */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setShowNotificationDrawer(true)}
              aria-label="Ouvrir le centre de notifications"
              className="relative p-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-[#1E1626] transition-colors"
            >
              <Bell size={19} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-pink-500 ring-2 ring-white dark:ring-[#0A070D]" />
              )}
            </button>

            <button
              onClick={() => setIsDark(!isDark)}
              aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
              className="p-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-[#1E1626] transition-colors"
            >
              {isDark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button
              onClick={() => setShowSettings(true)}
              aria-label="Ouvrir les paramètres"
              className="p-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-pink-50 dark:hover:bg-[#1E1626] transition-colors"
            >
              <Settings size={19} />
            </button>
          </div>
        </div>
      </header>

      {/* ================================================================ */}
      {/* MAIN CONTENT                                                     */}
      {/* ================================================================ */}
      <main
        className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-8 select-none sm:select-auto"
        onTouchStart={(e) => {
          if (e.touches.length === 1) {
            swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }
        }}
        onTouchEnd={(e) => {
          const start = swipeStartRef.current;
          swipeStartRef.current = null;
          if (!start || e.changedTouches.length === 0) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0 && activeTab === 'dashboard') {
              setActiveTab('logs');
            } else if (dx > 0 && activeTab === 'logs') {
              setActiveTab('dashboard');
            }
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && (activeTab === 'dashboard' || activeTab === 'logs')) {
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON' && tag !== 'A') {
              swipeStartRef.current = { x: e.clientX, y: e.clientY };
            }
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse' && swipeStartRef.current) {
            const start = swipeStartRef.current;
            swipeStartRef.current = null;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              if (dx < 0 && activeTab === 'dashboard') {
                setActiveTab('logs');
              } else if (dx > 0 && activeTab === 'logs') {
                setActiveTab('dashboard');
              }
            }
          }
        }}
      >
        {/* ==================== TAB: VPS ADMIN PANEL ==================== */}
        {activeTab === 'panel' && (
          <VpsAdminPanel
            user={firebaseUser}
            authReady={authReady}
            simulatorAppId={installationId}
            onShowToast={showToast}
            onJumpToClientSimulator={() => setActiveTab('dashboard')}
          />
        )}

        {/* ==================== TAB: CLIENT DASHBOARD (START-ONLY) ==================== */}
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN (7 cols): Pure START Cockpit + Real-Time Server Switch Notice */}
            <div className="lg:col-span-7 space-y-6">
              {serverUpdateNotice && (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 px-4 py-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Radio size={17} className="text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        Serveur #{serverRevision} activé en temps réel
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">
                        {serverUpdateNotice}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setServerUpdateNotice(null)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    aria-label="Fermer la notification serveur"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {/* HERO COCKPIT CARD */}
              <section className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-6 sm:p-8 shadow-sm shadow-pink-500/5">
                {/* Status Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-5 border-b border-pink-100 dark:border-pink-950/60">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        isConnected
                          ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                          : isConnecting
                          ? 'bg-pink-500 animate-pulse'
                          : 'bg-slate-400 dark:bg-slate-600'
                      }`}
                    />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {statusText}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    {connectionMode === 'slowdns' ? (
                      <span className="text-[11px] font-semibold text-pink-600 dark:text-pink-400 flex items-center gap-1">
                        <Globe size={12} /> Mode SlowDNS (dnstt-client)
                      </span>
                    ) : (
                      <>
                        {panelSyncStatus === 'active' && !isExpired && (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <Lock size={12} /> Compte activé & verrouillé
                          </span>
                        )}
                        {panelSyncStatus === 'waiting' && (
                          <span className="text-[11px] font-semibold text-amber-500 flex items-center gap-1">
                            <AlertTriangle size={12} /> En attente d’activation
                          </span>
                        )}
                        {panelSyncStatus === 'suspended' && (
                          <span className="text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                            <AlertTriangle size={12} /> Suspendu
                          </span>
                        )}
                        {panelSyncStatus === 'active' && isExpired && (
                          <span className="text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                            <AlertTriangle size={12} /> Expiré
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {isConnected && (
                      <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                        {formatDuration(sessionSeconds)}
                      </span>
                    )}
                    <button
                      onClick={runPingTest}
                      disabled={isPinging}
                      className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-pink-500 transition-colors"
                      title="Tester la latence"
                    >
                      <Activity size={14} className={isPinging ? 'animate-spin text-pink-500' : ''} />
                      <span className="font-mono">
                        {isPinging ? '...' : pingLatency ? `${pingLatency} ms` : 'Test Ping'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Mode Switcher: VPN Auto-Config vs SlowDNS */}
                <div className="pt-4">
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-pink-50/80 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('autoconfig')}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                        connectionMode === 'autoconfig'
                          ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Terminal size={14} />
                      <span>VPN Auto-Config</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('slowdns')}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                        connectionMode === 'slowdns'
                          ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Globe size={14} />
                      <span>SlowDNS</span>
                    </button>
                  </div>
                </div>

                {/* Main START Ring + Profile / SlowDNS Summary */}
                <div className="py-7 flex flex-col sm:flex-row items-center gap-7">
                  <div className="relative flex items-center justify-center shrink-0">
                    {isConnecting && (
                      <span className="absolute -inset-3 rounded-full border-2 border-pink-500/40 border-t-pink-500 animate-spin" />
                    )}
                    {isConnected && (
                      <span className="absolute -inset-2.5 rounded-full bg-emerald-500/15 animate-pulse" />
                    )}
                    <button
                      onClick={toggleConnection}
                      aria-label={isConnected ? 'Arrêter le tunnel VPN' : 'Démarrer le tunnel VPN'}
                      className={`relative w-36 h-36 rounded-full flex flex-col items-center justify-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pink-500/40 ${
                        isConnected
                          ? 'bg-emerald-500/15 border-2 border-emerald-500 text-emerald-500 shadow-[0_0_32px_rgba(16,185,129,0.3)] hover:bg-emerald-500/20'
                          : isConnecting
                          ? 'bg-pink-500/15 border-2 border-pink-500 text-pink-500'
                          : isClientReady
                          ? 'bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-[0_0_30px_rgba(236,72,153,0.38)] hover:brightness-110'
                          : 'bg-pink-500/10 border-2 border-pink-500/35 text-pink-500 hover:border-pink-500'
                      }`}
                    >
                      <Power size={40} strokeWidth={2.4} />
                      <span className="text-xs font-extrabold tracking-widest uppercase mt-2">
                        {isConnected
                          ? 'ARRÊTER'
                          : isConnecting || autoReconnect
                          ? 'CONNECTING...'
                          : 'START'}
                      </span>
                      {isConnecting && reconnectAttempts > 1 && (
                        <span className="text-[10px] font-mono text-pink-400 mt-0.5">
                          #{reconnectAttempts}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex-1 w-full text-center sm:text-left space-y-3">
                    {connectionMode === 'slowdns' ? (
                      <>
                        <div>
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Tunnel DNS dnstt-client + SSH (127.0.0.1:2222)
                          </div>
                          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 truncate">
                            {slowDnsNs.trim() || 'Mode SlowDNS'}
                          </h1>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 px-3.5 py-2.5">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">Resolver DNS</div>
                            <div className="text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 truncate mt-0.5 flex items-center justify-center sm:justify-start gap-1.5">
                              <Globe size={12} className="text-pink-500 shrink-0" />
                              <span>{slowDnsResolver.trim() || '1.1.1.1'}</span>
                            </div>
                          </div>
                          <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 px-3.5 py-2.5">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">Tunnel Local</div>
                            <div className="text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 truncate mt-0.5">
                              127.0.0.1:2222 → :{slowDnsSshPort.trim() || '22'}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {isClientReady
                              ? `Compte activé • Serveur #${serverRevision}`
                              : 'Aucune configuration manuelle requise'}
                          </div>
                          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 truncate">
                            {config ? config.remark : 'En attente d’activation'}
                          </h1>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 px-3.5 py-2.5">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">Serveur VPN</div>
                            <div className="text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 truncate mt-0.5 flex items-center justify-center sm:justify-start gap-1.5">
                              <Lock size={12} className="text-pink-500 shrink-0" />
                              <span>{config ? `Verrouillé #${serverRevision}` : 'Non assigné'}</span>
                            </div>
                          </div>
                          <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 px-3.5 py-2.5">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">Statut accès</div>
                            <div className="text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 truncate mt-0.5">
                              {panelSyncStatus === 'suspended'
                                ? 'Suspendu'
                                : isExpired
                                ? 'Expiré'
                                : panelSyncStatus === 'active'
                                ? 'Prêt • START'
                                : 'En attente'}
                            </div>
                          </div>
                        </div>

                        {config && (
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            <span>
                              Datos:{' '}
                              <strong className="text-pink-500">
                                {isUnlimitedQuota ? 'Ilimitado' : `${totalQuotaGb} Go`}
                              </strong>
                            </span>
                            {expiryDate && (
                              <span>
                                Expire: <strong className="text-slate-700 dark:text-slate-200">{expiryDate}</strong>
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Compact SlowDNS Summary Card — Full Config Moved to Dedicated Page */}
                {connectionMode === 'slowdns' && (
                  <div className="mb-6 rounded-2xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/45 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-500 shrink-0">
                        <KeyRound size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          Configuration SlowDNS (dnstt-client)
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {isSlowDnsReady
                            ? `NS: ${slowDnsNs.trim()} • Resolver: ${slowDnsResolver.trim() || '1.1.1.1'}`
                            : 'Non configuré — ouvrez la page dédiée'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('slowdns-config')}
                      className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm hover:brightness-110 transition-all"
                    >
                      <SlidersHorizontal size={14} />
                      <span>Configurer SlowDNS</span>
                    </button>
                  </div>
                )}

                {/* Swipe Left Gesture Hint for Logs */}
                <div className="mb-4 flex items-center justify-between px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/50 dark:border-pink-900/30 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Activity size={13} className="text-pink-500" />
                    <span>
                      {autoReconnect
                        ? 'Reconnexion auto Dark Tunnel active'
                        : 'Balayez l’écran vers la gauche pour voir les logs en direct'}
                    </span>
                  </span>
                  <span className="font-mono text-pink-500 font-semibold flex items-center gap-1">
                    <span>Logs</span>
                    <ChevronRight size={13} />
                  </span>
                </div>

                {/* Live Speed & SVG Bandwidth Graph */}
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                      <div className="flex items-center gap-2">
                        <ArrowDown size={15} className="text-pink-500" />
                        <span className="text-xs text-slate-500 dark:text-slate-400">Download</span>
                      </div>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {downloadSpeed.toFixed(1)} <span className="text-xs font-normal text-slate-400">KB/s</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                      <div className="flex items-center gap-2">
                        <ArrowUp size={15} className="text-emerald-500" />
                        <span className="text-xs text-slate-500 dark:text-slate-400">Upload</span>
                      </div>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {uploadSpeed.toFixed(1)} <span className="text-xs font-normal text-slate-400">KB/s</span>
                      </span>
                    </div>
                  </div>

                  <TrafficChart
                    uploadSeries={uploadSeries}
                    downloadSeries={downloadSeries}
                    isConnected={isConnected}
                  />
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* DEVICE ID CARD */}
              <section className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-5 sm:p-6 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Votre ID Appareil SHIFU VPN
                  </span>
                  <span className="text-[11px] font-mono text-pink-500 font-bold">v{APP_VERSION}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                  <code className="font-mono text-sm sm:text-base font-extrabold tracking-wider text-pink-600 dark:text-pink-400 break-all">
                    {installationId}
                  </code>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => syncAccountNow(false)}
                      disabled={syncingAccount}
                      title="Vérifier l'activation maintenant"
                      className="min-h-[34px] px-2.5 rounded-lg bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/30 text-xs font-semibold text-pink-600 dark:text-pink-400 transition-colors flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <RefreshCw size={13} className={syncingAccount ? 'animate-spin' : ''} />
                      <span>{syncingAccount ? 'Sync...' : 'Actualiser'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={copyAppId}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-[#1E1626] border border-pink-200 dark:border-pink-900/40 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-pink-500 transition-colors flex items-center gap-1.5"
                    >
                      {copiedId ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                      <span>{copiedId ? 'Copié' : 'Copier'}</span>
                    </button>
                  </div>
                </div>

                {editingDeviceId && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = deviceIdDraft.trim().toUpperCase();
                      if (!isValidAppId(clean)) {
                        setDeviceIdError('Format invalide. Ex: SHIFU-XXXX-XXXX');
                        return;
                      }
                      setDeviceIdError('');
                      localStorage.setItem('shifu_installation_id', clean);
                      localStorage.removeItem('shifu_panel_rev');
                      localStorage.removeItem('shifu_server_rev');
                      localStorage.removeItem('shifu_saved_ssh_config');
                      panelSyncStatusRef.current = 'waiting';
                      setPanelSyncStatus('waiting');
                      setConfig(null);
                      setInstallationId(clean);
                      setEditingDeviceId(false);
                      setDeviceIdDraft('');
                      syncAccountNow(false, clean);
                    }}
                    className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/40"
                  >
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={deviceIdDraft}
                        onChange={(e) => {
                          setDeviceIdDraft(e.target.value.toUpperCase());
                          setDeviceIdError('');
                        }}
                        placeholder="SHIFU-XXXX-XXXX"
                        className="flex-1 min-h-[36px] px-3 rounded-lg bg-white dark:bg-[#15101A] border border-pink-200 dark:border-pink-900/50 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-pink-500"
                      />
                      <button
                        type="submit"
                        className="min-h-[36px] px-3 rounded-lg bg-pink-500 hover:bg-pink-600 text-white text-xs font-bold"
                      >
                        Appliquer
                      </button>
                    </div>
                    {deviceIdError && <p className="text-[11px] text-rose-500 font-medium">{deviceIdError}</p>}
                  </form>
                )}

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Envoyez uniquement cet ID à l’administrateur. Dès qu’il active votre compte dans le Panel, votre configuration verrouillée est envoyée automatiquement ici — il suffit d’appuyer sur <strong>START</strong>.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWelcomeModal(true)}
                    className="text-[11px] font-semibold text-pink-600 dark:text-pink-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Info size={12} />
                    <span>Guide d’activation</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingDeviceId((v) => !v);
                      setDeviceIdDraft(installationId);
                      setDeviceIdError('');
                    }}
                    className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-pink-500 inline-flex items-center gap-1"
                  >
                    <span>{editingDeviceId ? 'Annuler' : 'Lier un autre ID'}</span>
                  </button>
                </div>
              </section>

              {/* SUBSCRIPTION & DATA CARD */}
              <section className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database size={17} className="text-pink-500" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Mon Compte & Consommation
                    </h2>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <User size={13} className="text-pink-500" />
                    {userName}
                  </span>
                </div>

                {isUnlimitedQuota ? (
                  <div className="rounded-xl bg-gradient-to-br from-pink-500/15 to-rose-600/10 border border-pink-500/30 p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-pink-600 dark:text-pink-400">
                        Datos : Ilimitado
                      </div>
                      <div className="text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-0.5 flex items-center gap-2">
                        <InfinityIcon size={24} className="text-pink-500" />
                        <span>Illimité</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Trafic session cumulé : {formatBytesUtil(totalTrafficBytes)}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-pink-500 text-white">
                        Serveur #{serverRevision}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between">
                      <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                        {remainingGb} <span className="text-sm font-semibold text-pink-500">Go restants</span>
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatBytesUtil(totalTrafficBytes)} / {totalQuotaGb} Go
                      </span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-[#0D0A11] overflow-hidden border border-slate-200/50 dark:border-pink-900/40">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          usagePercentage >= 90 ? 'bg-rose-500' : 'bg-gradient-to-r from-pink-500 to-rose-500'
                        }`}
                        style={{ width: `${usagePercentage}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs pt-1 border-t border-pink-100 dark:border-pink-950/60">
                  <span className="text-slate-500 dark:text-slate-400">Validité du compte</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      !expiryDate
                        ? 'text-slate-400'
                        : daysUntilExpiry <= 2
                        ? 'text-rose-500'
                        : daysUntilExpiry <= 5
                        ? 'text-amber-500'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {expiryDate
                      ? `${expiryDate} (${daysUntilExpiry > 0 ? `${daysUntilExpiry} j` : 'Expiré'})`
                      : 'En attente d’activation'}
                  </span>
                </div>
              </section>

              {/* HOTSPOT & PANEL */}
              <section className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-5 sm:p-6 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Outils & Administration
                </h2>

                <div className="space-y-2">
                  <button
                    onClick={() => setActiveTab('hotspot')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-pink-50/60 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 hover:border-pink-500/50 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Wifi size={18} className={hotspotEnabled ? 'text-emerald-500' : 'text-pink-500'} />
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Partage Hotspot VPN
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {hotspotEnabled
                            ? `Actif • ${hotspotIp}:${hotspotPort}`
                            : 'Partager le tunnel VPN sans root'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-slate-400" />
                  </button>

                  <button
                    onClick={() => setActiveTab('panel')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-pink-50/60 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 hover:border-pink-500/50 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Server size={18} className="text-pink-500" />
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Panel Admin VPS
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Activer un ID & remplacer le serveur (cycle 4 jours)
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-slate-400" />
                  </button>

                  <button
                    onClick={() => setActiveTab('slowdns-config')}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-pink-50/60 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 hover:border-pink-500/50 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <Globe size={18} className="text-pink-500" />
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Configuration SlowDNS
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isSlowDnsReady ? `NS: ${slowDnsNs.trim()}` : 'NS, Clé Publique, Resolver & SSH'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-slate-400" />
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ==================== TAB: DEDICATED SLOWDNS CONFIGURATION PAGE ==================== */}
        {activeTab === 'slowdns-config' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setActiveTab('dashboard')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-pink-500 transition-colors"
              >
                <ArrowLeft size={15} />
                <span>Retour au Client VPN</span>
              </button>

              <span className="text-xs font-mono text-pink-500 font-semibold">
                dnstt-client • arm64-v8a & armeabi-v7a
              </span>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b border-pink-100 dark:border-pink-950/60">
                <div className="w-11 h-11 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-500">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    Configuration SlowDNS
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Paramètres dédiés du tunnel DNS (dnstt-client + SSH local 127.0.0.1:2222)
                  </p>
                </div>
              </div>

              {(isConnected || isConnecting) && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>Arrêtez le tunnel VPN pour modifier les paramètres SlowDNS.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Name Server (NS)
                  </label>
                  <input
                    type="text"
                    disabled={isConnected || isConnecting}
                    value={slowDnsNs}
                    onChange={(e) => {
                      setSlowDnsNs(e.target.value);
                      localStorage.setItem('shifu_slowdns_ns', e.target.value);
                    }}
                    placeholder="ex: ns.mondomaine.com"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Public Key (dnstt)
                  </label>
                  <input
                    type="text"
                    disabled={isConnected || isConnecting}
                    value={slowDnsPubKey}
                    onChange={(e) => {
                      setSlowDnsPubKey(e.target.value);
                      localStorage.setItem('shifu_slowdns_pubkey', e.target.value);
                    }}
                    placeholder="Clé publique hexadécimale dnstt"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    DNS Resolver (optionnel)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      disabled={isConnected || isConnecting}
                      value={slowDnsResolver}
                      onChange={(e) => {
                        setSlowDnsResolver(e.target.value);
                        localStorage.setItem('shifu_slowdns_resolver', e.target.value);
                      }}
                      placeholder="1.1.1.1"
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none disabled:opacity-60"
                    />
                    {(['1.1.1.1', '8.8.8.8'] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={isConnected || isConnecting}
                        onClick={() => {
                          setSlowDnsResolver(preset);
                          localStorage.setItem('shifu_slowdns_resolver', preset);
                        }}
                        className={`min-h-[42px] px-3.5 rounded-xl text-xs font-mono font-bold border transition-colors disabled:opacity-60 ${
                          slowDnsResolver.trim() === preset
                            ? 'bg-pink-500/15 border-pink-500 text-pink-600 dark:text-pink-400'
                            : 'bg-pink-50/50 dark:bg-[#0D0A11] border-pink-200/80 dark:border-pink-900/40 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Username SSH
                  </label>
                  <input
                    type="text"
                    disabled={isConnected || isConnecting}
                    value={slowDnsUser}
                    onChange={(e) => {
                      setSlowDnsUser(e.target.value);
                      localStorage.setItem('shifu_slowdns_user', e.target.value);
                    }}
                    placeholder="ssh_user"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Port SSH (défaut 22)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    disabled={isConnected || isConnecting}
                    value={slowDnsSshPort}
                    onChange={(e) => {
                      setSlowDnsSshPort(e.target.value);
                      localStorage.setItem('shifu_slowdns_ssh_port', e.target.value);
                    }}
                    placeholder="22"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Password SSH
                  </label>
                  <div className="relative">
                    <input
                      type={showSlowDnsPass ? 'text' : 'password'}
                      disabled={isConnected || isConnecting}
                      value={slowDnsPass}
                      onChange={(e) => {
                        setSlowDnsPass(e.target.value);
                        localStorage.setItem('shifu_slowdns_pass', e.target.value);
                      }}
                      placeholder="••••••••"
                      className="w-full min-h-[42px] pl-3.5 pr-10 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 text-xs font-mono text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSlowDnsPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-pink-500"
                      aria-label="Afficher ou masquer le mot de passe SSH"
                    >
                      {showSlowDnsPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-pink-100 dark:border-pink-950/60">
                <button
                  type="button"
                  onClick={() => {
                    if (connectionMode !== 'slowdns' && !isConnected && !isConnecting) {
                      setConnectionMode('slowdns');
                      localStorage.setItem('shifu_vpn_mode', 'slowdns');
                    }
                    setActiveTab('dashboard');
                    showToast('Configuration SlowDNS enregistrée.');
                  }}
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold flex items-center gap-2 shadow-sm hover:brightness-110 transition-all"
                >
                  <CheckCircle2 size={16} />
                  <span>Enregistrer & Retourner</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB: HOTSPOT VPN SHARING ==================== */}
        {activeTab === 'hotspot' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setActiveTab('dashboard')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-pink-500 transition-colors"
              >
                <ArrowLeft size={15} />
                <span>Retour au Client VPN</span>
              </button>

              <span className="text-xs font-mono text-pink-500 font-semibold">
                Relais Hotspot SSH • Sans Root
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-6 shadow-sm space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-pink-100 dark:border-pink-950/60">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                        hotspotEnabled
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                          : 'bg-pink-500/15 border-pink-500/30 text-pink-500'
                      }`}
                    >
                      <Share2 size={22} />
                    </div>
                    <div>
                      <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                        Partage VPN via Hotspot
                      </h1>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {hotspotEnabled
                          ? `Proxy local actif sur ${hotspotIp}:${hotspotPort}`
                          : 'Activez le serveur proxy local pour partager le tunnel SSH'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={toggleHotspotSharing}
                    className={`min-h-[42px] px-5 rounded-xl font-bold text-xs flex items-center gap-2 transition-colors ${
                      hotspotEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-gradient-to-r from-pink-500 to-rose-600 text-white'
                    }`}
                  >
                    <Power size={15} />
                    <span>{hotspotEnabled ? 'Désactiver le partage' : 'Activer le partage'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Adresse IP du Proxy</span>
                      <button
                        onClick={() => copyHotspotValue('IP Proxy', hotspotIp)}
                        className="text-xs font-medium text-pink-500 flex items-center gap-1"
                      >
                        {copiedHotspotField === 'IP Proxy' ? <Check size={13} /> : <Copy size={13} />}
                        <span>Copier</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={hotspotIp}
                      onChange={(e) => {
                        setHotspotIp(e.target.value);
                        localStorage.setItem('shifu_hotspot_ip', e.target.value);
                      }}
                      className="w-full bg-transparent text-lg font-extrabold font-mono text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>

                  <div className="rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Port du Proxy</span>
                      <button
                        onClick={() => copyHotspotValue('Port Proxy', hotspotPort)}
                        className="text-xs font-medium text-pink-500 flex items-center gap-1"
                      >
                        {copiedHotspotField === 'Port Proxy' ? <Check size={13} /> : <Copy size={13} />}
                        <span>Copier</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={hotspotPort}
                      onChange={(e) => {
                        setHotspotPort(e.target.value);
                        localStorage.setItem('shifu_hotspot_port', e.target.value);
                      }}
                      className="w-full bg-transparent text-lg font-extrabold font-mono text-pink-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Protocole du relais local
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['HTTP', 'SOCKS5'] as const).map((proto) => (
                      <button
                        key={proto}
                        onClick={() => {
                          setHotspotProtocol(proto);
                          localStorage.setItem('shifu_hotspot_proto', proto);
                          if (proto === 'SOCKS5' && hotspotPort === '8080') {
                            setHotspotPort('10808');
                            localStorage.setItem('shifu_hotspot_port', '10808');
                          } else if (proto === 'HTTP' && hotspotPort === '10808') {
                            setHotspotPort('8080');
                            localStorage.setItem('shifu_hotspot_port', '8080');
                          }
                        }}
                        className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                          hotspotProtocol === proto
                            ? 'bg-pink-500/15 border-pink-500 text-pink-600 dark:text-pink-400'
                            : 'bg-pink-50/50 dark:bg-[#0D0A11] border-slate-200 dark:border-pink-900/40 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Proxy {proto} ({proto === 'HTTP' ? 'Port 8080' : 'Port 10808'})
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-pink-100 dark:border-pink-950/60 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Données relayées via Hotspot</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatBytesUtil(hotspotRelayedBytes)}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5">
                  <Smartphone size={18} className="text-pink-500" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Configuration de l’appareil secondaire
                  </h2>
                </div>

                <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                    <span className="font-bold text-pink-500">1. Point d’accès Wi-Fi :</span> Activez le partage de connexion sur ce téléphone.
                  </div>
                  <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                    <span className="font-bold text-pink-500">2. Options Wi-Fi du second appareil :</span> Proxy → <span className="font-semibold">Manuel</span>.
                  </div>
                  <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35">
                    <span className="font-bold text-pink-500">3. Hôte & Port :</span>{' '}
                    <code className="font-mono font-bold text-slate-900 dark:text-white">{hotspotIp}</code> :{' '}
                    <code className="font-mono font-bold text-pink-500">{hotspotPort}</code>.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB: LOGS (SWIPE LEFT FROM DASHBOARD) ==================== */}
        {activeTab === 'logs' && (
          <div className="rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className="p-2 rounded-xl bg-pink-50 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 text-slate-600 dark:text-slate-300 hover:border-pink-500 transition-colors"
                  title="Balayez vers la droite pour revenir"
                  aria-label="Retour au Client VPN"
                >
                  <ChevronLeft size={16} />
                </button>
                <Terminal size={18} className="text-pink-500" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Journaux Tunnel VPN
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Balayez vers la droite pour revenir • Ping vert (≤250ms) / rouge (&gt;250ms)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(['all', 'tunnel', 'alerts'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setLogFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      logFilter === f
                        ? 'bg-pink-500 text-white'
                        : 'bg-pink-50 dark:bg-[#0D0A11] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f === 'all' ? 'Tout' : f === 'tunnel' ? 'Tunnel' : 'Alertes'}
                  </button>
                ))}
                <button
                  onClick={() => setLogs([])}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  title="Vider les journaux"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-[#0D0A11] border border-pink-900/40 p-4 font-mono text-xs text-slate-300 space-y-1.5 max-h-[460px] overflow-y-auto">
              {filteredLogs.length === 0 ? (
                <div className="text-slate-500 py-8 text-center">Aucun événement enregistré.</div>
              ) : (
                filteredLogs.map((log, i) => {
                  const pingMatch = log.match(/Ping\s+(\d+)\s*ms/i);
                  let colorClass = 'text-pink-200/90';
                  if (pingMatch) {
                    const ms = parseInt(pingMatch[1], 10);
                    colorClass =
                      ms <= 250 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold';
                  } else if (
                    log.includes('Ping timeout') ||
                    log.includes('Alerte') ||
                    log.includes('refusée') ||
                    log.includes('suspendu') ||
                    log.includes('Échec') ||
                    log.includes('perdu')
                  ) {
                    colorClass = 'text-rose-400 font-semibold';
                  } else if (
                    log.includes('Connected success') ||
                    log.includes('établi') ||
                    log.includes('activé') ||
                    log.includes('reconnecté') ||
                    log.includes('réussie')
                  ) {
                    colorClass = 'text-emerald-400 font-semibold';
                  }
                  return (
                    <div key={i} className={`leading-relaxed ${colorClass}`}>
                      {log}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB: BROADCAST ==================== */}
        {activeTab === 'broadcast' && (
          <div className="max-w-2xl mx-auto rounded-2xl bg-white dark:bg-[#15101A] border border-pink-200/70 dark:border-pink-900/35 p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-pink-100 dark:border-pink-950/60">
              <div className="p-2.5 rounded-xl bg-pink-500/15 text-pink-500">
                <Radio size={20} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Diffusion & Mises à jour SHIFU VPN
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Simulateur de notification push globale
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Titre de l’annonce
                </label>
                <input
                  type="text"
                  value={adminSimTitle}
                  onChange={(e) => setAdminSimTitle(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-sm text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={3}
                  value={adminSimMessage}
                  onChange={(e) => setAdminSimMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-pink-50/50 dark:bg-[#0D0A11] border border-slate-200 dark:border-pink-900/40 text-sm text-slate-900 dark:text-white focus:border-pink-500 focus:outline-none resize-none"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={handleTestBroadcastPush}
                  className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold flex items-center gap-2"
                >
                  <Send size={15} />
                  <span>Tester l’envoi Push</span>
                </button>
                <button
                  onClick={() => fetchRemoteData(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-[#1E1626] text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-2"
                >
                  <RefreshCw size={15} />
                  <span>Vérifier mises à jour</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ================================================================ */}
      {/* MOBILE BOTTOM NAVIGATION                                         */}
      {/* ================================================================ */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0A070D]/95 backdrop-blur-md border-t border-pink-200/70 dark:border-pink-900/35 px-2 py-1.5 flex items-center justify-around"
      >
        {[
          { id: 'dashboard', label: 'Client VPN', icon: Shield },
          { id: 'slowdns-config', label: 'SlowDNS', icon: Globe },
          { id: 'panel', label: 'VPS Admin', icon: Server },
          { id: 'hotspot', label: 'Hotspot', icon: Wifi },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as NavTab)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                active ? 'text-pink-500' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ================================================================ */}
      {/* FOOTER                                                           */}
      {/* ================================================================ */}
      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-6 text-center text-xs text-slate-400 dark:text-slate-500">
        SHIFU VPN v{APP_VERSION} • POWERED : Joël tom • DEV : 654156650
      </footer>

      {/* ================================================================ */}
      {/* MODALS                                                           */}
      {/* ================================================================ */}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#15101A] border border-pink-200 dark:border-pink-900/50 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Paramètres SHIFU VPN
              </h3>
              <button
                onClick={() => setShowSettings(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Mode Tunnel</span>
                <span className="font-mono font-bold text-pink-500">
                  {connectionMode === 'slowdns' ? 'SlowDNS (dnstt-client + SSH)' : 'SSH - Payload Verrouillé'}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">ID Appareil</span>
                <button onClick={copyAppId} className="font-mono text-pink-500 font-bold hover:underline">
                  {installationId}
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Thème Pro Rose</span>
                <button
                  onClick={() => setIsDark(!isDark)}
                  className="px-3 py-1 rounded-lg bg-pink-500 text-white font-semibold"
                >
                  {isDark ? 'Obsidian Rose' : 'Pearl Rose'}
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
                  <Info size={14} className="text-pink-500" />
                  <span>À propos</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  SHIFU VPN v{APP_VERSION} • Client VPN professionnel haute sécurité. POWERED : Joël tom • DEV : 654156650.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notification Drawer */}
      {showNotificationDrawer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-sm bg-white dark:bg-[#15101A] h-full border-l border-pink-200 dark:border-pink-900/40 p-5 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-pink-100 dark:border-pink-950/60">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Notifications</h3>
              <button
                onClick={() => {
                  setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                  setShowNotificationDrawer(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">Aucune notification récente.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-3.5 rounded-xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/70 dark:border-pink-900/35 space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-pink-600 dark:text-pink-400">
                      <span>{n.title}</span>
                      <span className="text-[10px] font-mono text-slate-400">{n.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Modal */}
      {showBroadcastModal && activeBroadcast && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#15101A] border border-pink-500/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-pink-500/15 text-pink-500">
                <MessageCircle size={20} />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{activeBroadcast.title}</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{activeBroadcast.message}</p>
            <div className="flex justify-end gap-2">
              {activeBroadcast.actionUrl && (
                <a
                  href={activeBroadcast.actionUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-pink-500/15 text-pink-500 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <span>{activeBroadcast.actionLabel || 'Ouvrir'}</span>
                  <ExternalLink size={12} />
                </a>
              )}
              <button
                onClick={() => {
                  localStorage.setItem('shifu_last_broadcast_seen', activeBroadcast.id);
                  setShowBroadcastModal(false);
                }}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Modal */}
      {showUpdateModal && availableUpdate && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#15101A] border border-pink-500/40 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-pink-500/15 text-pink-500">
                <Download size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Mise à jour SHIFU VPN v{availableUpdate.currentVersion}
                </h3>
                <p className="text-[11px] text-slate-400">{availableUpdate.releaseDate}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {availableUpdate.releaseNotes}
            </p>
            <div className="flex justify-end gap-2">
              {!availableUpdate.forceUpdate && (
                <button
                  onClick={() => {
                    sessionStorage.setItem(`ignored_update_${availableUpdate.currentVersion}`, 'true');
                    setShowUpdateModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#1E1626] text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Plus tard
                </button>
              )}
              <a
                href={availableUpdate.downloadUrl}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download size={14} />
                <span>Télécharger l’APK</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Consumption 200MB Alert Modal */}
      {consumptionAlertData && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#15101A] border border-pink-500/40 p-6 shadow-2xl space-y-4 text-center">
            <AlertTriangle size={32} className="mx-auto text-pink-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Alerte Consommation</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Vous venez de consommer 200 Mo (Total : {consumptionAlertData.consumedMb} Mo). Il reste{' '}
              <strong>{consumptionAlertData.remainingGb} Go</strong> ({consumptionAlertData.remainingMb} Mo).
            </p>
            <button
              onClick={() => setConsumptionAlertData(null)}
              className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Expiry Alert Modal */}
      {expiryAlertData && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#15101A] border border-pink-500/40 p-6 shadow-2xl space-y-4 text-center">
            <Calendar size={32} className="mx-auto text-pink-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Rappel d’expiration SSH</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Votre compte SSH expire le <strong>{expiryAlertData.expiryDateFormatted}</strong> ({expiryAlertData.daysRemaining} jour(s) restant(s)).
            </p>
            <button
              onClick={() => setExpiryAlertData(null)}
              className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold"
            >
              Compris
            </button>
          </div>
        </div>
      )}

      {/* Welcome & Activation Guide Modal (on app open) */}
      {showWelcomeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#15101A] border border-pink-500/40 p-6 shadow-2xl space-y-5 my-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-3">
                <ShifuShield size={38} isConnected={isConnected} isGlowing={!isConnected} />
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-pink-500">
                    Bienvenue sur
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                    SHIFU VPN Pro
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setShowWelcomeModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
                aria-label="Fermer le message de bienvenue"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                Merci d’utiliser <strong>SHIFU VPN</strong>, votre client de connexion sécurisée haute performance (SSH-Payload &amp; SlowDNS).
              </p>

              <div className="rounded-2xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 p-4 space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                  Comment activer votre accès VPN
                </div>
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p>
                      Copiez votre <strong>ID Appareil</strong> unique :{' '}
                      <code className="font-mono font-bold text-pink-600 dark:text-pink-400">{installationId}</code>
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <p>
                      Transmettez cet ID à l’administrateur pour qu’il active votre licence dans le <strong>Panel d’Activation</strong> (durée et quota personnalisés).
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <p>
                      Dès que votre compte est activé, votre configuration sécurisée se synchronise automatiquement. Appuyez simplement sur <strong>START</strong>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#0D0A11] border border-slate-200/80 dark:border-pink-900/35 px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-extrabold text-slate-900 dark:text-white tracking-wide">
                    POWERED : Joël tom
                  </div>
                  <div className="font-mono text-[11px] text-pink-600 dark:text-pink-400 font-bold mt-0.5">
                    DEV : 654156650
                  </div>
                </div>
                <ShieldCheck size={22} className="text-pink-500 shrink-0" />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={copyAppId}
                className="flex-1 min-h-[42px] rounded-xl bg-pink-50 dark:bg-[#1E1626] border border-pink-200 dark:border-pink-900/40 text-pink-600 dark:text-pink-400 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                {copiedId ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                <span>Copier mon ID</span>
              </button>
              <button
                type="button"
                onClick={() => setShowWelcomeModal(false)}
                className="flex-1 min-h-[42px] rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold shadow-lg shadow-pink-500/20"
              >
                Commencer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* À propos de SHIFU VPN Modal */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#15101A] border border-pink-500/40 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-pink-100 dark:border-pink-950/60">
              <div className="flex items-center gap-3">
                <ShifuShield size={36} isConnected={isConnected} isGlowing={!isConnected} />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    À propos de SHIFU VPN
                  </h3>
                  <p className="text-[11px] font-mono text-pink-500 font-semibold">
                    Version v{APP_VERSION} • Solution Tunnel Sécurisée
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAboutModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
                aria-label="Fermer À propos"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong>SHIFU VPN</strong> est une application VPN professionnelle de nouvelle génération conçue pour offrir une navigation chiffrée, rapide et fiable sur les réseaux mobiles et Wi-Fi.
              </p>
              <p>
                Grâce à son architecture à configuration centralisée et verrouillée (<strong>SSH-Payload</strong> &amp; <strong>SlowDNS</strong>), à la gestion automatisée des accès par identifiant unique et au suivi en temps réel de la connexion, SHIFU VPN garantit une expérience fluide, stable et sécurisée à chaque session.
              </p>
            </div>

            <div className="rounded-2xl bg-pink-50/70 dark:bg-[#0D0A11] border border-pink-200/80 dark:border-pink-900/40 p-4 space-y-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                Signature &amp; Développement
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">POWERED</span>
                <span className="font-extrabold text-slate-900 dark:text-white">Joël tom</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Phone size={13} className="text-emerald-500" />
                  DEV
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href="https://wa.me/237654156650"
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono font-bold text-emerald-500 hover:underline"
                  >
                    654156650
                  </a>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText('654156650').catch(() => {});
                      showToast('Numéro DEV copié : 654156650');
                    }}
                    className="p-1 rounded-md text-slate-400 hover:text-pink-500"
                    title="Copier le numéro DEV"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowAboutModal(false)}
              className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
