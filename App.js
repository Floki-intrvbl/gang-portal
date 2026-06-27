import React, { useState, useRef, useEffect } from 'react';
import { LogOut, Upload, User, Shield, Users, FileText, CheckCircle, XCircle, Megaphone, ScrollText, Trash2, ChevronRight, Bell, ArrowDownCircle, Plus, Minus, Settings } from 'lucide-react';
import { saveData, loadData } from './firebase';

// ============================================
// TYPES & CONFIGURATION
// ============================================

type Grade = { name: string; color: string; level: number; icon: string };
type Member = {
  id: number; discordUsername: string; firstName: string; lastName: string;
  grade: string; joinDate: string; photo: string | null; idPhoto: string | null;
  status: 'active' | 'kicked'; password: string;
};
type PromotionRequest = {
  id: number; memberId: number; memberName: string; currentGrade: string;
  targetGrade: string; date: string; status: 'pending' | 'approved' | 'rejected';
};
type LogEntry = {
  id: number; action: string; by: string; target: string; date: string;
  type: 'kick' | 'approve' | 'reject' | 'register' | 'demote' | 'add_member';
};
type Announcement = {
  id: number; title: string; content: string; author: string; authorGrade: string; date: string;
};
type BrasDroitPermissions = {
  memberId: number;
  canKick: boolean;
  canPromote: boolean;
  canDemote: boolean;
  canAddMember: boolean;
};

// Les grades du gang
const grades: Grade[] = [
  { name: 'Patron',     color: '#FF3333', level: 7, icon: '👑' },
  { name: 'Co-patron',  color: '#FF5555', level: 6, icon: '⭐' },
  { name: 'Bras-droit', color: '#FF7777', level: 5, icon: '💪' },
  { name: 'Lieutenant', color: '#FF9999', level: 4, icon: '🎖️' },
  { name: 'Élite',      color: '#FFB3B3', level: 3, icon: '⚡' },
  { name: 'Soldat',     color: '#FFCCCC', level: 2, icon: '🔫' },
  { name: 'Associé',    color: '#FFE0E0', level: 1, icon: '🤝' },
];

// Fonctions utiles
const gradeLevel = (name: string) => grades.find(g => g.name === name)?.level ?? 0;
const isPrincipal = (u: Member | null) => u ? gradeLevel(u.grade) >= 6 : false; // Patron + Co-patron
const isBrasDroit = (u: Member | null) => u ? u.grade === 'Bras-droit' : false;
const today = () => new Date().toLocaleDateString('fr-FR');

// Données de départ
const initialMembers: Member[] = [
  { id: 1, discordUsername: 'Boss#1', firstName: 'Floki', lastName: '', grade: 'Patron', joinDate: '2023-01-15', photo: null, idPhoto: null, status: 'active', password: 'Dorineval.a30' },
  { id: 2, discordUsername: 'BrasDroit#1', firstName: 'John', lastName: '', grade: 'Bras-droit', joinDate: '2023-02-20', photo: null, idPhoto: null, status: 'active', password: 'brasdroit123' },
];

