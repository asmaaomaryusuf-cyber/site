import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';

// ============ CONSTANTS & CONFIG ============
const STORAGE_KEYS = {
  quizzes: 'sf_quizzes_v3',
  scores: 'sf_scores_v3',
  users: 'sf_users_v3',
  admins: 'sf_admins_v3',
  currentUser: 'sf_current_user_v3',
  attempts: 'sf_attempts_v3',
  settings: 'sf_settings_v3'
};

const DEFAULT_ADMIN = {
  id: 'admin-001',
  email: 'admin@structuralfantasy.com',
  password: 'SF@dmin2025',
  name: 'Competition Admin',
  role: 'admin',
  createdAt: new Date().toISOString()
};

const DEFAULT_SETTINGS = {
  competitionName: 'Structural Fantasy',
  season: 'Season 6',
  gameweeks: [
    { id: 1, name: 'Gameweek 1', subject: 'Beams – Determinate', points: 100, isDouble: false, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' },
    { id: 2, name: 'Gameweek 2', subject: 'Frames – Determinate', points: 100, isDouble: false, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' },
    { id: 3, name: 'Gameweek 3', subject: 'Trusses', points: 100, isDouble: false, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' },
    { id: 4, name: 'Gameweek 4', subject: 'Beams – Indeterminate', points: 100, isDouble: false, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' },
    { id: 5, name: 'Gameweek 5', subject: 'Frames – Det. & Ind.', points: 100, isDouble: false, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' },
    { id: 6, name: 'Gameweek 6', subject: 'General Structures', points: 100, isDouble: true, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' }
  ],
  timeLimitMinutes: 5,
  wrongPenalty: 3,
  timeBonusPercent: 20
};

// Logo as base64 - will be replaced with actual logo URL
const LOGO_URL = '/mnt/user-data/uploads/1774970848411_image.png';

// ============ UTILITIES ============
const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const loadFromStorage = (key, fallback = null) => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch { return fallback; }
};

const saveToStorage = (key, data) => localStorage.setItem(key, JSON.stringify(data));

const hashPassword = (password) => {
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) - hash) + password.charCodeAt(i);
    hash = hash & hash;
  }
  return hash.toString(16);
};

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const calculateScore = (correctPoints, wrongCount, timeRemaining, settings) => {
  const baseScore = correctPoints - (wrongCount * settings.wrongPenalty);
  let timeBonus = 0;
  const twoMinutes = 120;
  if (timeRemaining > 0 && timeRemaining <= twoMinutes) {
    timeBonus = Math.round(Math.max(0, baseScore) * (settings.timeBonusPercent / 100) * (timeRemaining / twoMinutes));
  }
  return { baseScore: Math.max(0, baseScore), timeBonus, totalScore: Math.max(0, baseScore + timeBonus) };
};

const initializeAdmins = () => {
  const admins = loadFromStorage(STORAGE_KEYS.admins, []);
  if (admins.length === 0) {
    const hashedAdmin = { ...DEFAULT_ADMIN, password: hashPassword(DEFAULT_ADMIN.password) };
    saveToStorage(STORAGE_KEYS.admins, [hashedAdmin]);
    return [hashedAdmin];
  }
  return admins;
};

const getGameweekStatus = (gw) => {
  if (!gw.startDate || !gw.endDate) return 'upcoming';
  const now = new Date();
  const start = new Date(`${gw.startDate}T${gw.startTime || '00:00'}`);
  const end = new Date(`${gw.endDate}T${gw.endTime || '23:59'}`);
  if (now < start) return 'upcoming';
  if (now >= start && now <= end) return 'active';
  return 'ended';
};

// ============ LOGO COMPONENT ============
const Logo = () => (
  <svg viewBox="0 0 50 50" className="logo-svg">
    <defs>
      <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#a855f7"/>
        <stop offset="50%" stopColor="#6366f1"/>
        <stop offset="100%" stopColor="#3b82f6"/>
      </linearGradient>
    </defs>
    {/* Gear left */}
    <g opacity="0.6">
      <circle cx="12" cy="28" r="8" fill="none" stroke="url(#logoGrad)" strokeWidth="1.5"/>
      {[0,45,90,135,180,225,270,315].map(angle => (
        <rect key={angle} x="11" y="18" width="2" height="4" fill="url(#logoGrad)" transform={`rotate(${angle} 12 28)`}/>
      ))}
    </g>
    {/* Gear right */}
    <g opacity="0.6">
      <circle cx="38" cy="28" r="8" fill="none" stroke="url(#logoGrad)" strokeWidth="1.5"/>
      {[0,45,90,135,180,225,270,315].map(angle => (
        <rect key={angle} x="37" y="18" width="2" height="4" fill="url(#logoGrad)" transform={`rotate(${angle} 38 28)`}/>
      ))}
    </g>
    {/* Building center */}
    <g stroke="url(#logoGrad)" strokeWidth="1.5" fill="none">
      {/* Main tower */}
      <path d="M25 8 L25 42"/>
      <path d="M20 42 L20 18 L25 12 L30 18 L30 42"/>
      {/* Left wing */}
      <path d="M15 42 L15 24 L20 20"/>
      <path d="M15 28 L20 24"/>
      <path d="M15 34 L20 30"/>
      {/* Right wing */}
      <path d="M35 42 L35 24 L30 20"/>
      <path d="M35 28 L30 24"/>
      <path d="M35 34 L30 30"/>
      {/* Cross beams */}
      <path d="M20 26 L30 26"/>
      <path d="M20 32 L30 32"/>
      <path d="M20 38 L30 38"/>
      {/* Roof detail */}
      <path d="M22 14 L25 10 L28 14"/>
    </g>
  </svg>
);

// ============ IMAGE UPLOAD COMPONENT ============
const ImageUpload = ({ value, onChange, label, small }) => {
  const inputRef = useRef(null);
  
  const handleFile = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { alert('Image must be less than 5MB'); return; }
      const reader = new FileReader();
      reader.onloadend = () => onChange(reader.result);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className={`image-upload ${small ? 'small' : ''} ${value ? 'has-image' : ''}`}>
      {label && <label>{label}</label>}
      <div className="upload-area" onClick={() => inputRef.current?.click()}>
        {value ? (
          <div className="preview">
            <img src={value} alt="Upload" />
            <div className="preview-overlay">
              <span>Change</span>
              <button className="remove-btn" onClick={(e) => { e.stopPropagation(); onChange(null); }}>×</button>
            </div>
          </div>
        ) : (
          <div className="placeholder">
            <span className="icon">🖼️</span>
            <span>{small ? 'Add Image' : 'Click to upload image'}</span>
          </div>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
    </div>
  );
};

// ============ AUTH MODAL ============
const AuthModal = ({ mode, onClose, onLogin, onRegister }) => {
  const [isAdmin, setIsAdmin] = useState(mode === 'admin');
  const [isRegistering, setIsRegistering] = useState(mode === 'register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regData, setRegData] = useState({ name: '', email: '', password: '', confirmPassword: '', university: '', studentId: '', idPhoto: null });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const updateReg = (field, value) => setRegData({ ...regData, [field]: value });

  const handleLogin = () => {
    setError(''); setLoading(true);
    if (!email || !password) { setError('Please fill in all fields'); setLoading(false); return; }
    setTimeout(() => {
      const result = onLogin(email, password, isAdmin);
      if (!result.success) setError(result.message);
      setLoading(false);
    }, 500);
  };

  const handleRegister = () => {
    setError(''); setLoading(true);
    const { name, email, password, confirmPassword, university, studentId, idPhoto } = regData;
    if (!name || !email || !password || !university || !studentId) { setError('Please fill in all required fields'); setLoading(false); return; }
    if (!validateEmail(email)) { setError('Invalid email'); setLoading(false); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); setLoading(false); return; }
    if (password !== confirmPassword) { setError('Passwords do not match'); setLoading(false); return; }
    if (!idPhoto) { setError('Please upload your university ID photo'); setLoading(false); return; }
    setTimeout(() => {
      const result = onRegister(regData);
      if (!result.success) setError(result.message);
      setLoading(false);
    }, 500);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content auth-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        {!isRegistering ? (
          <>
            <div className="auth-header">
              <Logo />
              <h2>{isAdmin ? 'Admin Login' : 'Student Login'}</h2>
            </div>
            <div className="auth-toggle">
              <button className={`toggle-btn ${!isAdmin ? 'active' : ''}`} onClick={() => setIsAdmin(false)}>Student</button>
              <button className={`toggle-btn ${isAdmin ? 'active' : ''}`} onClick={() => setIsAdmin(true)}>Admin</button>
            </div>
            {error && <div className="auth-error">{error}</div>}
            <div className="auth-form">
              <div className="form-group"><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter email" /></div>
              <div className="form-group"><label>Password</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" onKeyPress={(e) => e.key === 'Enter' && handleLogin()} /></div>
              <button className="btn btn-primary btn-full" onClick={handleLogin} disabled={loading}>{loading ? 'Signing in...' : 'Sign In'}</button>
            </div>
            {!isAdmin && <div className="auth-footer"><p>Don't have an account?</p><button className="btn btn-text" onClick={() => setIsRegistering(true)}>Register</button></div>}
          </>
        ) : (
          <>
            <div className="auth-header">
              <Logo />
              <h2>Student Registration</h2>
            </div>
            {error && <div className="auth-error">{error}</div>}
            <div className="auth-form">
              <div className="form-row">
                <div className="form-group"><label>Full Name *</label><input type="text" value={regData.name} onChange={(e) => updateReg('name', e.target.value)} /></div>
                <div className="form-group"><label>Email *</label><input type="email" value={regData.email} onChange={(e) => updateReg('email', e.target.value)} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Password *</label><input type="password" value={regData.password} onChange={(e) => updateReg('password', e.target.value)} /></div>
                <div className="form-group"><label>Confirm Password *</label><input type="password" value={regData.confirmPassword} onChange={(e) => updateReg('confirmPassword', e.target.value)} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>University *</label><input type="text" value={regData.university} onChange={(e) => updateReg('university', e.target.value)} /></div>
                <div className="form-group"><label>Student ID *</label><input type="text" value={regData.studentId} onChange={(e) => updateReg('studentId', e.target.value)} /></div>
              </div>
              <ImageUpload value={regData.idPhoto} onChange={(v) => updateReg('idPhoto', v)} label="University ID Photo *" />
              <button className="btn btn-primary btn-full" onClick={handleRegister} disabled={loading}>{loading ? 'Creating...' : 'Create Account'}</button>
            </div>
            <div className="auth-footer"><p>Already have an account?</p><button className="btn btn-text" onClick={() => setIsRegistering(false)}>Sign In</button></div>
          </>
        )}
      </div>
    </div>
  );
};

// ============ HEADER ============
const Header = ({ currentPage, onNavigate, user, onLogout, onShowAuth, settings }) => (
  <header className="header">
    <div className="header-bg"></div>
    <div className="header-content">
      <div className="logo" onClick={() => onNavigate('home')}>
        <Logo />
        <div className="logo-text">
          <span className="logo-title">{settings?.competitionName || 'Structural Fantasy'}</span>
          <span className="logo-season">{settings?.season || 'Season 6'}</span>
        </div>
      </div>
      <nav className="nav">
        <button className={`nav-btn ${currentPage === 'home' ? 'active' : ''}`} onClick={() => onNavigate('home')}>Home</button>
        <button className={`nav-btn ${currentPage === 'leaderboard' ? 'active' : ''}`} onClick={() => onNavigate('leaderboard')}>Leaderboard</button>
        {user && user.role !== 'admin' && (
          <>
            <button className={`nav-btn ${currentPage === 'league' ? 'active' : ''}`} onClick={() => onNavigate('league')}>My League</button>
            <button className={`nav-btn ${currentPage === 'my-results' ? 'active' : ''}`} onClick={() => onNavigate('my-results')}>My Results</button>
          </>
        )}
        {user && user.role === 'admin' && (
          <>
            <button className={`nav-btn ${currentPage === 'admin' ? 'active' : ''}`} onClick={() => onNavigate('admin')}>Dashboard</button>
            <button className={`nav-btn ${currentPage === 'create' ? 'active' : ''}`} onClick={() => onNavigate('create')}>Create Quiz</button>
            <button className={`nav-btn ${currentPage === 'settings' ? 'active' : ''}`} onClick={() => onNavigate('settings')}>Settings</button>
            <button className={`nav-btn ${currentPage === 'manage-users' ? 'active' : ''}`} onClick={() => onNavigate('manage-users')}>Users</button>
          </>
        )}
      </nav>
      <div className="header-actions">
        {user ? (
          <div className="user-menu">
            <div className="user-badge"><span className="user-avatar">{user.name?.charAt(0)}</span><div className="user-info"><span className="user-name">{user.name}</span><span className="user-role">{user.role === 'admin' ? 'Admin' : user.university}</span></div></div>
            <button className="btn btn-text btn-sm" onClick={onLogout}>Logout</button>
          </div>
        ) : (
          <div className="auth-buttons"><button className="btn btn-secondary btn-sm" onClick={() => onShowAuth('login')}>Sign In</button><button className="btn btn-primary btn-sm" onClick={() => onShowAuth('register')}>Register</button></div>
        )}
      </div>
    </div>
  </header>
);

// ============ LEADERBOARD PAGE ============
const LeaderboardPage = ({ scores, users, settings }) => {
  const [selectedGW, setSelectedGW] = useState('overall');
  const gameweeks = settings?.gameweeks || [];

  const { studentLeaderboard, universityLeaderboard } = useMemo(() => {
    const filteredScores = selectedGW === 'overall' ? scores : scores.filter(s => s.gameweek === parseInt(selectedGW));
    
    const studentMap = {};
    filteredScores.forEach(s => {
      const key = s.userId || s.userName;
      if (!studentMap[key]) studentMap[key] = { name: s.userName, university: s.university, odell: s.userId, total: 0, gws: {} };
      const gw = gameweeks.find(g => g.id === s.gameweek);
      const points = gw?.isDouble ? s.totalScore * 2 : s.totalScore;
      if (!studentMap[key].gws[s.gameweek] || studentMap[key].gws[s.gameweek] < points) {
        studentMap[key].gws[s.gameweek] = points;
      }
    });
    Object.values(studentMap).forEach(s => { s.total = Object.values(s.gws).reduce((sum, p) => sum + p, 0); });
    const studentLeaderboard = Object.values(studentMap).sort((a, b) => b.total - a.total);

    const uniMap = {};
    filteredScores.forEach(s => {
      if (!uniMap[s.university]) uniMap[s.university] = { name: s.university, total: 0, students: new Set() };
      const gw = gameweeks.find(g => g.id === s.gameweek);
      const points = gw?.isDouble ? s.totalScore * 2 : s.totalScore;
      uniMap[s.university].total += points;
      uniMap[s.university].students.add(s.userName);
    });
    const universityLeaderboard = Object.values(uniMap).map(u => ({ ...u, studentCount: u.students.size })).sort((a, b) => b.total - a.total);

    return { studentLeaderboard, universityLeaderboard };
  }, [scores, selectedGW, gameweeks]);

  return (
    <div className="page leaderboard-page">
      <div className="page-header">
        <h1>Leaderboard</h1>
        <div className="gw-filter">
          <select value={selectedGW} onChange={(e) => setSelectedGW(e.target.value)}>
            <option value="overall">Overall</option>
            {gameweeks.map(gw => <option key={gw.id} value={gw.id}>{gw.name}{gw.isDouble ? ' (×2)' : ''}</option>)}
          </select>
        </div>
      </div>

      <div className="leaderboard-grid">
        <div className="leaderboard-section">
          <h2>🏆 Student Rankings</h2>
          {studentLeaderboard.length === 0 ? <div className="empty-lb">No scores yet</div> : (
            <div className="leaderboard-list">
              {studentLeaderboard.slice(0, 50).map((entry, idx) => (
                <div key={entry.odell || entry.name} className={`lb-row ${idx < 3 ? `top-${idx + 1}` : ''}`}>
                  <span className="lb-rank">{idx + 1}</span>
                  <div className="lb-info">
                    <span className="lb-name">{entry.name}</span>
                    <span className="lb-uni">{entry.university}</span>
                  </div>
                  <span className="lb-score">{entry.total}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="leaderboard-section">
          <h2>🏛️ University Rankings</h2>
          {universityLeaderboard.length === 0 ? <div className="empty-lb">No scores yet</div> : (
            <div className="leaderboard-list">
              {universityLeaderboard.slice(0, 30).map((entry, idx) => (
                <div key={entry.name} className={`lb-row uni-row ${idx < 3 ? `top-${idx + 1}` : ''}`}>
                  <span className="lb-rank">{idx + 1}</span>
                  <div className="lb-info">
                    <span className="lb-name">{entry.name}</span>
                    <span className="lb-uni">{entry.studentCount} student{entry.studentCount !== 1 ? 's' : ''}</span>
                  </div>
                  <span className="lb-score">{entry.total}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============ ADMIN SETTINGS PAGE ============
const SettingsPage = ({ settings, onSave }) => {
  const [localSettings, setLocalSettings] = useState(settings);
  const [saved, setSaved] = useState(false);

  const updateSetting = (field, value) => setLocalSettings({ ...localSettings, [field]: value });
  
  const updateGameweek = (id, field, value) => {
    const gws = localSettings.gameweeks.map(gw => gw.id === id ? { ...gw, [field]: value } : gw);
    setLocalSettings({ ...localSettings, gameweeks: gws });
  };

  const addGameweek = () => {
    const newId = Math.max(0, ...localSettings.gameweeks.map(g => g.id)) + 1;
    setLocalSettings({
      ...localSettings,
      gameweeks: [...localSettings.gameweeks, { id: newId, name: `Gameweek ${newId}`, subject: '', points: 100, isDouble: false, startDate: '', startTime: '22:00', endDate: '', endTime: '22:05', status: 'upcoming' }]
    });
  };

  const removeGameweek = (id) => {
    if (localSettings.gameweeks.length <= 1) return;
    setLocalSettings({ ...localSettings, gameweeks: localSettings.gameweeks.filter(g => g.id !== id) });
  };

  const handleSave = () => {
    onSave(localSettings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="page settings-page">
      <div className="page-header"><h1>Competition Settings</h1></div>
      
      <div className="settings-grid">
        <div className="settings-section">
          <h3>General Settings</h3>
          <div className="form-group"><label>Competition Name</label><input type="text" value={localSettings.competitionName} onChange={(e) => updateSetting('competitionName', e.target.value)} /></div>
          <div className="form-group"><label>Season</label><input type="text" value={localSettings.season} onChange={(e) => updateSetting('season', e.target.value)} /></div>
          <div className="form-row">
            <div className="form-group"><label>Time Limit (minutes)</label><input type="number" value={localSettings.timeLimitMinutes} onChange={(e) => updateSetting('timeLimitMinutes', parseInt(e.target.value) || 5)} min={1} max={60} /></div>
            <div className="form-group"><label>Wrong Penalty</label><input type="number" value={localSettings.wrongPenalty} onChange={(e) => updateSetting('wrongPenalty', parseInt(e.target.value) || 0)} min={0} /></div>
            <div className="form-group"><label>Time Bonus %</label><input type="number" value={localSettings.timeBonusPercent} onChange={(e) => updateSetting('timeBonusPercent', parseInt(e.target.value) || 0)} min={0} max={100} /></div>
          </div>
        </div>

        <div className="settings-section gameweeks-section">
          <div className="section-header"><h3>Gameweeks ({localSettings.gameweeks.length})</h3><button className="btn btn-secondary btn-sm" onClick={addGameweek}>+ Add Gameweek</button></div>
          
          <div className="gameweeks-list">
            {localSettings.gameweeks.map((gw, idx) => (
              <div key={gw.id} className={`gw-settings-card ${gw.isDouble ? 'is-double' : ''}`}>
                <div className="gw-card-header">
                  <span className="gw-num">#{idx + 1}</span>
                  <input type="text" value={gw.name} onChange={(e) => updateGameweek(gw.id, 'name', e.target.value)} className="gw-name-input" />
                  {gw.isDouble && <span className="double-tag">×2 DOUBLE</span>}
                  <button className="btn-icon delete" onClick={() => removeGameweek(gw.id)} title="Remove">×</button>
                </div>
                
                <div className="gw-card-body">
                  <div className="form-group"><label>Subject</label><input type="text" value={gw.subject} onChange={(e) => updateGameweek(gw.id, 'subject', e.target.value)} placeholder="e.g., Beams – Determinate" /></div>
                  
                  <div className="form-row">
                    <div className="form-group"><label>Points</label><input type="number" value={gw.points} onChange={(e) => updateGameweek(gw.id, 'points', parseInt(e.target.value) || 100)} /></div>
                    <div className="form-group checkbox-group">
                      <label><input type="checkbox" checked={gw.isDouble} onChange={(e) => updateGameweek(gw.id, 'isDouble', e.target.checked)} /> Double Points (×2)</label>
                    </div>
                  </div>

                  <div className="datetime-row">
                    <div className="datetime-group">
                      <label>Starts</label>
                      <div className="datetime-inputs">
                        <input type="date" value={gw.startDate} onChange={(e) => updateGameweek(gw.id, 'startDate', e.target.value)} />
                        <input type="time" value={gw.startTime} onChange={(e) => updateGameweek(gw.id, 'startTime', e.target.value)} />
                      </div>
                    </div>
                    <div className="datetime-group">
                      <label>Ends</label>
                      <div className="datetime-inputs">
                        <input type="date" value={gw.endDate} onChange={(e) => updateGameweek(gw.id, 'endDate', e.target.value)} />
                        <input type="time" value={gw.endTime} onChange={(e) => updateGameweek(gw.id, 'endTime', e.target.value)} />
                      </div>
                    </div>
                  </div>
                  
                  <div className="gw-status">Status: <span className={`status-${getGameweekStatus(gw)}`}>{getGameweekStatus(gw).toUpperCase()}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="settings-actions">
        <button className="btn btn-primary btn-lg" onClick={handleSave}>{saved ? '✓ Saved!' : 'Save Settings'}</button>
      </div>
    </div>
  );
};

// ============ QUESTION EDITOR WITH IMAGES ============
const QuestionEditor = ({ question, index, onUpdate, onDelete }) => {
  const updateField = (field, value) => onUpdate({ ...question, [field]: value });
  const updateOption = (i, field, value) => {
    const opts = [...question.options];
    opts[i] = { ...opts[i], [field]: value };
    onUpdate({ ...question, options: opts });
  };

  return (
    <div className="question-editor">
      <div className="q-header">
        <span className="q-number">Q{index + 1}</span>
        <select className="q-points-select" value={question.points} onChange={(e) => updateField('points', parseInt(e.target.value))}>
          <option value={5}>5 pts (Easy)</option>
          <option value={10}>10 pts (Medium)</option>
          <option value={15}>15 pts (Hard)</option>
        </select>
        <button className="btn-icon delete" onClick={onDelete}>×</button>
      </div>
      
      <div className="q-content">
        <div className="q-text-section">
          <textarea className="q-text" value={question.text} onChange={(e) => updateField('text', e.target.value)} placeholder="Enter your question..." rows={3} />
          <ImageUpload value={question.image} onChange={(v) => updateField('image', v)} label="Question Image (optional)" small />
        </div>
      </div>

      <div className="q-options">
        <label className="options-label">Answer Options (click letter to mark correct)</label>
        {question.options.map((opt, i) => (
          <div key={i} className="option-row-enhanced">
            <button className={`correct-marker ${question.correctAnswer === i ? 'active' : ''}`} onClick={() => updateField('correctAnswer', i)}>
              {question.correctAnswer === i ? '✓' : String.fromCharCode(65 + i)}
            </button>
            <div className="option-content">
              <input type="text" value={opt.text || ''} onChange={(e) => updateOption(i, 'text', e.target.value)} placeholder={`Option ${String.fromCharCode(65 + i)}`} />
              <ImageUpload value={opt.image} onChange={(v) => updateOption(i, 'image', v)} small />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============ CREATE QUIZ PAGE ============
const CreatePage = ({ onSave, editQuiz, onCancelEdit, settings }) => {
  const [title, setTitle] = useState(editQuiz?.title || '');
  const [gameweek, setGameweek] = useState(editQuiz?.gameweek || settings?.gameweeks?.[0]?.id || 1);
  const [questions, setQuestions] = useState(editQuiz?.questions || []);
  const gameweeks = settings?.gameweeks || [];

  const createQuestion = () => ({ id: generateId(), text: '', image: null, options: [{ text: '', image: null }, { text: '', image: null }, { text: '', image: null }, { text: '', image: null }], correctAnswer: 0, points: 5 });
  const addQuestion = () => setQuestions([...questions, createQuestion()]);
  const updateQuestion = (i, updated) => { const q = [...questions]; q[i] = updated; setQuestions(q); };
  const deleteQuestion = (i) => setQuestions(questions.filter((_, idx) => idx !== i));
  const totalPoints = questions.reduce((s, q) => s + q.points, 0);

  const handleSave = () => {
    if (!title.trim() || questions.length === 0) { alert('Please add a title and at least one question'); return; }
    const quiz = { id: editQuiz?.id || generateId(), title: title.trim(), gameweek, questions, totalPoints, timeLimit: (settings?.timeLimitMinutes || 5) * 60, createdAt: editQuiz?.createdAt || new Date().toISOString() };
    onSave(quiz);
    setTitle(''); setGameweek(gameweeks[0]?.id || 1); setQuestions([]);
  };

  return (
    <div className="page create-page">
      <div className="page-header"><h1>{editQuiz ? 'Edit Quiz' : 'Create Quiz'}</h1></div>
      <div className="create-layout">
        <aside className="quiz-settings">
          <h3>Quiz Settings</h3>
          <div className="form-group"><label>Quiz Title</label><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Beams - Determinate" /></div>
          <div className="form-group">
            <label>Gameweek</label>
            <select value={gameweek} onChange={(e) => setGameweek(parseInt(e.target.value))}>
              {gameweeks.map(gw => <option key={gw.id} value={gw.id}>{gw.name} - {gw.subject}{gw.isDouble ? ' (×2)' : ''}</option>)}
            </select>
          </div>
          <div className="quiz-stats">
            <div className="stat"><span className="stat-value">{questions.length}</span><span className="stat-label">Questions</span></div>
            <div className="stat"><span className="stat-value">{totalPoints}</span><span className="stat-label">Points</span></div>
            <div className="stat"><span className="stat-value">{settings?.timeLimitMinutes || 5}m</span><span className="stat-label">Time</span></div>
          </div>
          <div className="scoring-info">
            <h4>Scoring</h4>
            <ul>
              <li>Wrong: <strong>-{settings?.wrongPenalty || 3} pts</strong></li>
              <li>Skip: <strong>0 pts</strong></li>
              <li>Time bonus: <strong>{settings?.timeBonusPercent || 20}%</strong></li>
            </ul>
          </div>
        </aside>
        <main className="questions-section">
          <div className="section-header"><h3>Questions</h3><button className="btn btn-secondary" onClick={addQuestion}>+ Add Question</button></div>
          {questions.length === 0 ? <div className="empty-state"><div className="empty-icon">📋</div><p>No questions. Click "Add Question" to start.</p></div> : (
            <div className="questions-list">{questions.map((q, i) => <QuestionEditor key={q.id} question={q} index={i} onUpdate={(u) => updateQuestion(i, u)} onDelete={() => deleteQuestion(i)} />)}</div>
          )}
          <div className="form-actions">{editQuiz && <button className="btn btn-text" onClick={onCancelEdit}>Cancel</button>}<button className="btn btn-primary btn-lg" onClick={handleSave}>{editQuiz ? 'Update' : 'Save'} Quiz</button></div>
        </main>
      </div>
    </div>
  );
};

// ============ HOME PAGE ============
const HomePage = ({ user, onShowAuth, settings }) => {
  const gameweeks = settings?.gameweeks || [];
  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero-logo"><Logo /></div>
        <div className="hero-badge">ICE × AASTMT</div>
        <h1 className="hero-title">{settings?.competitionName || 'Structural Fantasy'}</h1>
        <p className="hero-subtitle">{settings?.season || 'Season 6'} • 2025/2026</p>
        <p className="hero-desc">An academic competition to raise the level of structural analysis skills among Civil Engineering students.</p>
        {!user && <div className="hero-actions"><button className="btn btn-primary btn-lg" onClick={() => onShowAuth('register')}>Register Now</button><button className="btn btn-secondary btn-lg" onClick={() => onShowAuth('login')}>Sign In</button></div>}
      </section>
      <section className="rules-section">
        <h2 className="section-title">Competition Rules</h2>
        <div className="rules-grid">
          <div className="rule-card"><div className="rule-icon">⏱</div><h3>{settings?.timeLimitMinutes || 5}-Minute Challenge</h3><p>Answer questions within the time limit.</p></div>
          <div className="rule-card"><div className="rule-icon">⚖️</div><h3>Variable Points</h3><p>5, 10, or 15 points per question.</p></div>
          <div className="rule-card"><div className="rule-icon">⚠️</div><h3>Wrong Penalty</h3><p>-{settings?.wrongPenalty || 3} points per wrong answer.</p></div>
          <div className="rule-card"><div className="rule-icon">🚀</div><h3>Time Bonus</h3><p>Up to {settings?.timeBonusPercent || 20}% bonus.</p></div>
          <div className="rule-card"><div className="rule-icon">🔒</div><h3>Single Attempt</h3><p>One attempt per quiz only.</p></div>
          <div className="rule-card"><div className="rule-icon">×2</div><h3>Double Gameweek</h3><p>Marked gameweeks have 2× points!</p></div>
        </div>
      </section>
      <section className="schedule-section">
        <h2 className="section-title">Schedule ({gameweeks.length} Gameweeks)</h2>
        <div className="schedule-table">
          <div className="schedule-header"><span>Gameweek</span><span>Subject</span><span>Date & Time</span><span>Points</span><span>Status</span></div>
          {gameweeks.map((gw) => {
            const status = getGameweekStatus(gw);
            return (
              <div key={gw.id} className={`schedule-row ${gw.isDouble ? 'double' : ''} ${status}`}>
                <span className="gw-name">{gw.name}{gw.isDouble && <span className="double-badge">×2</span>}</span>
                <span className="gw-subject">{gw.subject || '—'}</span>
                <span className="gw-date">{gw.startDate ? `${gw.startDate} ${gw.startTime}` : 'TBD'}</span>
                <span className="gw-points">{gw.isDouble ? gw.points * 2 : gw.points}</span>
                <span className={`gw-status status-${status}`}>{status}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

// ============ ADMIN DASHBOARD ============
const AdminDashboard = ({ quizzes, users, scores, attempts, onEditQuiz, onDeleteQuiz }) => {
  const stats = useMemo(() => ({
    totalUsers: users.length,
    totalQuizzes: quizzes.length,
    totalAttempts: attempts.length,
    avgScore: scores.length > 0 ? Math.round(scores.reduce((s, sc) => s + sc.totalScore, 0) / scores.length) : 0
  }), [users, quizzes, scores, attempts]);

  return (
    <div className="page admin-page">
      <div className="page-header"><h1>Admin Dashboard</h1></div>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon">👥</div><div className="stat-content"><span className="stat-value">{stats.totalUsers}</span><span className="stat-label">Students</span></div></div>
        <div className="stat-card"><div className="stat-icon">📝</div><div className="stat-content"><span className="stat-value">{stats.totalQuizzes}</span><span className="stat-label">Quizzes</span></div></div>
        <div className="stat-card"><div className="stat-icon">✅</div><div className="stat-content"><span className="stat-value">{stats.totalAttempts}</span><span className="stat-label">Attempts</span></div></div>
        <div className="stat-card"><div className="stat-icon">📊</div><div className="stat-content"><span className="stat-value">{stats.avgScore}</span><span className="stat-label">Avg Score</span></div></div>
      </div>
      
      <div className="admin-section">
        <h3>Quizzes</h3>
        {quizzes.length === 0 ? <div className="empty-table">No quizzes created</div> : (
          <div className="quiz-table">
            {quizzes.map(q => (
              <div key={q.id} className="quiz-row">
                <div className="quiz-info"><strong>{q.title}</strong><span>GW{q.gameweek} • {q.questions.length} questions • {q.totalPoints} pts</span></div>
                <div className="quiz-actions">
                  <button className="btn btn-sm btn-secondary" onClick={() => onEditQuiz(q)}>Edit</button>
                  <button className="btn btn-sm btn-text danger" onClick={() => { if (confirm('Delete?')) onDeleteQuiz(q.id); }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============ MANAGE USERS ============
const ManageUsersPage = ({ users, onViewUser }) => (
  <div className="page manage-users-page">
    <div className="page-header"><h1>Manage Students</h1><p>{users.length} registered</p></div>
    {users.length === 0 ? <div className="empty-state"><p>No students registered</p></div> : (
      <div className="users-grid">
        {users.map(u => (
          <div key={u.id} className="user-card">
            <div className="user-card-header">
              <span className="avatar-lg">{u.name?.charAt(0)}</span>
              <div><strong>{u.name}</strong><span>{u.email}</span></div>
            </div>
            <div className="user-card-body">
              <div className="user-detail"><span>University</span><strong>{u.university}</strong></div>
              <div className="user-detail"><span>Student ID</span><strong>{u.studentId}</strong></div>
              <div className="user-detail"><span>Status</span><span className={`status-badge ${u.verified ? 'verified' : 'pending'}`}>{u.verified ? 'Verified' : 'Pending'}</span></div>
            </div>
            <button className="btn btn-secondary btn-full" onClick={() => onViewUser(u)}>View ID Photo</button>
          </div>
        ))}
      </div>
    )}
  </div>
);

// ============ USER ID MODAL ============
const UserIdModal = ({ user, onClose, onVerify }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal-content user-id-modal" onClick={(e) => e.stopPropagation()}>
      <button className="modal-close" onClick={onClose}>×</button>
      <h2>Student Verification</h2>
      <div className="user-details">
        <div className="detail-row"><span>Name:</span><strong>{user.name}</strong></div>
        <div className="detail-row"><span>Email:</span><strong>{user.email}</strong></div>
        <div className="detail-row"><span>University:</span><strong>{user.university}</strong></div>
        <div className="detail-row"><span>Student ID:</span><strong>{user.studentId}</strong></div>
      </div>
      <div className="id-photo-container"><h3>University ID Photo</h3><img src={user.idPhoto} alt="ID" className="id-photo-large" /></div>
      <div className="modal-actions">
        {!user.verified && <button className="btn btn-primary" onClick={() => { onVerify(user.id); onClose(); }}>✓ Verify Student</button>}
        <button className="btn btn-secondary" onClick={onClose}>Close</button>
      </div>
    </div>
  </div>
);

// ============ STUDENT LEAGUE PAGE ============
const LeaguePage = ({ user, scores, quizzes, attempts, settings, onTakeQuiz }) => {
  const gameweeks = settings?.gameweeks || [];
  const hasAttempted = (quizId) => attempts.some(a => a.quizId === quizId && a.userId === user?.id);

  return (
    <div className="page league-page">
      <div className="page-header"><h1>My League</h1></div>
      <div className="gameweek-grid">
        {gameweeks.map(gw => {
          const gwQuizzes = quizzes.filter(q => q.gameweek === gw.id);
          const userScore = scores.find(s => s.userId === user?.id && s.gameweek === gw.id);
          const attempted = gwQuizzes.some(q => hasAttempted(q.id));
          const status = getGameweekStatus(gw);
          const displayScore = userScore ? (gw.isDouble ? userScore.totalScore * 2 : userScore.totalScore) : null;

          return (
            <div key={gw.id} className={`gw-card ${gw.isDouble ? 'double' : ''} ${status}`}>
              <div className="gw-card-header">
                <span className="gw-badge">{gw.name}</span>
                {gw.isDouble && <span className="double-badge">×2</span>}
                <span className={`status-indicator ${status}`}>{status}</span>
              </div>
              <h3>{gw.subject || 'TBD'}</h3>
              <div className="gw-meta">
                <span>{gw.startDate ? `${gw.startDate} ${gw.startTime}` : 'Date TBD'}</span>
                <span>{gw.isDouble ? gw.points * 2 : gw.points} pts</span>
              </div>
              {displayScore !== null ? (
                <div className="gw-score"><span>Your Score</span><strong>{displayScore}</strong></div>
              ) : attempted ? (
                <div className="gw-attempted">Already Attempted</div>
              ) : status === 'active' && gwQuizzes.length > 0 ? (
                <button className="btn btn-primary btn-full" onClick={() => onTakeQuiz(gwQuizzes[0])}>Start Quiz</button>
              ) : status === 'upcoming' ? (
                <div className="gw-upcoming">Coming Soon</div>
              ) : (
                <div className="gw-ended">Ended</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============ MY RESULTS ============
const MyResultsPage = ({ user, scores, settings }) => {
  const gameweeks = settings?.gameweeks || [];
  const myScores = scores.filter(s => s.userId === user?.id);
  const totalScore = myScores.reduce((sum, s) => {
    const gw = gameweeks.find(g => g.id === s.gameweek);
    return sum + (gw?.isDouble ? s.totalScore * 2 : s.totalScore);
  }, 0);

  return (
    <div className="page my-results-page">
      <div className="page-header"><h1>My Results</h1></div>
      <div className="results-summary">
        <div className="summary-card"><span className="summary-value">{totalScore}</span><span className="summary-label">Total Points</span></div>
        <div className="summary-card"><span className="summary-value">{myScores.length}</span><span className="summary-label">Completed</span></div>
        <div className="summary-card"><span className="summary-value">{myScores.length > 0 ? Math.round(totalScore / myScores.length) : 0}</span><span className="summary-label">Average</span></div>
      </div>
      <h3>History</h3>
      {myScores.length === 0 ? <div className="empty-state"><p>No quizzes completed yet.</p></div> : (
        <div className="scores-list">
          {myScores.map(s => {
            const gw = gameweeks.find(g => g.id === s.gameweek);
            const displayScore = gw?.isDouble ? s.totalScore * 2 : s.totalScore;
            return (
              <div key={s.id} className="score-item">
                <div className="score-gw"><span className="gw-badge">{gw?.name}{gw?.isDouble && ' ×2'}</span><span>{gw?.subject}</span></div>
                <div className="score-details"><span className="score-main">{displayScore} pts</span><span className="score-date">{new Date(s.timestamp).toLocaleDateString()}</span></div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============ TAKE QUIZ ============
const TakeQuizPage = ({ quiz, user, settings, onComplete, onExit }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(quiz.timeLimit);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) { clearInterval(timer); handleSubmit(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentQuestion = quiz.questions[currentIndex];
  const selectAnswer = (i) => setAnswers({ ...answers, [currentQuestion.id]: i });
  const skipQuestion = () => { const a = { ...answers }; delete a[currentQuestion.id]; setAnswers(a); goNext(); };
  const goNext = () => { if (currentIndex < quiz.questions.length - 1) setCurrentIndex(currentIndex + 1); };
  const goPrev = () => { if (currentIndex > 0) setCurrentIndex(currentIndex - 1); };

  const handleSubmit = useCallback(() => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    let correctPoints = 0, wrongCount = 0;
    const results = quiz.questions.map(q => {
      const userAnswer = answers[q.id];
      const isSkipped = userAnswer === undefined;
      const isCorrect = !isSkipped && userAnswer === q.correctAnswer;
      if (isCorrect) correctPoints += q.points;
      else if (!isSkipped) wrongCount++;
      return { question: q, userAnswer, isCorrect, isSkipped };
    });
    const scoreCalc = calculateScore(correctPoints, wrongCount, timeRemaining, settings);
    onComplete({ quiz, results, ...scoreCalc, correctPoints, wrongCount, skippedCount: quiz.questions.length - Object.keys(answers).length, timeUsed: quiz.timeLimit - timeRemaining, gameweek: quiz.gameweek, userId: user?.id, userName: user?.name, university: user?.university });
  }, [answers, timeRemaining, quiz, user, settings, onComplete, isSubmitting]);

  const progress = ((currentIndex + 1) / quiz.questions.length) * 100;
  const isLowTime = timeRemaining <= 60;
  const isBonus = timeRemaining <= 120 && timeRemaining > 0;

  return (
    <div className="page take-quiz-page">
      {showConfirm && (
        <div className="modal-overlay">
          <div className="modal-content confirm-modal">
            <h3>⚠️ Exit Quiz?</h3>
            <p>You can only take this quiz <strong>once</strong>. Progress will be lost.</p>
            <div className="modal-actions"><button className="btn btn-secondary" onClick={() => setShowConfirm(false)}>Continue</button><button className="btn btn-danger" onClick={onExit}>Exit</button></div>
          </div>
        </div>
      )}
      <div className="quiz-topbar">
        <button className="btn btn-text" onClick={() => setShowConfirm(true)}>← Exit</button>
        <h2>{quiz.title}</h2>
        <div className={`timer ${isLowTime ? 'critical' : ''} ${isBonus ? 'bonus' : ''}`}>⏱ {formatTime(timeRemaining)}{isBonus && <span className="bonus-tag">+Bonus</span>}</div>
      </div>
      <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
      <div className="question-area">
        <div className="question-card">
          <div className="question-meta">
            <span>Q{currentIndex + 1}/{quiz.questions.length}</span>
            <span className={`q-points p-${currentQuestion.points}`}>{currentQuestion.points} pts</span>
          </div>
          <h3 className="question-text">{currentQuestion.text}</h3>
          {currentQuestion.image && <img src={currentQuestion.image} alt="Question" className="question-image" />}
          <div className="answer-options">
            {currentQuestion.options.map((opt, i) => (
              <button key={i} className={`option-btn ${answers[currentQuestion.id] === i ? 'selected' : ''}`} onClick={() => selectAnswer(i)}>
                <span className="option-letter">{String.fromCharCode(65 + i)}</span>
                <div className="option-content">
                  {opt.text && <span className="option-text">{opt.text}</span>}
                  {opt.image && <img src={opt.image} alt={`Option ${String.fromCharCode(65 + i)}`} className="option-image" />}
                </div>
              </button>
            ))}
          </div>
          <div className="question-nav">
            <button className="btn btn-secondary" onClick={goPrev} disabled={currentIndex === 0}>← Prev</button>
            <div className="question-dots">{quiz.questions.map((q, i) => <button key={i} className={`dot ${i === currentIndex ? 'current' : ''} ${answers[q.id] !== undefined ? 'answered' : ''}`} onClick={() => setCurrentIndex(i)} />)}</div>
            {currentIndex === quiz.questions.length - 1 ? <button className="btn btn-primary" onClick={handleSubmit}>Submit</button> : <div className="nav-btns"><button className="btn btn-text" onClick={skipQuestion}>Skip</button><button className="btn btn-primary" onClick={goNext}>Next →</button></div>}
          </div>
        </div>
        <div className="quiz-warning">⚠️ Single attempt only • Wrong: -{settings?.wrongPenalty || 3} pts • Skipped: 0 pts</div>
      </div>
    </div>
  );
};

// ============ RESULTS PAGE ============
const ResultsPage = ({ results, settings, onBack }) => {
  const { quiz, totalScore, baseScore, timeBonus, correctPoints, wrongCount, skippedCount, timeUsed } = results;
  const gameweeks = settings?.gameweeks || [];
  const gw = gameweeks.find(g => g.id === quiz.gameweek);
  const finalScore = gw?.isDouble ? totalScore * 2 : totalScore;
  const maxScore = gw?.isDouble ? quiz.totalPoints * 2 : quiz.totalPoints;
  const pct = Math.round((totalScore / quiz.totalPoints) * 100);
  const grade = pct >= 90 ? { l: 'A', c: '#10b981' } : pct >= 80 ? { l: 'B', c: '#6366f1' } : pct >= 70 ? { l: 'C', c: '#a855f7' } : pct >= 60 ? { l: 'D', c: '#f97316' } : { l: 'F', c: '#ef4444' };

  return (
    <div className="page results-page">
      <div className="results-header"><span className="results-badge">{gw?.name}{gw?.isDouble && ' ×2'}</span><h1>Quiz Complete!</h1></div>
      <div className="score-showcase">
        <div className="grade-ring" style={{ borderColor: grade.c }}><span style={{ color: grade.c }}>{grade.l}</span></div>
        <div className="score-info">
          <div className="final-score"><span className="score-num">{finalScore}</span><span className="score-max">/ {maxScore}</span>{gw?.isDouble && <span className="double-tag">×2</span>}</div>
          <div className="score-grid">
            <div className="sg-item"><span>Correct</span><span className="pos">+{correctPoints}</span></div>
            <div className="sg-item"><span>Wrong ({wrongCount})</span><span className="neg">-{wrongCount * (settings?.wrongPenalty || 3)}</span></div>
            <div className="sg-item"><span>Base</span><span>{baseScore}</span></div>
            {timeBonus > 0 && <div className="sg-item bonus"><span>Time Bonus</span><span className="pos">+{timeBonus}</span></div>}
            <div className="sg-item"><span>Skipped</span><span>{skippedCount}</span></div>
            <div className="sg-item"><span>Time</span><span>{formatTime(timeUsed)}</span></div>
          </div>
        </div>
      </div>
      <div className="review-section">
        <h3>Review</h3>
        <div className="review-list">
          {results.results.map((r, i) => (
            <div key={i} className={`review-item ${r.isSkipped ? 'skipped' : r.isCorrect ? 'correct' : 'wrong'}`}>
              <div className="review-status">{r.isSkipped ? '—' : r.isCorrect ? '✓' : '✗'}</div>
              <div className="review-content">
                <p>{r.question.text}</p>
                {r.question.image && <img src={r.question.image} alt="" className="review-img" />}
                {!r.isSkipped && <div className="review-answer">Your answer: {r.question.options[r.userAnswer]?.text || 'Image'}{!r.isCorrect && <span className="correct-ans"> • Correct: {r.question.options[r.question.correctAnswer]?.text || 'Image'}</span>}</div>}
                {r.isSkipped && <span className="skipped-text">Skipped</span>}
              </div>
              <div className="review-pts">{r.isCorrect ? `+${r.question.points}` : r.isSkipped ? '0' : `-${settings?.wrongPenalty || 3}`}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="results-actions"><button className="btn btn-primary btn-lg" onClick={onBack}>Back to League</button></div>
      <div className="no-retry">⚠️ This quiz cannot be retaken.</div>
    </div>
  );
};

// ============ MAIN APP ============
export default function StructuralFantasy() {
  const [page, setPage] = useState('home');
  const [quizzes, setQuizzes] = useState([]);
  const [scores, setScores] = useState([]);
  const [users, setUsers] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [user, setUser] = useState(null);
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [takingQuiz, setTakingQuiz] = useState(null);
  const [quizResults, setQuizResults] = useState(null);
  const [showAuth, setShowAuth] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);

  useEffect(() => {
    initializeAdmins();
    setQuizzes(loadFromStorage(STORAGE_KEYS.quizzes, []));
    setScores(loadFromStorage(STORAGE_KEYS.scores, []));
    setUsers(loadFromStorage(STORAGE_KEYS.users, []));
    setAttempts(loadFromStorage(STORAGE_KEYS.attempts, []));
    setSettings(loadFromStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS));
    setUser(loadFromStorage(STORAGE_KEYS.currentUser, null));
  }, []);

  const navigate = (p) => { setPage(p); setEditingQuiz(null); setTakingQuiz(null); setQuizResults(null); };

  const handleLogin = (email, password, isAdmin) => {
    const hashedPw = hashPassword(password);
    if (isAdmin) {
      const admins = loadFromStorage(STORAGE_KEYS.admins, []);
      const admin = admins.find(a => a.email === email && a.password === hashedPw);
      if (admin) { setUser(admin); saveToStorage(STORAGE_KEYS.currentUser, admin); setShowAuth(null); navigate('admin'); return { success: true }; }
      return { success: false, message: 'Invalid credentials' };
    }
    const found = users.find(u => u.email === email && u.password === hashedPw);
    if (found) { setUser(found); saveToStorage(STORAGE_KEYS.currentUser, found); setShowAuth(null); navigate('league'); return { success: true }; }
    return { success: false, message: 'Invalid email or password' };
  };

  const handleRegister = (data) => {
    if (users.some(u => u.email === data.email)) return { success: false, message: 'Email exists' };
    if (users.some(u => u.studentId === data.studentId)) return { success: false, message: 'Student ID exists' };
    const newUser = { id: generateId(), ...data, password: hashPassword(data.password), role: 'student', verified: false, createdAt: new Date().toISOString() };
    const updated = [...users, newUser];
    setUsers(updated); saveToStorage(STORAGE_KEYS.users, updated);
    setUser(newUser); saveToStorage(STORAGE_KEYS.currentUser, newUser);
    setShowAuth(null); navigate('league');
    return { success: true };
  };

  const handleLogout = () => { setUser(null); localStorage.removeItem(STORAGE_KEYS.currentUser); navigate('home'); };

  const handleSaveSettings = (s) => { setSettings(s); saveToStorage(STORAGE_KEYS.settings, s); };

  const handleSaveQuiz = (quiz) => {
    const idx = quizzes.findIndex(q => q.id === quiz.id);
    const updated = idx >= 0 ? [...quizzes.slice(0, idx), quiz, ...quizzes.slice(idx + 1)] : [...quizzes, quiz];
    setQuizzes(updated); saveToStorage(STORAGE_KEYS.quizzes, updated);
    setEditingQuiz(null); navigate('admin');
  };

  const handleDeleteQuiz = (id) => {
    const updated = quizzes.filter(q => q.id !== id);
    setQuizzes(updated); saveToStorage(STORAGE_KEYS.quizzes, updated);
  };

  const handleTakeQuiz = (quiz) => {
    if (attempts.some(a => a.quizId === quiz.id && a.userId === user?.id)) { alert('Already attempted'); return; }
    setTakingQuiz(quiz); setPage('take');
  };

  const handleQuizComplete = (results) => {
    const newScore = { id: generateId(), quizId: results.quiz.id, gameweek: results.gameweek, userId: results.userId, userName: results.userName, university: results.university, totalScore: results.totalScore, timestamp: new Date().toISOString() };
    const updatedScores = [...scores, newScore]; setScores(updatedScores); saveToStorage(STORAGE_KEYS.scores, updatedScores);
    const newAttempt = { id: generateId(), quizId: results.quiz.id, userId: user?.id, timestamp: new Date().toISOString() };
    const updatedAttempts = [...attempts, newAttempt]; setAttempts(updatedAttempts); saveToStorage(STORAGE_KEYS.attempts, updatedAttempts);
    setQuizResults(results); setTakingQuiz(null); setPage('results');
  };

  const handleVerifyUser = (userId) => {
    const updated = users.map(u => u.id === userId ? { ...u, verified: true } : u);
    setUsers(updated); saveToStorage(STORAGE_KEYS.users, updated);
  };

  return (
    <div className="sf-app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        
        :root{
          --primary:#a855f7;
          --primary-light:#c084fc;
          --secondary:#6366f1;
          --accent:#d946ef;
          --bg-dark:#0f0a1a;
          --bg-card:rgba(139,92,246,.08);
          --bg-card-hover:rgba(139,92,246,.12);
          --border:rgba(139,92,246,.2);
          --border-light:rgba(139,92,246,.1);
          --text:#e2e8f0;
          --text-muted:#94a3b8;
          --text-dim:#64748b;
          --gradient:linear-gradient(135deg,#a855f7,#6366f1,#3b82f6);
          --gradient-accent:linear-gradient(135deg,#d946ef,#a855f7);
        }
        
        .sf-app{font-family:'Space Grotesk',sans-serif;min-height:100vh;background:var(--bg-dark);color:var(--text);line-height:1.6;position:relative;overflow-x:hidden}
        .sf-app::before{content:'';position:fixed;top:0;left:0;right:0;bottom:0;background:radial-gradient(ellipse at top right,rgba(139,92,246,.15) 0%,transparent 50%),radial-gradient(ellipse at bottom left,rgba(217,70,239,.1) 0%,transparent 50%);pointer-events:none;z-index:0}
        
        .header{position:sticky;top:0;z-index:100;border-bottom:1px solid var(--border-light)}
        .header-bg{position:absolute;inset:0;background:rgba(15,10,26,.9);backdrop-filter:blur(20px)}
        .header-content{position:relative;max-width:1400px;margin:0 auto;padding:0 24px;height:70px;display:flex;align-items:center;justify-content:space-between;gap:20px}
        .logo{display:flex;align-items:center;gap:12px;cursor:pointer}
        .logo-svg{width:42px;height:42px}
        .logo-text{display:flex;flex-direction:column}.logo-title{font-weight:700;font-size:15px;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}.logo-season{font-size:10px;color:var(--text-dim);text-transform:uppercase;letter-spacing:.1em}
        .nav{display:flex;gap:4px;flex-wrap:wrap}
        .nav-btn{padding:8px 14px;border:none;background:transparent;color:var(--text-muted);font-size:13px;font-weight:500;border-radius:8px;cursor:pointer;transition:.2s;font-family:inherit}
        .nav-btn:hover{background:var(--bg-card);color:var(--text)}.nav-btn.active{background:rgba(168,85,247,.15);color:var(--primary)}
        .header-actions{display:flex;align-items:center;gap:12px}
        .auth-buttons{display:flex;gap:8px}
        .user-menu{display:flex;align-items:center;gap:12px}
        .user-badge{display:flex;align-items:center;gap:10px;padding:5px 12px 5px 5px;background:var(--bg-card);border-radius:20px;border:1px solid var(--border-light)}
        .user-avatar{width:30px;height:30px;background:var(--gradient);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;color:#fff}
        .user-info{display:flex;flex-direction:column}.user-name{font-size:12px;font-weight:600;color:var(--text)}.user-role{font-size:10px;color:var(--text-dim)}

        .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 20px;border:none;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer;transition:.2s;font-family:inherit}
        .btn-lg{padding:14px 28px;font-size:15px}.btn-sm{padding:6px 12px;font-size:12px}.btn-full{width:100%}
        .btn-primary{background:var(--gradient);color:#fff}.btn-primary:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(168,85,247,.4)}.btn-primary:disabled{opacity:.5;cursor:not-allowed;transform:none}
        .btn-secondary{background:var(--bg-card);color:var(--text);border:1px solid var(--border)}.btn-secondary:hover{background:var(--bg-card-hover);border-color:var(--primary)}
        .btn-text{background:transparent;color:var(--text-muted);padding:6px 10px}.btn-text:hover{color:var(--text)}.btn-text.danger:hover{color:#ef4444}
        .btn-danger{background:rgba(239,68,68,.15);color:#ef4444;border:1px solid rgba(239,68,68,.3)}
        .btn-icon{width:28px;height:28px;padding:0;border:none;background:transparent;color:var(--text-dim);border-radius:6px;cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center}.btn-icon:hover{background:var(--bg-card);color:var(--text)}.btn-icon.delete:hover{background:rgba(239,68,68,.15);color:#ef4444}

        .modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;z-index:1000;padding:20px;backdrop-filter:blur(4px)}
        .modal-content{background:linear-gradient(180deg,rgba(30,20,50,.98) 0%,rgba(15,10,26,.98) 100%);border:1px solid var(--border);border-radius:20px;padding:28px;max-width:500px;width:100%;max-height:90vh;overflow-y:auto;position:relative}
        .modal-close{position:absolute;top:14px;right:14px;background:transparent;border:none;color:var(--text-dim);font-size:22px;cursor:pointer;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:6px}.modal-close:hover{background:var(--bg-card);color:var(--text)}
        .modal-actions{display:flex;gap:10px;margin-top:20px}
        .confirm-modal{max-width:380px;text-align:center}.confirm-modal h3{font-size:18px;margin-bottom:10px;color:#fff}.confirm-modal p{color:var(--text-muted);margin-bottom:20px}
        .user-id-modal{max-width:550px}
        .user-details{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px}
        .detail-row{display:flex;flex-direction:column;gap:3px;padding:10px;background:var(--bg-card);border-radius:8px;border:1px solid var(--border-light)}.detail-row span{font-size:11px;color:var(--text-dim);text-transform:uppercase}.detail-row strong{font-size:13px;color:var(--text)}
        .id-photo-container h3{font-size:13px;color:var(--text-dim);margin-bottom:10px}.id-photo-large{width:100%;border-radius:10px;border:1px solid var(--border)}

        .auth-modal{max-width:460px}.auth-header{text-align:center;margin-bottom:20px}.auth-header .logo-svg{width:60px;height:60px;margin:0 auto 12px}.auth-header h2{font-size:22px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
        .auth-toggle{display:flex;background:var(--bg-card);border-radius:10px;padding:4px;margin-bottom:20px;border:1px solid var(--border-light)}
        .toggle-btn{flex:1;padding:8px;border:none;background:transparent;color:var(--text-muted);font-size:13px;font-weight:500;border-radius:8px;cursor:pointer;font-family:inherit}.toggle-btn.active{background:var(--gradient);color:#fff}
        .auth-error{background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.3);color:#ef4444;padding:10px 14px;border-radius:10px;margin-bottom:16px;font-size:13px}
        .auth-form{display:flex;flex-direction:column;gap:14px}
        .auth-footer{text-align:center;margin-top:20px;padding-top:20px;border-top:1px solid var(--border-light)}.auth-footer p{color:var(--text-dim);margin-bottom:6px;font-size:13px}

        .form-group{display:flex;flex-direction:column;gap:6px}
        .form-group label{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-dim)}
        .form-group input,.form-group select,.form-group textarea{width:100%;padding:12px 14px;background:var(--bg-card);border:1px solid var(--border);border-radius:10px;color:var(--text);font-size:14px;font-family:inherit}
        .form-group input:focus,.form-group select:focus,.form-group textarea:focus{outline:none;border-color:var(--primary);background:rgba(168,85,247,.08)}
        .form-group input::placeholder{color:var(--text-dim)}
        .form-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
        .checkbox-group{flex-direction:row;align-items:center}.checkbox-group label{display:flex;align-items:center;gap:8px;cursor:pointer;text-transform:none;font-size:13px;color:var(--text)}.checkbox-group input[type="checkbox"]{width:18px;height:18px;accent-color:var(--primary)}

        .image-upload{margin-top:4px}.image-upload label{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-dim);margin-bottom:6px;display:block}
        .upload-area{border:2px dashed var(--border);border-radius:10px;padding:24px;cursor:pointer;transition:.2s;text-align:center}.upload-area:hover{border-color:var(--primary);background:rgba(168,85,247,.05)}
        .image-upload.has-image .upload-area{padding:0;border-style:solid}
        .image-upload.small .upload-area{padding:12px}.image-upload.small .placeholder .icon{font-size:20px}.image-upload.small .placeholder span{font-size:11px}
        .placeholder{display:flex;flex-direction:column;align-items:center;gap:6px}.placeholder .icon{font-size:32px}.placeholder span{color:var(--text-muted);font-size:12px}
        .preview{position:relative}.preview img{width:100%;border-radius:8px;display:block;max-height:200px;object-fit:cover}
        .preview-overlay{position:absolute;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;gap:12px;opacity:0;transition:.2s;border-radius:8px}.preview:hover .preview-overlay{opacity:1}
        .preview-overlay span{color:#fff;font-size:12px;font-weight:500}.remove-btn{background:rgba(239,68,68,.8);color:#fff;border:none;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:16px}

        .page{position:relative;z-index:1;max-width:1400px;margin:0 auto;padding:40px 24px}
        .page-header{margin-bottom:32px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px}.page-header h1{font-size:28px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}.page-header p{color:var(--text-dim);font-size:14px}
        .gw-filter select{padding:10px 16px;background:var(--bg-card);border:1px solid var(--border);border-radius:10px;color:var(--text);font-size:14px;font-family:inherit;cursor:pointer}

        .home-page .hero{text-align:center;padding:60px 0 80px;max-width:700px;margin:0 auto}
        .hero-logo{margin-bottom:24px}.hero-logo .logo-svg{width:120px;height:120px}
        .hero-badge{display:inline-block;padding:6px 16px;background:var(--bg-card);color:var(--primary);border-radius:20px;font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;margin-bottom:20px;border:1px solid var(--border)}
        .hero-title{font-size:56px;font-weight:700;line-height:1.1;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:12px}
        .hero-subtitle{font-size:18px;color:var(--text-muted);margin-bottom:12px}
        .hero-desc{font-size:16px;color:var(--text-muted);line-height:1.7;margin-bottom:32px}
        .hero-actions{display:flex;gap:14px;justify-content:center}

        .section-title{font-size:24px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:28px;text-align:center}
        .rules-section,.schedule-section{padding:50px 0}
        .rules-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
        .rule-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:24px;text-align:center;transition:.3s}.rule-card:hover{background:var(--bg-card-hover);transform:translateY(-3px);border-color:var(--border)}
        .rule-icon{font-size:28px;margin-bottom:12px}.rule-card h3{font-size:14px;font-weight:600;color:#fff;margin-bottom:8px}.rule-card p{font-size:13px;color:var(--text-muted)}

        .schedule-table{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;overflow:hidden}
        .schedule-header{display:grid;grid-template-columns:1.5fr 2fr 1.5fr .8fr 1fr;padding:14px 20px;background:rgba(139,92,246,.1);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:var(--text-dim)}
        .schedule-row{display:grid;grid-template-columns:1.5fr 2fr 1.5fr .8fr 1fr;padding:14px 20px;border-top:1px solid var(--border-light);align-items:center;font-size:13px}
        .schedule-row:hover{background:var(--bg-card-hover)}
        .schedule-row.double{background:rgba(168,85,247,.08)}.schedule-row.double .gw-name{color:var(--primary);font-weight:600}
        .double-badge{background:var(--gradient);color:#fff;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;margin-left:8px}
        .gw-status{text-transform:capitalize;font-size:11px;font-weight:600;padding:4px 10px;border-radius:6px}
        .status-upcoming{background:rgba(99,102,241,.15);color:#818cf8}.status-active{background:rgba(16,185,129,.15);color:#10b981}.status-ended{background:rgba(148,163,184,.1);color:var(--text-dim)}

        .leaderboard-grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}
        .leaderboard-section{background:var(--bg-card);border:1px solid var(--border-light);border-radius:16px;padding:24px}
        .leaderboard-section h2{font-size:16px;font-weight:600;margin-bottom:16px;color:#fff}
        .leaderboard-list{display:flex;flex-direction:column;gap:8px;max-height:500px;overflow-y:auto}
        .lb-row{display:flex;align-items:center;gap:12px;padding:10px 14px;background:rgba(139,92,246,.04);border-radius:10px;border:1px solid transparent}
        .lb-row.top-1{background:linear-gradient(135deg,rgba(168,85,247,.2),rgba(99,102,241,.1));border:1px solid rgba(168,85,247,.4)}
        .lb-row.top-2{background:rgba(148,163,184,.08);border:1px solid rgba(148,163,184,.2)}
        .lb-row.top-3{background:rgba(217,70,239,.08);border:1px solid rgba(217,70,239,.2)}
        .lb-rank{width:26px;height:26px;background:var(--bg-card);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:var(--text-muted);flex-shrink:0}
        .lb-row.top-1 .lb-rank{background:var(--gradient);color:#fff}
        .lb-info{flex:1;min-width:0}.lb-name{display:block;font-size:13px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lb-uni{display:block;font-size:11px;color:var(--text-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .lb-score{font-family:'JetBrains Mono',monospace;font-size:14px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
        .empty-lb{text-align:center;padding:40px;color:var(--text-dim)}

        .settings-grid{display:flex;flex-direction:column;gap:24px}
        .settings-section{background:var(--bg-card);border:1px solid var(--border-light);border-radius:16px;padding:24px}
        .settings-section h3{font-size:16px;font-weight:600;margin-bottom:20px;color:#fff}
        .settings-section .section-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}.settings-section .section-header h3{margin-bottom:0}
        .gameweeks-list{display:flex;flex-direction:column;gap:16px}
        .gw-settings-card{background:rgba(139,92,246,.04);border:1px solid var(--border-light);border-radius:12px;padding:16px;transition:.2s}
        .gw-settings-card.is-double{border-color:var(--primary);background:rgba(168,85,247,.08)}
        .gw-card-header{display:flex;align-items:center;gap:10px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border-light)}
        .gw-num{font-size:12px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
        .gw-name-input{flex:1;padding:6px 10px;background:transparent;border:1px solid var(--border);border-radius:6px;color:#fff;font-size:14px;font-weight:600;font-family:inherit}
        .double-tag{background:var(--gradient);color:#fff;padding:3px 8px;border-radius:4px;font-size:10px;font-weight:700}
        .gw-card-body{display:flex;flex-direction:column;gap:12px}
        .datetime-row{display:grid;grid-template-columns:1fr 1fr;gap:14px}
        .datetime-group label{font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-dim);margin-bottom:6px;display:block}
        .datetime-inputs{display:flex;gap:8px}.datetime-inputs input{flex:1;padding:10px;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;color:var(--text);font-family:inherit;font-size:13px}
        .gw-status{font-size:12px;color:var(--text-dim);margin-top:4px}
        .settings-actions{margin-top:24px;display:flex;justify-content:flex-end}

        .stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:32px}
        .stat-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:20px;display:flex;align-items:center;gap:14px}
        .stat-icon{font-size:28px}
        .stat-content{display:flex;flex-direction:column}.stat-value{font-size:24px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-family:'JetBrains Mono',monospace}.stat-label{font-size:12px;color:var(--text-dim)}
        .admin-section{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:20px}
        .admin-section h3{font-size:15px;font-weight:600;margin-bottom:14px;color:#fff}
        .quiz-table{display:flex;flex-direction:column;gap:8px}
        .quiz-row{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:rgba(139,92,246,.04);border-radius:10px;border:1px solid var(--border-light)}
        .quiz-info strong{display:block;font-size:14px;color:var(--text)}.quiz-info span{font-size:12px;color:var(--text-dim)}
        .quiz-actions{display:flex;gap:8px}
        .empty-table{text-align:center;padding:30px;color:var(--text-dim)}

        .users-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
        .user-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:20px}
        .user-card-header{display:flex;align-items:center;gap:12px;margin-bottom:16px}.avatar-lg{width:44px;height:44px;background:var(--gradient);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:600;color:#fff;flex-shrink:0}
        .user-card-header div{min-width:0}.user-card-header strong{display:block;font-size:14px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.user-card-header span{font-size:12px;color:var(--text-dim);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .user-card-body{display:flex;flex-direction:column;gap:8px;margin-bottom:16px}
        .user-detail{display:flex;justify-content:space-between;font-size:12px}.user-detail span{color:var(--text-dim)}.user-detail strong{color:var(--text)}
        .status-badge{padding:3px 8px;border-radius:5px;font-size:10px;font-weight:600;text-transform:uppercase}.status-badge.verified{background:rgba(16,185,129,.15);color:#10b981}.status-badge.pending{background:rgba(168,85,247,.15);color:var(--primary)}

        .create-layout{display:grid;grid-template-columns:280px 1fr;gap:28px;align-items:start}
        .quiz-settings{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:20px;position:sticky;top:90px}
        .quiz-settings h3{font-size:15px;font-weight:600;margin-bottom:20px;padding-bottom:14px;border-bottom:1px solid var(--border-light);color:#fff}
        .quiz-stats{display:flex;gap:12px;padding:16px 0;border-top:1px solid var(--border-light);border-bottom:1px solid var(--border-light);margin:16px 0}
        .stat{text-align:center;flex:1}.stat .stat-value{font-size:20px}
        .scoring-info h4{font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-dim);margin-bottom:10px}
        .scoring-info ul{list-style:none;font-size:12px;color:var(--text-muted)}.scoring-info li{padding:4px 0}.scoring-info strong{color:var(--text)}
        .section-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}.section-header h3{font-size:16px;font-weight:600;color:#fff}
        .empty-state{text-align:center;padding:50px 30px;background:var(--bg-card);border:1px dashed var(--border);border-radius:14px}.empty-icon{font-size:40px;margin-bottom:12px}.empty-state p{color:var(--text-dim)}
        .questions-list{display:flex;flex-direction:column;gap:14px}
        .question-editor{background:var(--bg-card);border:1px solid var(--border-light);border-radius:12px;padding:18px}
        .q-header{display:flex;align-items:center;gap:10px;margin-bottom:14px}
        .q-number{font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-size:13px}
        .q-points-select{padding:5px 10px;background:var(--bg-card);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:11px;font-family:inherit;cursor:pointer}
        .q-content{margin-bottom:14px}
        .q-text-section{display:flex;gap:14px;align-items:flex-start}
        .q-text{flex:1;padding:12px;background:rgba(139,92,246,.04);border:1px solid var(--border);border-radius:10px;color:var(--text);font-size:14px;font-family:inherit;resize:vertical;min-height:60px}.q-text:focus{outline:none;border-color:var(--primary)}
        .q-text-section .image-upload{width:120px;flex-shrink:0}
        .options-label{font-size:11px;font-weight:600;text-transform:uppercase;color:var(--text-dim);margin-bottom:10px;display:block}
        .q-options{display:flex;flex-direction:column;gap:10px}
        .option-row-enhanced{display:flex;align-items:flex-start;gap:10px}
        .correct-marker{width:34px;height:34px;border:2px solid var(--border);background:transparent;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;color:var(--text-dim);transition:.2s;flex-shrink:0;font-family:inherit;margin-top:4px}.correct-marker:hover{border-color:#10b981}.correct-marker.active{border-color:#10b981;background:#10b981;color:#fff}
        .option-content{flex:1;display:flex;gap:10px;align-items:flex-start}.option-content input{flex:1;padding:10px 12px;background:rgba(139,92,246,.04);border:1px solid var(--border);border-radius:8px;color:var(--text);font-size:13px;font-family:inherit}.option-content input:focus{outline:none;border-color:var(--primary)}
        .option-content .image-upload{width:80px;flex-shrink:0}.option-content .image-upload .upload-area{padding:8px}.option-content .placeholder .icon{font-size:16px}.option-content .placeholder span{font-size:10px}
        .form-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:28px;padding-top:20px;border-top:1px solid var(--border-light)}

        .gameweek-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
        .gw-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:18px;transition:.2s}
        .gw-card:hover{background:var(--bg-card-hover)}
        .gw-card.double{border-color:var(--primary);background:rgba(168,85,247,.08)}
        .gw-card.active{border-color:#10b981}
        .gw-card-header{display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap}
        .gw-badge{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-dim)}
        .status-indicator{font-size:9px;font-weight:600;text-transform:uppercase;padding:3px 8px;border-radius:4px;margin-left:auto}
        .status-indicator.upcoming{background:rgba(99,102,241,.15);color:#818cf8}.status-indicator.active{background:rgba(16,185,129,.15);color:#10b981}.status-indicator.ended{background:rgba(148,163,184,.1);color:var(--text-dim)}
        .gw-card h3{font-size:14px;font-weight:600;color:var(--text);margin-bottom:6px}
        .gw-meta{display:flex;gap:14px;font-size:12px;color:var(--text-dim);margin-bottom:14px}
        .gw-score{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:rgba(16,185,129,.1);border-radius:8px;border:1px solid rgba(16,185,129,.2)}.gw-score span{font-size:11px;color:#10b981}.gw-score strong{font-size:18px;font-weight:700;color:#10b981;font-family:'JetBrains Mono',monospace}
        .gw-attempted{text-align:center;padding:10px;background:rgba(239,68,68,.1);border-radius:8px;color:#ef4444;font-size:12px}
        .gw-upcoming,.gw-ended{text-align:center;padding:10px;background:var(--bg-card);border-radius:8px;color:var(--text-dim);font-size:12px;border:1px solid var(--border-light)}

        .results-summary{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-bottom:32px}
        .summary-card{background:var(--bg-card);border:1px solid var(--border-light);border-radius:14px;padding:20px;text-align:center}
        .summary-value{display:block;font-size:32px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-family:'JetBrains Mono',monospace}
        .summary-label{font-size:12px;color:var(--text-dim)}
        .scores-list{display:flex;flex-direction:column;gap:10px}
        .score-item{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;background:var(--bg-card);border:1px solid var(--border-light);border-radius:12px}
        .score-gw{display:flex;flex-direction:column;gap:3px}.score-gw .gw-badge{font-size:11px;background:rgba(168,85,247,.15);color:var(--primary);padding:3px 8px;border-radius:5px;display:inline-block}.score-gw span{font-size:12px;color:var(--text-dim)}
        .score-details{text-align:right}.score-main{display:block;font-size:18px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}.score-date{font-size:11px;color:var(--text-dim)}

        .take-quiz-page{max-width:750px}
        .quiz-topbar{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;gap:12px;flex-wrap:wrap}.quiz-topbar h2{font-size:16px;font-weight:600;color:#fff;flex:1;text-align:center}
        .timer{display:flex;align-items:center;gap:6px;padding:8px 14px;background:var(--bg-card);border-radius:8px;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;color:var(--text);border:1px solid var(--border)}
        .timer.critical{background:rgba(239,68,68,.15);color:#ef4444;border-color:rgba(239,68,68,.3);animation:pulse 1s infinite}
        .timer.bonus{background:rgba(16,185,129,.15);color:#10b981;border-color:rgba(16,185,129,.3)}
        .bonus-tag{font-size:10px;margin-left:4px}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.7}}
        .progress-track{height:5px;background:var(--bg-card);border-radius:3px;margin-bottom:28px;overflow:hidden}.progress-fill{height:100%;background:var(--gradient);border-radius:3px;transition:width .3s}
        .question-area{max-width:650px;margin:0 auto}
        .question-card{background:var(--bg-card);border:1px solid var(--border);border-radius:18px;padding:30px}
        .question-meta{display:flex;justify-content:space-between;margin-bottom:20px;font-size:12px;color:var(--text-dim)}
        .q-points{font-weight:600;padding:4px 10px;border-radius:6px}.q-points.p-5{background:rgba(16,185,129,.15);color:#10b981}.q-points.p-10{background:rgba(168,85,247,.15);color:var(--primary)}.q-points.p-15{background:rgba(239,68,68,.15);color:#ef4444}
        .question-text{font-size:20px;font-weight:600;line-height:1.5;color:#fff;margin-bottom:20px}
        .question-image{max-width:100%;border-radius:10px;margin-bottom:20px}
        .answer-options{display:flex;flex-direction:column;gap:10px;margin-bottom:28px}
        .option-btn{display:flex;align-items:flex-start;gap:14px;padding:14px 18px;background:rgba(139,92,246,.04);border:2px solid var(--border);border-radius:12px;cursor:pointer;transition:.2s;font-family:inherit;text-align:left}.option-btn:hover{background:var(--bg-card-hover);border-color:var(--primary)}.option-btn.selected{background:rgba(168,85,247,.15);border-color:var(--primary)}
        .option-letter{width:32px;height:32px;background:var(--bg-card);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:var(--text-muted);flex-shrink:0;border:1px solid var(--border)}.option-btn.selected .option-letter{background:var(--gradient);color:#fff;border:none}
        .option-content{flex:1;display:flex;flex-direction:column;gap:8px}
        .option-text{font-size:15px;color:var(--text)}
        .option-image{max-width:100%;max-height:150px;border-radius:8px;object-fit:contain}
        .question-nav{display:flex;align-items:center;justify-content:space-between;gap:14px}
        .question-dots{display:flex;gap:5px;flex-wrap:wrap;justify-content:center}
        .dot{width:10px;height:10px;border:none;background:var(--border);border-radius:50%;cursor:pointer;transition:.2s;padding:0}.dot.current{background:var(--primary);transform:scale(1.3)}.dot.answered{background:var(--secondary)}
        .nav-btns{display:flex;gap:8px}
        .quiz-warning{margin-top:20px;padding:14px 18px;background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.2);border-radius:10px;font-size:12px;color:#ef4444;text-align:center}

        .results-page{max-width:750px}
        .results-header{text-align:center;margin-bottom:32px}.results-badge{display:inline-block;padding:5px 14px;background:rgba(168,85,247,.15);color:var(--primary);border-radius:16px;font-size:11px;font-weight:600;margin-bottom:14px;border:1px solid var(--border)}.results-header h1{font-size:32px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
        .score-showcase{display:flex;align-items:center;gap:32px;padding:32px;background:var(--bg-card);border:1px solid var(--border);border-radius:18px;margin-bottom:32px}
        .grade-ring{width:120px;height:120px;border:5px solid;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0}.grade-ring span{font-size:56px;font-weight:700}
        .score-info{flex:1}
        .final-score{display:flex;align-items:baseline;gap:6px;margin-bottom:16px;flex-wrap:wrap}.score-num{font-size:48px;font-weight:700;background:var(--gradient);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-family:'JetBrains Mono',monospace}.score-max{font-size:20px;color:var(--text-dim)}
        .score-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
        .sg-item{display:flex;justify-content:space-between;padding:8px 12px;background:rgba(139,92,246,.04);border-radius:6px;font-size:12px;border:1px solid var(--border-light)}.sg-item span:first-child{color:var(--text-dim)}.sg-item span:last-child{font-weight:600;color:var(--text);font-family:'JetBrains Mono',monospace}
        .sg-item .pos{color:#10b981}.sg-item .neg{color:#ef4444}
        .sg-item.bonus{background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.2)}
        .review-section{margin-bottom:32px}.review-section h3{font-size:16px;font-weight:600;color:#fff;margin-bottom:16px}
        .review-list{display:flex;flex-direction:column;gap:10px}
        .review-item{display:flex;align-items:flex-start;gap:14px;padding:16px;background:var(--bg-card);border:1px solid var(--border-light);border-radius:12px}
        .review-item.correct{border-color:rgba(16,185,129,.3);background:rgba(16,185,129,.04)}
        .review-item.wrong{border-color:rgba(239,68,68,.3);background:rgba(239,68,68,.04)}
        .review-item.skipped{border-color:var(--border)}
        .review-status{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;flex-shrink:0}
        .review-item.correct .review-status{background:rgba(16,185,129,.2);color:#10b981}
        .review-item.wrong .review-status{background:rgba(239,68,68,.2);color:#ef4444}
        .review-item.skipped .review-status{background:var(--bg-card);color:var(--text-dim)}
        .review-content{flex:1;min-width:0}.review-content p{font-size:14px;color:var(--text);margin-bottom:6px}
        .review-img{max-width:150px;border-radius:6px;margin-bottom:6px}
        .review-answer{font-size:12px;color:var(--text-muted)}.correct-ans{color:#10b981}
        .skipped-text{font-size:12px;color:var(--text-dim);font-style:italic}
        .review-pts{font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:600;white-space:nowrap}
        .review-item.correct .review-pts{color:#10b981}.review-item.wrong .review-pts{color:#ef4444}.review-item.skipped .review-pts{color:var(--text-dim)}
        .results-actions{display:flex;gap:14px;justify-content:center;margin-bottom:20px}
        .no-retry{text-align:center;padding:14px;background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.2);border-radius:10px;color:#ef4444;font-size:13px}

        @media(max-width:1024px){.leaderboard-grid,.create-layout{grid-template-columns:1fr}.quiz-settings{position:static}.stats-grid{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:768px){.header-content{flex-wrap:wrap;height:auto;padding:12px 16px;gap:10px}.nav{order:3;width:100%;justify-content:center;flex-wrap:wrap}.hero-title{font-size:38px}.rules-grid{grid-template-columns:1fr}.form-row,.datetime-row{grid-template-columns:1fr}.schedule-header,.schedule-row{grid-template-columns:1fr 1fr;gap:6px;font-size:11px}.score-showcase{flex-direction:column;text-align:center}.score-grid,.results-summary{grid-template-columns:1fr}.q-text-section{flex-direction:column}.q-text-section .image-upload{width:100%}}
      `}</style>

      <Header currentPage={page} onNavigate={navigate} user={user} onLogout={handleLogout} onShowAuth={setShowAuth} settings={settings} />
      
      {showAuth && <AuthModal mode={showAuth} onClose={() => setShowAuth(null)} onLogin={handleLogin} onRegister={handleRegister} />}
      {viewingUser && <UserIdModal user={viewingUser} onClose={() => setViewingUser(null)} onVerify={handleVerifyUser} />}

      {page === 'home' && <HomePage user={user} onShowAuth={setShowAuth} settings={settings} />}
      {page === 'leaderboard' && <LeaderboardPage scores={scores} users={users} settings={settings} />}
      {page === 'admin' && user?.role === 'admin' && <AdminDashboard quizzes={quizzes} users={users} scores={scores} attempts={attempts} onEditQuiz={(q) => { setEditingQuiz(q); navigate('create'); }} onDeleteQuiz={handleDeleteQuiz} />}
      {page === 'create' && user?.role === 'admin' && <CreatePage onSave={handleSaveQuiz} editQuiz={editingQuiz} onCancelEdit={() => { setEditingQuiz(null); navigate('admin'); }} settings={settings} />}
      {page === 'settings' && user?.role === 'admin' && <SettingsPage settings={settings} onSave={handleSaveSettings} />}
      {page === 'manage-users' && user?.role === 'admin' && <ManageUsersPage users={users} onViewUser={setViewingUser} />}
      {page === 'league' && user?.role !== 'admin' && <LeaguePage user={user} scores={scores} quizzes={quizzes} attempts={attempts} settings={settings} onTakeQuiz={handleTakeQuiz} />}
      {page === 'my-results' && user?.role !== 'admin' && <MyResultsPage user={user} scores={scores} settings={settings} />}
      {page === 'take' && takingQuiz && <TakeQuizPage quiz={takingQuiz} user={user} settings={settings} onComplete={handleQuizComplete} onExit={() => navigate('league')} />}
      {page === 'results' && quizResults && <ResultsPage results={quizResults} settings={settings} onBack={() => navigate('league')} />}
    </div>
  );
}
