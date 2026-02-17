import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import './App.css';
import Sidebar from './components/layout/Sidebar';
import Topbar from './components/layout/Topbar';
import ParticleGrid from './components/ParticleGrid';
import Dashboard from './pages/Dashboard';
import LeadDetail from './pages/LeadDetail';
import Contacts from './pages/Contacts';
import ContactDetail from './pages/ContactDetail';
import Campaigns from './pages/Campaigns';
import Brands from './pages/Brands';
import Templates from './pages/Templates';
import Sequences from './pages/Sequences';
import Reports from './pages/Reports';
import Admin from './pages/Admin';
import Settings from './pages/Settings';
import LoginPage from './pages/LoginPage';
import { Toaster } from './components/ui/sonner';
import { Zap } from 'lucide-react';

const API = process.env.REACT_APP_BACKEND_URL;

export const AppContext = createContext();

export function useApp() {
  return useContext(AppContext);
}

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 }
};
const pageTransition = { duration: 0.25, ease: [0.16, 1, 0.3, 1] };

function AnimatedPage({ children }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
      className="h-full"
    >
      {children}
    </motion.div>
  );
}

function AppLayout() {
  const { user, brands, activeBrand, setActiveBrand, notifications, sidebarCollapsed, setSidebarCollapsed } = useApp();
  const location = useLocation();

  return (
    <div className="app-bg flex min-h-screen" data-testid="app-layout">
      <ParticleGrid />
      <div className="bg-noise" />
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <div className={`flex-1 flex flex-col transition-[margin] duration-300 relative z-10 ${sidebarCollapsed ? 'ml-[72px]' : 'ml-[260px]'}`}>
        <Topbar />
        <main className="flex-1 p-6 overflow-auto">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<AnimatedPage><Dashboard /></AnimatedPage>} />
              <Route path="/leads/:leadId" element={<AnimatedPage><LeadDetail /></AnimatedPage>} />
              <Route path="/contacts" element={<AnimatedPage><Contacts /></AnimatedPage>} />
              <Route path="/contacts/:contactId" element={<AnimatedPage><ContactDetail /></AnimatedPage>} />
              <Route path="/campaigns" element={<AnimatedPage><Campaigns /></AnimatedPage>} />
              <Route path="/brands" element={<AnimatedPage><Brands /></AnimatedPage>} />
              <Route path="/templates" element={<AnimatedPage><Templates /></AnimatedPage>} />
              <Route path="/sequences" element={<AnimatedPage><Sequences /></AnimatedPage>} />
              <Route path="/reports" element={<AnimatedPage><Reports /></AnimatedPage>} />
              <Route path="/admin" element={<AnimatedPage><Admin /></AnimatedPage>} />
              <Route path="/settings" element={<AnimatedPage><Settings /></AnimatedPage>} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
      <Toaster position="bottom-right" theme="dark" richColors />
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('crm_token'));
  const [brands, setBrands] = useState([]);
  const [activeBrand, setActiveBrand] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);

  const fetchBrands = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/brands`);
      const data = await res.json();
      setBrands(data.brands || []);
      if (data.brands?.length > 0 && !activeBrand) {
        setActiveBrand(data.brands[0]);
      }
    } catch (e) { console.error('Failed to fetch brands:', e); }
  }, [activeBrand]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/notifications?limit=20`);
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch (e) { console.error('Failed to fetch notifications:', e); }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/dashboard/stats`);
      const data = await res.json();
      setStats(data.stats);
    } catch (e) { console.error('Failed to fetch stats:', e); }
  }, []);

  const login = async (email, password) => {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) throw new Error('Login failed');
    const data = await res.json();
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('crm_token', data.token);
    return data;
  };

  const register = async (email, password, name) => {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name })
    });
    if (!res.ok) throw new Error('Registration failed');
    const data = await res.json();
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('crm_token', data.token);
    return data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('crm_token');
  };

  // Auth headers helper for Bearer token
  const getAuthHeaders = useCallback(() => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }, [token]);

  useEffect(() => {
    const init = async () => {
      if (token) {
        try {
          const res = await fetch(`${API}/api/auth/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
          } else {
            localStorage.removeItem('crm_token');
            setToken(null);
          }
        } catch (e) {
          console.error('Auth check failed:', e);
        }
      }
      setLoading(false);
    };
    init();
  }, [token]);

  useEffect(() => {
    if (user) {
      fetchBrands();
      fetchNotifications();
      fetchStats();
      const interval = setInterval(() => {
        fetchNotifications();
        fetchStats();
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [user, fetchBrands, fetchNotifications, fetchStats]);

  if (loading) {
    return (
      <div className="app-bg flex items-center justify-center min-h-screen">
        <ParticleGrid />
        <div className="bg-noise" />
        <div className="text-center relative z-10">
          <div className="flex items-center justify-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-400 to-pink-500 flex items-center justify-center shadow-[0_0_25px_rgba(0,240,255,0.3)]">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <span className="text-4xl font-bold neon-text" style={{ fontFamily: 'Space Grotesk' }}>HyperLead</span>
          </div>
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-pink-500 rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  const contextValue = {
    API,
    user, setUser,
    token, setToken,
    brands, setBrands, fetchBrands,
    activeBrand, setActiveBrand,
    notifications, setNotifications, fetchNotifications, unreadCount,
    sidebarCollapsed, setSidebarCollapsed,
    stats, fetchStats,
    login, register, logout,
    getAuthHeaders
  };

  return (
    <AppContext.Provider value={contextValue}>
      <Router>
        {!user ? (
          <Routes>
            <Route path="*" element={<LoginPage />} />
          </Routes>
        ) : (
          <AppLayout />
        )}
      </Router>
    </AppContext.Provider>
  );
}

export default App;