// Styles réutilisables
const css = {
  input: {
    width: '100%', padding: '12px 14px', background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,60,60,0.3)', borderRadius: '8px', color: '#fff',
    fontSize: '14px', boxSizing: 'border-box' as const, marginBottom: '12px', outline: 'none',
  } as React.CSSProperties,
  btnPrimary: {
    width: '100%', padding: '13px', background: 'linear-gradient(135deg,#FF2222,#CC0000)',
    color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer',
    fontWeight: '700', fontSize: '14px',
  } as React.CSSProperties,
  card: {
    background: 'linear-gradient(145deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))',
    border: '1px solid rgba(255,60,60,0.2)', borderRadius: '12px', backdropFilter: 'blur(10px)',
  } as React.CSSProperties,
};

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<Member | null>(null);
  const [loginForm, setLoginForm] = useState({ discordUsername: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [promotionRequests, setPromotionRequests] = useState<PromotionRequest[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([
    { id: 1, action: 'Portail créé', by: 'Floki', target: 'Système initialisé', date: today(), type: 'register' },
  ]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([
    { id: 1, title: 'Bienvenue', content: "Le système de gestion de l'organisation est maintenant en ligne.", author: 'Floki', authorGrade: 'Patron', date: today() },
  ]);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });
  const [newMemberForm, setNewMemberForm] = useState({ discordUsername: '', firstName: '', lastName: '', grade: 'Associé', password: '' });
  const [showAddMember, setShowAddMember] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [kickConfirm, setKickConfirm] = useState<Member | null>(null);
  const [demoteConfirm, setDemoteConfirm] = useState<Member | null>(null);
  const [brasDroitPermissions, setBrasDroitPermissions] = useState<BrasDroitPermissions[]>([
    { memberId: 2, canKick: false, canPromote: false, canDemote: true, canAddMember: true }
  ]);
  const [currentTab, setCurrentTab] = useState('dashboard');
  const mPhotoRef = useRef<HTMLInputElement>(null);
  const mIdRef = useRef<HTMLInputElement>(null);

  // 🔥 Charger les données
  useEffect(() => {
    const loadAllData = async () => {
      try {
        const membersData = await loadData('members');
        const logsData = await loadData('logs');
        const promotionsData = await loadData('promotions');
        const announcementsData = await loadData('announcements');
        const permissionsData = await loadData('permissions');
        
        if (membersData && Array.isArray(membersData)) setMembers(membersData);
        if (logsData && Array.isArray(logsData)) setLogs(logsData);
        if (promotionsData && Array.isArray(promotionsData)) setPromotionRequests(promotionsData);
        if (announcementsData && Array.isArray(announcementsData)) setAnnouncements(announcementsData);
        if (permissionsData && Array.isArray(permissionsData)) setBrasDroitPermissions(permissionsData);
      } catch (error) {
        console.log('⚠️ Firebase non configuré');
      } finally {
        setIsLoading(false);
      }
    };
    loadAllData();
  }, []);

  // 🔥 Sauvegarder automatiquement
  useEffect(() => {
    if (!isLoading) {
      saveData('members', members);
      saveData('logs', logs);
      saveData('promotions', promotionRequests);
      saveData('announcements', announcements);
      saveData('permissions', brasDroitPermissions);
    }
  }, [members, logs, promotionRequests, announcements, brasDroitPermissions, isLoading]);

  // ============================================
  // FONCTIONS
  // ============================================

  const addLog = (e: Omit<LogEntry, 'id'>) => {
    const newLog = { ...e, id: Math.max(...logs.map(l => l.id), 0) + 1 };
    setLogs(p => [newLog, ...p]);
  };

  // Connexion (SEULEMENT Patron, Co-patron, Bras-droit)
  const handleLogin = () => {
    const m = members.find(m => 
      m.discordUsername.toLowerCase() === loginForm.discordUsername.toLowerCase() && 
      m.password === loginForm.password && 
      m.status === 'active' &&
      (m.grade === 'Patron' || m.grade === 'Co-patron' || m.grade === 'Bras-droit')
    );
    
    if (m) { 
      setCurrentUser(m); 
      setLoginError(''); 
      setCurrentTab('dashboard');
      addLog({ action: 'Connexion', by: m.firstName, target: m.discordUsername, date: today(), type: 'register' });
    }
    else setLoginError('❌ Accès refusé. Seul Patron/Co-patron/Bras-droit peuvent se connecter.');
  };

  // Vérifier les permissions du Bras-droit
  const getBrasDroitPermission = (memberId: number, permission: keyof BrasDroitPermissions) => {
    if (!currentUser || !isBrasDroit(currentUser)) return false;
    const perm = brasDroitPermissions.find(p => p.memberId === currentUser.id);
    return perm ? perm[permission] : false;
  };

  // Ajouter un membre
  const handleAddMember = () => {
    if (!currentUser) return;
    const canAdd = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canAddMember'));
    if (!canAdd) return;
    
    if (!newMemberForm.discordUsername || !newMemberForm.firstName) { setLoginError('Complète Discord et Prénom'); return; }
    if (members.some(m => m.discordUsername.toLowerCase() === newMemberForm.discordUsername.toLowerCase())) { setLoginError('Discord existe déjà'); return; }
    
    const nm: Member = { 
      id: Math.max(...members.map(m => m.id), 0) + 1, 
      discordUsername: newMemberForm.discordUsername, 
      firstName: newMemberForm.firstName, 
      lastName: newMemberForm.lastName, 
      grade: newMemberForm.grade,
      joinDate: new Date().toISOString().split('T')[0], 
      photo: null, 
      idPhoto: null, 
      status: 'active', 
      password: newMemberForm.password || 'default123'
    };
    
    setMembers(p => [...p, nm]);
    addLog({ action: 'Membre ajouté', by: currentUser.firstName, target: `${newMemberForm.firstName} (${newMemberForm.grade})`, date: today(), type: 'add_member' });
    setNewMemberForm({ discordUsername: '', firstName: '', lastName: '', grade: 'Associé', password: '' });
    setShowAddMember(false);
  };

  // Upload photo
  const uploadPhoto = (memberId: number, field: 'photo' | 'idPhoto', file?: File | null) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = e => {
      const url = e.target?.result as string;
      setMembers(p => p.map(m => m.id === memberId ? { ...m, [field]: url } : m));
      if (currentUser?.id === memberId) setCurrentUser(p => p ? { ...p, [field]: url } : p);
      if (selectedMember?.id === memberId) setSelectedMember(p => p ? { ...p, [field]: url } : p);
    };
    r.readAsDataURL(file);
  };

  // Demander promotion
  const requestPromotion = (targetGrade: string) => {
    if (!currentUser || promotionRequests.find(r => r.memberId === currentUser.id && r.status === 'pending')) return;
    const newReq = { 
      id: Math.max(...promotionRequests.map(r => r.id), 0) + 1, 
      memberId: currentUser.id, 
      memberName: `${currentUser.firstName} ${currentUser.lastName}`.trim(), 
      currentGrade: currentUser.grade, 
      targetGrade, 
      date: today(), 
      status: 'pending' as const 
    };
    setPromotionRequests(p => [...p, newReq]);
    addLog({ action: 'Demande de promotion', by: currentUser.firstName, target: `${currentUser.firstName} → ${targetGrade}`, date: today(), type: 'register' });
  };

  // Approuver promotion
  const approvePromotion = (id: number) => {
    const req = promotionRequests.find(r => r.id === id);
    if (!req || !currentUser) return;
    const canApprove = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canPromote'));
    if (!canApprove) return;
    
    setPromotionRequests(p => p.map(r => r.id === id ? { ...r, status: 'approved' } : r));
    setMembers(p => p.map(m => m.id === req.memberId ? { ...m, grade: req.targetGrade } : m));
    if (currentUser.id === req.memberId) setCurrentUser(p => p ? { ...p, grade: req.targetGrade } : p);
    addLog({ action: 'Promotion approuvée', by: currentUser.firstName, target: `${req.memberName} → ${req.targetGrade}`, date: today(), type: 'approve' });
  };

  // Refuser promotion
  const rejectPromotion = (id: number) => {
    const req = promotionRequests.find(r => r.id === id);
    if (!req || !currentUser) return;
    setPromotionRequests(p => p.map(r => r.id === id ? { ...r, status: 'rejected' } : r));
    addLog({ action: 'Promotion refusée', by: currentUser.firstName, target: `${req.memberName} → ${req.targetGrade}`, date: today(), type: 'reject' });
  };

  // Expulser membre
  const kickMember = (memberId: number) => {
    const target = members.find(m => m.id === memberId);
    if (!target || !currentUser) return;
    const canKick = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canKick'));
    if (!canKick || gradeLevel(target.grade) >= gradeLevel(currentUser.grade)) return;
    
    setMembers(p => p.map(m => m.id === memberId ? { ...m, status: 'kicked' } : m));
    setSelectedMember(null);
    addLog({ action: 'Membre viré', by: currentUser.firstName, target: `${target.firstName} ${target.lastName}`.trim(), date: today(), type: 'kick' });
  };

  // Rétrograder
  const demoteMember = (memberId: number) => {
    const target = members.find(m => m.id === memberId);
    if (!target || !currentUser) return;
    const canDemote = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canDemote'));
    if (!canDemote || gradeLevel(target.grade) >= gradeLevel(currentUser.grade)) return;
    
    const cur = grades.find(g => g.name === target.grade);
    const lower = cur ? grades.find(g => g.level === cur.level - 1) : null;
    if (!lower) return;
    
    setMembers(p => p.map(m => m.id === memberId ? { ...m, grade: lower.name } : m));
    setSelectedMember(null);
    addLog({ action: 'Membre rétrogradé', by: currentUser.firstName, target: `${target.firstName} → ${lower.name}`, date: today(), type: 'demote' });
  };

  const logColors: Record<LogEntry['type'], string> = { kick: '#FF4444', approve: '#00CC66', reject: '#FF8800', register: '#4488FF', demote: '#FF8800', add_member: '#00CCFF' };
  const logIcons:  Record<LogEntry['type'], string> = { kick: '🔴', approve: '✅', reject: '❌', register: '🆕', demote: '⬇️', add_member: '➕' };

  // ============================================
  // ÉCRAN DE CHARGEMENT
  // ============================================

  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', background: 'radial-gradient(ellipse at top,#1a0000 0%,#0a0a0a 60%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Segoe UI',Arial,sans-serif", color: '#fff' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '20px', animation: 'pulse 2s infinite' }}>🔴</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '10px' }}>GANG PORTAL</div>
          <div style={{ color: 'rgba(255,255,255,0.5)' }}>Chargement...</div>
        </div>
        <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }`}</style>
      </div>
    );
  }

  // ============================================
  // ÉCRAN DE LOGIN
  // ============================================

  if (!currentUser) {
    return (
      <div style={{ minHeight: '100vh', background: 'radial-gradient(ellipse at top,#1a0000 0%,#0a0a0a 60%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Segoe UI',Arial,sans-serif", padding: '20px' }}>
        <div style={{ position: 'fixed', top: '-200px', left: '50%', transform: 'translateX(-50%)', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle,rgba(180,0,0,0.15),transparent 70%)', pointerEvents: 'none' }} />
        <div style={{ width: '420px', maxWidth: '100%', position: 'relative' }}>
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div style={{ width: '72px', height: '72px', borderRadius: '20px', background: 'linear-gradient(135deg,#FF2222,#880000)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: '32px' }}>🔴</div>
            <h1 style={{ color: '#fff', margin: 0, fontSize: '26px', fontWeight: '800' }}>GANG PORTAL</h1>
          </div>
          <div style={{ ...css.card, padding: '32px' }}>
            <div style={{ marginBottom: '20px', padding: '12px', background: 'rgba(200,160,0,0.15)', border: '1px solid rgba(200,160,0,0.3)', borderRadius: '8px', color: '#FFCC44', fontSize: '12px' }}>
              ⚠️ Seul Patron/Co-patron/Bras-droit peuvent se connecter
            </div>
            <input type="text" placeholder="Discord (ex: Boss#1)" value={loginForm.discordUsername} onChange={e => setLoginForm({ ...loginForm, discordUsername: e.target.value })} style={css.input} />
            <input type="password" placeholder="Mot de passe" value={loginForm.password} onChange={e => setLoginForm({ ...loginForm, password: e.target.value })} onKeyDown={e => e.key === 'Enter' && handleLogin()} style={css.input} />
            {loginError && <div style={{ background: 'rgba(255,50,50,0.12)', border: '1px solid rgba(255,50,50,0.3)', borderRadius: '8px', padding: '10px', color: '#FF6666', fontSize: '13px', marginBottom: '12px' }}>❌ {loginError}</div>}
            <button onClick={handleLogin} style={css.btnPrimary}>Se connecter</button>
            <div style={{ textAlign: 'center', marginTop: '16px', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '11px' }}>
              <code style={{ color: 'rgba(255,255,255,0.45)' }}>Boss#1 / Dorineval.a30</code><br />
              <code style={{ color: 'rgba(255,255,255,0.45)' }}>BrasDroit#1 / brasdroit123</code>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // ÉCRAN PRINCIPAL
  // ============================================

  const pendingCount = promotionRequests.filter(r => r.status === 'pending').length;
  const currentLevel = gradeLevel(currentUser.grade);
  const activeMembers = members.filter(m => m.status === 'active');
  const currentGradeObj = grades.find(g => g.name === currentUser.grade);
  const canAddMember = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canAddMember'));

  const tabs = [
    { id: 'dashboard',     label: 'Tableau de bord', icon: <Shield size={15} /> },
    { id: 'announcements', label: 'Annonces',         icon: <Megaphone size={15} /> },
    { id: 'members',       label: 'Membres',          icon: <Users size={15} /> },
    ...(isPrincipal(currentUser) ? [{ id: 'approvals', label: `Approbations${pendingCount > 0 ? ` (${pendingCount})` : ''}`, icon: <CheckCircle size={15} /> }] : []),
    ...(isPrincipal(currentUser) ? [{ id: 'permissions', label: 'Permissions', icon: <Settings size={15} /> }] : []),
    ...(isPrincipal(currentUser) ? [{ id: 'logs', label: 'Logs', icon: <ScrollText size={15} /> }] : []),
    { id: 'profile', label: 'Mon profil', icon: <User size={15} /> },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#080808', fontFamily: "'Segoe UI',Arial,sans-serif", color: '#fff' }}>
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg,transparent,#FF0000,#FF4444,#FF0000,transparent)', zIndex: 100 }} />

      {/* HEADER */}
      <header style={{ background: 'rgba(15,5,5,0.95)', borderBottom: '1px solid rgba(255,50,50,0.15)', padding: '0 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '64px', position: 'sticky', top: '3px', zIndex: 50 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg,#FF2222,#880000)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>🔴</div>
          <div>
            <div style={{ fontWeight: '800', fontSize: '15px', color: '#fff' }}>GANG PORTAL</div>
            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)' }}>✅ Firebase</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '13px', fontWeight: '600', color: '#fff' }}>{currentUser.firstName}</div>
            <div style={{ fontSize: '11px', color: currentGradeObj?.color ?? '#FF9999', fontWeight: '600' }}>{currentGradeObj?.icon} {currentUser.grade}</div>
          </div>
          <button onClick={() => { setCurrentUser(null); setCurrentTab('dashboard'); }} style={{ background: 'rgba(255,30,30,0.1)', border: '1px solid rgba(255,30,30,0.25)', color: '#FF6666', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '600' }}>
            <LogOut size={13} /> Déconnexion
          </button>
        </div>
      </header>

      {/* NAVIGATION */}
      <nav style={{ background: 'rgba(12,4,4,0.9)', borderBottom: '1px solid rgba(255,50,50,0.1)', padding: '0 20px', display: 'flex', overflowX: 'auto', gap: '4px' }}>
        {tabs.map(tab => {
          const active = currentTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setCurrentTab(tab.id)} style={{ padding: '14px 18px', background: active ? 'rgba(255,30,30,0.12)' : 'transparent', color: active ? '#FF4444' : 'rgba(255,255,255,0.45)', border: 'none', borderBottom: active ? '2px solid #FF3333' : '2px solid transparent', cursor: 'pointer', fontWeight: active ? '700' : '500', display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13px', whiteSpace: 'nowrap' }}>
              {tab.icon} {tab.label}
              {tab.id === 'approvals' && pendingCount > 0 && <span style={{ background: '#FF2222', color: '#fff', borderRadius: '10px', padding: '1px 7px', fontSize: '11px', fontWeight: '700' }}>{pendingCount}</span>}
            </button>
          );
        })}
      </nav>

      {/* CONTENU */}
      <main style={{ padding: '28px', maxWidth: '1200px', margin: '0 auto' }}>

        {/* TABLEAU DE BORD */}
        {currentTab === 'dashboard' && (
          <div>
            <div style={{ marginBottom: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '800' }}>Bienvenue, <span style={{ color: '#FF4444' }}>{currentUser.firstName}</span> {currentGradeObj?.icon}</h2>
                <p style={{ color: 'rgba(255,255,255,0.35)', margin: '4px 0 0', fontSize: '13px' }}>{today()}</p>
              </div>
              {canAddMember && (
                <button onClick={() => setShowAddMember(!showAddMember)} style={{ padding: '10px 20px', background: 'linear-gradient(135deg,#00CC66,#00AA00)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: '700' }}>
                  <Plus size={16} /> Ajouter membre
                </button>
              )}
            </div>

            {showAddMember && canAddMember && (
              <div style={{ ...css.card, padding: '22px', marginBottom: '28px', borderLeft: '3px solid #00CC66' }}>
                <h3 style={{ margin: '0 0 16px', fontSize: '14px', fontWeight: '700', color: '#00CC66', textTransform: 'uppercase' }}>➕ Ajouter un nouveau membre</h3>
                <input type="text" placeholder="Discord (ex: Pseudo#1234)" value={newMemberForm.discordUsername} onChange={e => setNewMemberForm({ ...newMemberForm, discordUsername: e.target.value })} style={css.input} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <input type="text" placeholder="Prénom" value={newMemberForm.firstName} onChange={e => setNewMemberForm({ ...newMemberForm, firstName: e.target.value })} style={{ ...css.input, marginBottom: 0 }} />
                  <input type="text" placeholder="Nom" value={newMemberForm.lastName} onChange={e => setNewMemberForm({ ...newMemberForm, lastName: e.target.value })} style={{ ...css.input, marginBottom: 0 }} />
                </div>
                <div style={{ height: '12px' }} />
                <select value={newMemberForm.grade} onChange={e => setNewMemberForm({ ...newMemberForm, grade: e.target.value })} style={css.input}>
                  {grades.map(g => (<option key={g.name} value={g.name}>{g.icon} {g.name}</option>))}
                </select>
                <input type="password" placeholder="Mot de passe" value={newMemberForm.password} onChange={e => setNewMemberForm({ ...newMemberForm, password: e.target.value })} style={css.input} />
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button onClick={handleAddMember} style={{ ...css.btnPrimary, background: 'linear-gradient(135deg,#00CC66,#00AA00)' }}>✓ Ajouter</button>
                  <button onClick={() => setShowAddMember(false)} style={{ ...css.btnPrimary, background: 'rgba(255,100,100,0.2)' }}>✕ Annuler</button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: '16px', marginBottom: '28px' }}>
              {[
                { label: 'Membres', value: activeMembers.length, icon: '👥', color: '#4488FF' },
                { label: 'Demandes', value: pendingCount, icon: '⏳', color: '#FF8800' },
                { label: 'Annonces', value: announcements.length, icon: '📢', color: '#AA44FF' },
              ].map(s => (
                <div key={s.label} style={{ ...css.card, padding: '20px', position: 'relative' }}>
                  <div style={{ fontSize: '24px', marginBottom: '10px' }}>{s.icon}</div>
                  <div style={{ fontSize: '22px', fontWeight: '800', color: s.color, marginBottom: '2px' }}>{s.value}</div>
                  <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ANNONCES */}
        {currentTab === 'announcements' && (
          <div>
            <h2 style={{ margin: '0 0 24px', fontSize: '22px', fontWeight: '800' }}>📢 Annonces</h2>
            {isPrincipal(currentUser) && (
              <div style={{ ...css.card, padding: '22px', marginBottom: '24px' }}>
                <input type="text" placeholder="Titre" value={newAnnouncement.title} onChange={e => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })} style={css.input} />
                <textarea placeholder="Contenu..." value={newAnnouncement.content} onChange={e => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })} rows={4} style={{ ...css.input, resize: 'vertical', marginBottom: 0 }} />
                <button onClick={() => {
                  if (!currentUser || !newAnnouncement.title.trim() || !newAnnouncement.content.trim()) return;
                  setAnnouncements(p => [{ id: Math.max(...announcements.map(a => a.id), 0) + 1, title: newAnnouncement.title.trim(), content: newAnnouncement.content.trim(), author: currentUser.firstName, authorGrade: currentUser.grade, date: today() }, ...p]);
                  setNewAnnouncement({ title: '', content: '' });
                }} style={{ ...css.btnPrimary, width: 'auto', padding: '10px 22px', marginTop: '14px', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                  <Megaphone size={14} /> Publier
                </button>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {announcements.map((a, i) => (
                <div key={a.id} style={{ ...css.card, padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '15px', marginBottom: '8px' }}>{a.title}</div>
                      <p style={{ color: 'rgba(255,255,255,0.55)', margin: '0 0 12px', fontSize: '13px' }}>{a.content}</p>
                    </div>
                    {isPrincipal(currentUser) && <button onClick={() => setAnnouncements(p => p.filter(x => x.id !== a.id))} style={{ background: 'none', border: 'none', color: 'rgba(255,100,100,0.4)', cursor: 'pointer' }}><Trash2 size={14} /></button>}
                  </div>
                  <div style={{ fontSize: '12px', color: '#FF9999' }}>— {a.author} ({a.authorGrade}) {a.date}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MEMBRES */}
        {currentTab === 'members' && (
          <div>
            <h2 style={{ margin: '0 0 24px', fontSize: '22px', fontWeight: '800' }}>Répertoire des Membres ({activeMembers.length})</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: '16px' }}>
              {activeMembers.map(m => {
                const g = grades.find(gr => gr.name === m.grade);
                return (
                  <div key={m.id} onClick={() => setSelectedMember(m)} style={{ ...css.card, padding: '22px', textAlign: 'center', cursor: 'pointer' }}>
                    <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: `${g?.color ?? '#FF4444'}20`, margin: '0 auto 14px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${g?.color ?? '#FF4444'}40` }}>
                      {m.photo ? <img src={m.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <User size={28} color="rgba(255,255,255,0.2)" />}
                    </div>
                    <div style={{ fontWeight: '700', fontSize: '14px', marginBottom: '4px' }}>{m.firstName}</div>
                    <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: '12px', marginBottom: '10px' }}>{m.discordUsername}</div>
                    <span style={{ background: `${g?.color ?? '#FF4444'}15`, color: g?.color ?? '#FF4444', borderRadius: '20px', padding: '4px 12px', fontSize: '11px', fontWeight: '700' }}>{g?.icon} {m.grade}</span>
                  </div>
                );
              })}
            </div>

            {/* MODAL MEMBRE */}
            {selectedMember && (() => {
              const mg = grades.find(g => g.name === selectedMember.grade);
              const canKick = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canKick'));
              const canDemote = isPrincipal(currentUser) || (isBrasDroit(currentUser) && getBrasDroitPermission(currentUser.id, 'canDemote'));
              const canManage = (canKick || canDemote) && selectedMember.id !== currentUser.id && gradeLevel(selectedMember.grade) < gradeLevel(currentUser.grade);
              
              return (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)', padding: '20px' }} onClick={e => e.target === e.currentTarget && setSelectedMember(null)}>
                  <div style={{ background: '#0f0505', border: '1px solid rgba(255,50,50,0.2)', borderRadius: '16px', width: '500px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
                    <div style={{ padding: '20px 24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: `${mg?.color ?? '#FF4444'}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>{mg?.icon}</div>
                        <div>
                          <div style={{ fontWeight: '700', fontSize: '15px' }}>{selectedMember.firstName}</div>
                          <div style={{ color: mg?.color ?? '#FF4444', fontSize: '12px', fontWeight: '600' }}>{selectedMember.grade}</div>
                        </div>
                      </div>
                      <button onClick={() => setSelectedMember(null)} style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(255,50,50,0.1)', border: '1px solid rgba(255,50,50,0.2)', color: '#FF6666', cursor: 'pointer', fontSize: '16px', fontWeight: '700' }}>×</button>
                    </div>
                    <div style={{ padding: '20px 24px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                        {(['photo', 'idPhoto'] as const).map((field, idx) => (
                          <div key={field} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '10px', padding: '14px', textAlign: 'center' }}>
                            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', marginBottom: '10px' }}>{idx === 0 ? 'PHOTO' : 'ID'}</div>
                            <div style={{ width: '70px', height: '70px', borderRadius: idx === 0 ? '50%' : '8px', background: 'rgba(255,255,255,0.05)', margin: '0 auto 10px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {selectedMember[field] ? <img src={selectedMember[field]!} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <User size={26} color="rgba(255,255,255,0.15)" />}
                            </div>
                            {currentUser.id === selectedMember.id && (
                              <>
                                <input ref={idx === 0 ? mPhotoRef : mIdRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => uploadPhoto(selectedMember.id, field, e.target.files?.[0])} />
                                <button onClick={() => (idx === 0 ? mPhotoRef : mIdRef).current?.click()} style={{ background: 'rgba(255,30,30,0.1)', border: '1px solid rgba(255,30,30,0.2)', color: '#FF9999', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Upload size={11} /> Uploader
                                </button>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                      {canManage && (
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
                          {canDemote && (grades.find(g => g.name === selectedMember.grade)?.level ?? 0) > 1 && (
                            <button onClick={() => setDemoteConfirm(selectedMember)} style={{ flex: 1, padding: '11px', background: 'rgba(255,130,0,0.1)', color: '#FF8800', border: '1px solid rgba(255,130,0,0.25)', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px' }}>
                              <ArrowDownCircle size={14} /> Rétrograder
                            </button>
                          )}
                          {canKick && (
                            <button onClick={() => setKickConfirm(selectedMember)} style={{ flex: 1, padding: '11px', background: 'rgba(200,0,0,0.15)', color: '#FF5555', border: '1px solid rgba(200,0,0,0.3)', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px' }}>
                              <Minus size={14} /> Virer
                            </button>
                          )}
                        </div>
                      )}
                      <button onClick={() => setSelectedMember(null)} style={css.btnPrimary}>Fermer</button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* APPROBATIONS */}
        {currentTab === 'approvals' && isPrincipal(currentUser) && (
          <div>
            <h2 style={{ margin: '0 0 24px', fontSize: '22px', fontWeight: '800' }}>Approbations</h2>
            {promotionRequests.filter(r => r.status === 'pending').length === 0
              ? <div style={{ ...css.card, padding: '50px', textAlign: 'center', color: 'rgba(255,255,255,0.2)' }}>✅ Aucune demande</div>
              : <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {promotionRequests.filter(r => r.status === 'pending').map(req => (
                  <div key={req.id} style={{ ...css.card, padding: '18px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontWeight: '700', marginBottom: '6px' }}>{req.memberName}</div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '6px', padding: '3px 10px', fontSize: '12px' }}>{req.currentGrade}</span>
                        <ChevronRight size={12} color="#FF4444" />
                        <span style={{ background: 'rgba(255,30,30,0.12)', color: '#FF9999', borderRadius: '6px', padding: '3px 10px', fontSize: '12px', fontWeight: '600' }}>{req.targetGrade}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button onClick={() => approvePromotion(req.id)} style={{ background: 'rgba(0,170,0,0.15)', color: '#00CC66', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px', border: '1px solid rgba(0,170,0,0.3)' }}>
                        <CheckCircle size={14} /> Approuver
                      </button>
                      <button onClick={() => rejectPromotion(req.id)} style={{ background: 'rgba(200,0,0,0.15)', color: '#FF5555', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px', border: '1px solid rgba(200,0,0,0.3)' }}>
                        <XCircle size={14} /> Refuser
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            }
          </div>
        )}

        {/* PERMISSIONS */}
        {currentTab === 'permissions' && isPrincipal(currentUser) && (
          <div>
            <h2 style={{ margin: '0 0 24px', fontSize: '22px', fontWeight: '800' }}>🔐 Permissions Bras-droit</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {members.filter(m => m.grade === 'Bras-droit' && m.status === 'active').map(bd => {
                const perm = brasDroitPermissions.find(p => p.memberId === bd.id) || { memberId: bd.id, canKick: false, canPromote: false, canDemote: true, canAddMember: true };
                return (
                  <div key={bd.id} style={{ ...css.card, padding: '20px' }}>
                    <h3 style={{ margin: '0 0 16px', color: '#FF9999', fontSize: '14px', fontWeight: '700' }}>💪 {bd.firstName} ({bd.discordUsername})</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                      {[
                        { key: 'canAddMember', label: '➕ Ajouter des membres' },
                        { key: 'canDemote', label: '⬇️ Rétrograder' },
                        { key: 'canPromote', label: '⬆️ Promouvoir' },
                        { key: 'canKick', label: '❌ Virer' },
                      ].map(perm_item => (
                        <label key={perm_item.key} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={perm[perm_item.key as keyof BrasDroitPermissions] as boolean}
                            onChange={(e) => {
                              const newPerms = brasDroitPermissions.map(p => 
                                p.memberId === bd.id 
                                  ? { ...p, [perm_item.key]: e.target.checked }
                                  : p
                              );
                              if (!newPerms.find(p => p.memberId === bd.id)) {
                                newPerms.push({ ...perm, [perm_item.key]: e.target.checked });
                              }
                              setBrasDroitPermissions(newPerms);
                            }}
                            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          />
                          <span style={{ fontSize: '13px' }}>{perm_item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* LOGS */}
        {currentTab === 'logs' && isPrincipal(currentUser) && (
          <div>
            <h2 style={{ margin: '0 0 24px', fontSize: '22px', fontWeight: '800' }}>📋 Logs</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {logs.map(log => (
                <div key={log.id} style={{ ...css.card, padding: '14px 20px', borderLeft: `3px solid ${logColors[log.type]}` }}>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <span style={{ fontSize: '18px' }}>{logIcons[log.type]}</span>
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '14px' }}>{log.action}</div>
                      <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '12px' }}>
                        <strong style={{ color: logColors[log.type] }}>{log.by}</strong> → <strong>{log.target}</strong> · {log.date}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PROFIL */}
        {currentTab === 'profile' && (
          <div>
            <h2 style={{ margin: '0 0 24px', fontSize: '22px', fontWeight: '800' }}>Mon Profil</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', maxWidth: '800px' }}>
              <div>
                <h3 style={{ color: '#FF9999', marginBottom: '15px' }}>Informations</h3>
                <div style={{ ...css.card, padding: '20px' }}>
                  <p style={{ color: '#ccc', marginBottom: '10px' }}><strong style={{ color: '#FF9999' }}>Nom IG:</strong><br />{currentUser.firstName} {currentUser.lastName}</p>
                  <p style={{ color: '#ccc', marginBottom: '10px' }}><strong style={{ color: '#FF9999' }}>Discord:</strong><br />{currentUser.discordUsername}</p>
                  <p style={{ color: '#ccc' }}><strong style={{ color: '#FF9999' }}>Grade:</strong><br />{currentGradeObj?.icon} {currentUser.grade}</p>
                </div>
              </div>
              <div>
                <h3 style={{ color: '#FF9999', marginBottom: '15px' }}>Photo</h3>
                <div style={{ ...css.card, padding: '20px' }}>
                  {currentUser.photo ? (
                    <img src={currentUser.photo} alt="" style={{ width: '100%', height: '250px', objectFit: 'cover', borderRadius: '5px', marginBottom: '15px' }} />
                  ) : (
                    <div style={{ width: '100%', height: '250px', background: '#1a1a1a', borderRadius: '5px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', marginBottom: '15px' }}>
                      Aucune photo
                    </div>
                  )}
                  <label style={{ display: 'block', padding: '10px', background: '#FF0000', border: 'none', borderRadius: '5px', cursor: 'pointer', textAlign: 'center', color: '#fff', fontWeight: 'bold', fontSize: '12px' }}>
                    <Upload size={16} style={{ verticalAlign: 'middle', marginRight: '5px' }} /> Uploader
                    <input type="file" accept="image/*" onChange={(e) => uploadPhoto(currentUser.id, 'photo', e.target.files?.[0])} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CONFIRMATIONS */}
        {kickConfirm && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
            <div style={{ ...css.card, padding: '30px', maxWidth: '400px', textAlign: 'center' }}>
              <div style={{ fontSize: '32px', marginBottom: '15px' }}>⚠️</div>
              <h3 style={{ margin: '0 0 10px' }}>Virer {kickConfirm.firstName}?</h3>
              <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '20px' }}>Irréversible</p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setKickConfirm(null)} style={{ flex: 1, padding: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}>Annuler</button>
                <button onClick={() => { kickMember(kickConfirm.id); setKickConfirm(null); }} style={{ flex: 1, padding: '10px', background: '#FF0000', border: 'none', color: '#fff', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}>Confirmer</button>
              </div>
            </div>
          </div>
        )}

        {demoteConfirm && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
            <div style={{ ...css.card, padding: '30px', maxWidth: '400px', textAlign: 'center' }}>
              <div style={{ fontSize: '32px', marginBottom: '15px' }}>⚠️</div>
              <h3 style={{ margin: '0 0 10px' }}>Rétrograder {demoteConfirm.firstName}?</h3>
              <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: '20px' }}>Grade inférieur</p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setDemoteConfirm(null)} style={{ flex: 1, padding: '10px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}>Annuler</button>
                <button onClick={() => { demoteMember(demoteConfirm.id); setDemoteConfirm(null); }} style={{ flex: 1, padding: '10px', background: '#FF0000', border: 'none', color: '#fff', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}>Confirmer</button>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}