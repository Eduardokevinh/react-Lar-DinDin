import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, addDoc, query, onSnapshot, 
  doc, updateDoc, setDoc, serverTimestamp 
} from 'firebase/firestore';
import { 
  getAuth, signInAnonymously, onAuthStateChanged 
} from 'firebase/auth';
import { 
  CheckCircle, XCircle, User, 
  Sparkles, BookOpen, Lock, Settings, Upload, LogOut, Square, CheckSquare, Calendar, Clock 
} from 'lucide-react';

// --- SUAS CONFIGURAÇÕES ---
const GEMINI_API_KEY = "AIzaSyClW_-6B428BExPQ7HzGYxSdw00qkqEGBI"; 

const firebaseConfig = {
  apiKey: "AIzaSyAcvODCwI6EohMoQ7nwe-k_ZPGEwWjE7Ro",
  authDomain: "lar-dindin.firebaseapp.com",
  projectId: "lar-dindin",
  storageBucket: "lar-dindin.firebasestorage.app",
  messagingSenderId: "899622457188",
  appId: "1:899622457188:web:f327b57749cc1aaf24f471"
};

// --- INICIALIZAÇÃO ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = "lardindin-public"; 
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${GEMINI_API_KEY}`;

// --- DADOS ---
const DEFAULT_USERS = [
  { id: 'kid1', name: 'Alice', age: 9, ceiling: 10.00, avatar: '👧🏻', role: 'kid' },
  { id: 'kid2', name: 'Pietra', age: 9, ceiling: 10.00, avatar: '👧🏼', role: 'kid' },
  { id: 'kid3', name: 'Marcella', age: 5, ceiling: 5.00, avatar: '👶🏻', role: 'kid' },
  { id: 'parent', name: 'Pais', age: 40, ceiling: 0, avatar: '👨‍👩‍👧‍👧', role: 'admin' }
];

const TASKS_9YO = [
  { id: 'bed', label: 'Arrumar Cama', value: 0.10, icon: '🛏️' },
  { id: 'toys', label: 'Organizar Brinquedos', value: 0.15, icon: '🧸' },
  { id: 'clothes', label: 'Recolher Roupas', value: 0.25, icon: '👕' },
  { id: 'dishes_wash', label: 'Lavar Pratos', value: 0.40, icon: '🥣' },
  { id: 'sweep', label: 'Varrer Casa', value: 0.50, icon: '🧹' },
  { id: 'dishes_full', label: 'Lavar e Guardar Pratos', value: 0.80, icon: '🍽️' },
];

const TASKS_5YO = [
  { id: 'bed_5', label: 'Organizar Cama', value: 0.10, icon: '🛏️' },
  { id: 'water', label: 'Encher Garrafas', value: 0.15, icon: '💧' },
  { id: 'living', label: 'Organizar Sala', value: 0.45, icon: '🛋️' },
];

// --- UTILITÁRIOS ---
const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

const compressImage = (file) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const elem = document.createElement('canvas');
        const width = 150; 
        const scaleFactor = width / img.width;
        elem.width = width;
        elem.height = img.height * scaleFactor;
        const ctx = elem.getContext('2d');
        ctx.drawImage(img, 0, 0, width, elem.height);
        resolve(elem.toDataURL(file.type));
      };
    };
  });
};

const getDateInfo = () => {
  const now = new Date();
  const options = { weekday: 'long', day: '2-digit', month: 'long' };
  const dateString = now.toLocaleDateString('pt-BR', options);
  const currentDay = now.getDay();
  const daysToSunday = currentDay === 0 ? 0 : 7 - currentDay;
  
  let countdownString = "";
  if (daysToSunday === 0) countdownString = "Hoje é dia de mesada! 🎉";
  else if (daysToSunday === 1) countdownString = "(falta 1 dia para a mesada)";
  else countdownString = `(faltam ${daysToSunday} dias para a mesada)`;

  const formattedDate = dateString.charAt(0).toUpperCase() + dateString.slice(1);
  return { formattedDate, countdownString };
};

export default function App() {
  const [user, setUser] = useState(null);
  const [appUsers, setAppUsers] = useState(DEFAULT_USERS);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('tasks');
  const [logs, setLogs] = useState([]);
  
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [editProfileMode, setEditProfileMode] = useState(false);
  const [justChecked, setJustChecked] = useState({});

  const [aiFeedback, setAiFeedback] = useState({});
  const [loadingAi, setLoadingAi] = useState({});
  const [missionText, setMissionText] = useState(null);
  const [loadingMission, setLoadingMission] = useState(false);
  const [stories, setStories] = useState({});
  const [loadingStory, setLoadingStory] = useState({});

  const { formattedDate, countdownString } = getDateInfo();

  useEffect(() => {
    if (auth) {
      const signInPromise = signInAnonymously(auth);
      if (signInPromise && signInPromise.catch) {
        signInPromise.catch((error) => console.error("Erro auth:", error));
      }
      const unsubscribe = onAuthStateChanged(auth, setUser);
      return () => {
        if (typeof unsubscribe === 'function') {
          unsubscribe();
        }
      };
    }
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'user_profiles'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const profiles = {};
      snapshot.forEach(doc => { profiles[doc.id] = doc.data(); });
      const updatedUsers = DEFAULT_USERS.map(u => ({ ...u, ...(profiles[u.id] || {}) }));
      setAppUsers(updatedUsers);
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user || !db) return;
    const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'task_logs'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      data.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
      setLogs(data);
    });
    return () => unsubscribe();
  }, [user]);

  const handleUserSelect = (selectedUser) => {
    if (selectedUser.role === 'admin') {
      setPinModalOpen(true);
      setPinInput('');
      setPinError(false);
    } else {
      setCurrentUser(selectedUser);
    }
  };

  const verifyPin = () => {
    if (pinInput === '1610') { 
      setCurrentUser(DEFAULT_USERS.find(u => u.role === 'admin'));
      setPinModalOpen(false);
    } else {
      setPinError(true);
      setPinInput('');
    }
  };

  const handleUpdateProfile = async (file) => {
    if (!file || !currentUser || !db) return;
    try {
      const base64 = await compressImage(file);
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'user_profiles', currentUser.id), {
        avatar: base64, name: currentUser.name, updatedAt: serverTimestamp()
      }, { merge: true });
      alert("Foto de perfil atualizada!");
    } catch (e) {
      console.error(e);
      alert("Erro ao salvar foto.");
    }
  };

  const callGemini = async (prompt) => {
    try {
      const response = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const data = await response.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || "Erro na IA.";
    } catch (error) { return "Erro de conexão."; }
  };

  const generateParentFeedback = async (kidId, stats, currentTotal, ceiling) => {
    setLoadingAi(prev => ({ ...prev, [kidId]: true }));
    const kidName = appUsers.find(u => u.id === kidId)?.name;
    const prompt = `Coach parental. Criança: ${kidName}. Ganho: ${formatCurrency(currentTotal)}/${formatCurrency(ceiling)}. Moda: ${stats.mode}. Feedback curto (2 frases) e motivador em PT-BR com emojis.`;
    const text = await callGemini(prompt);
    setAiFeedback(prev => ({ ...prev, [kidId]: text }));
    setLoadingAi(prev => ({ ...prev, [kidId]: false }));
  };

  const generateEpicMission = async (taskLabel) => {
    setLoadingMission(true);
    const prompt = `Transforme a tarefa doméstica "${taskLabel}" em missão épica RPG para criança. Máx 15 palavras. Emojis.`;
    const text = await callGemini(prompt);
    setMissionText({ task: taskLabel, text });
    setLoadingMission(false);
  };

  const generateBedtimeStory = async (kidId) => {
    setLoadingStory(prev => ({ ...prev, [kidId]: true }));
    const kidName = appUsers.find(u => u.id === kidId)?.name;
    const today = new Date().toDateString();
    const todayTasks = logs
      .filter(l => l.userId === kidId && l.status === 'approved')
      .filter(l => l.timestamp && new Date(l.timestamp.seconds * 1000).toDateString() === today)
      .map(l => l.taskLabel);

    if (todayTasks.length === 0) {
      setStories(prev => ({ ...prev, [kidId]: "Complete tarefas hoje para desbloquear a história!" }));
      setLoadingStory(prev => ({ ...prev, [kidId]: false }));
      return;
    }
    const prompt = `Micro-história de ninar (40 palavras) onde ${kidName} é heroína e venceu: ${todayTasks.join(', ')}. Fantasia engraçada.`;
    const text = await callGemini(prompt);
    setStories(prev => ({ ...prev, [kidId]: text }));
    setLoadingStory(prev => ({ ...prev, [kidId]: false }));
  };

  const handleAddTask = async (task, kidId) => {
    setJustChecked(prev => ({...prev, [task.id]: true}));
    if (!db) return;
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'task_logs'), {
      userId: kidId, taskId: task.id, taskLabel: task.label, value: task.value,
      status: 'pending', timestamp: serverTimestamp(), weekId: getCurrentWeekId()
    });
    setMissionText(null);
  };

  const handleModeration = async (logId, status) => {
    if (!db) return;
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'task_logs', logId), { status });
  };

  const getCurrentWeekId = () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const week = Math.ceil((((now - start) / 86400000) + start.getDay() + 1) / 7);
    return `${now.getFullYear()}-W${week}`;
  };

  const isTaskDoneToday = (taskId, kidId) => {
    const today = new Date().toDateString();
    return logs.some(l => 
      l.userId === kidId && l.taskId === taskId && l.timestamp && 
      new Date(l.timestamp.seconds * 1000).toDateString() === today &&
      (l.status === 'pending' || l.status === 'approved')
    );
  };

  const calculateStats = (kidId) => {
    const kidLogs = logs.filter(l => l.userId === kidId && l.status === 'approved');
    if (!kidLogs.length) return { mean: 0, median: 0, mode: '-' };
    const values = kidLogs.map(l => l.value).sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    const mid = Math.floor(values.length / 2);
    const median = values.length % 2 === 0 ? (values[mid - 1] + values[mid]) / 2 : values[mid];
    const freq = {}; let maxFreq = 0; let mode = '';
    kidLogs.forEach(l => {
      freq[l.taskLabel] = (freq[l.taskLabel] || 0) + 1;
      if (freq[l.taskLabel] > maxFreq) { maxFreq = freq[l.taskLabel]; mode = l.taskLabel; }
    });
    return { mean, median, mode };
  };

  if (!user) return <div className="h-screen flex items-center justify-center text-indigo-600 animate-pulse">Carregando LarDinDin...</div>;

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-500 to-purple-600 p-6 flex flex-col items-center justify-center">
        <h1 className="text-3xl font-bold text-white mb-2 drop-shadow-md">LarDinDin 🏠</h1>
        <div className="mb-6 bg-white/20 backdrop-blur-sm text-white px-4 py-1.5 rounded-full text-sm font-medium border border-white/30 text-center shadow-lg">
           📅 {formattedDate}
        </div>
        <div className="bg-white/95 backdrop-blur p-6 rounded-2xl shadow-2xl w-full max-w-md">
          <p className="text-gray-600 text-center mb-6 font-medium">Quem está usando agora?</p>
          <div className="grid grid-cols-2 gap-4">
            {appUsers.map(u => (
              <button key={u.id} onClick={() => handleUserSelect(u)} className="flex flex-col items-center p-4 bg-gray-50 hover:bg-indigo-50 rounded-xl border-2 border-transparent hover:border-indigo-300 transition-all active:scale-95 group">
                <div className="w-16 h-16 rounded-full overflow-hidden mb-2 bg-gray-200 flex items-center justify-center text-3xl shadow-sm group-hover:shadow-md transition-shadow">
                  {u.avatar.startsWith('data:') ? <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" /> : <span>{u.avatar}</span>}
                </div>
                <span className="font-bold text-gray-800 text-sm">{u.name}</span>
                {u.role === 'admin' && <Lock size={12} className="mt-1 text-gray-400" />}
              </button>
            ))}
          </div>
        </div>
        {pinModalOpen && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 w-full max-w-xs shadow-2xl animate-in zoom-in-95">
              <h3 className="text-center font-bold text-gray-800 mb-4">Senha dos Pais 🔒</h3>
              <div className="flex justify-center gap-2 mb-4">
                {[0, 1, 2, 3].map(i => (<div key={i} className={`w-4 h-4 rounded-full ${pinInput.length > i ? 'bg-indigo-600' : 'bg-gray-200'}`} />))}
              </div>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (<button key={n} onClick={() => setPinInput(p => (p + n).slice(0, 4))} className="p-3 bg-gray-100 rounded-lg font-bold text-xl hover:bg-gray-200">{n}</button>))}
                <button onClick={() => setPinModalOpen(false)} className="p-3 bg-red-50 text-red-500 rounded-lg font-bold text-sm">X</button>
                <button key={0} onClick={() => setPinInput(p => (p + 0).slice(0, 4))} className="p-3 bg-gray-100 rounded-lg font-bold text-xl hover:bg-gray-200">0</button>
                <button onClick={verifyPin} className="p-3 bg-indigo-600 text-white rounded-lg font-bold text-sm">OK</button>
              </div>
              {pinError && <p className="text-red-500 text-center text-xs font-bold animate-pulse">Senha Incorreta!</p>}
            </div>
          </div>
        )}
      </div>
    );
  }

  const isParent = currentUser.role === 'admin';
  const availableTasks = currentUser.age === 5 ? TASKS_5YO : TASKS_9YO;
  const userLogs = logs.filter(l => l.userId === currentUser.id && l.status === 'approved');
  const currentWeekLogs = userLogs.filter(l => l.weekId === getCurrentWeekId());
  const totalEarnedWeek = currentWeekLogs.reduce((acc, curr) => acc + curr.value, 0);
  const ceiling = currentUser.ceiling;
  const isOverCeiling = totalEarnedWeek > ceiling;
  const bankedAmount = isOverCeiling ? totalEarnedWeek - ceiling : 0;
  const displayCurrent = isOverCeiling ? ceiling : totalEarnedWeek;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10 px-4 py-3 shadow-sm">
        <div className="max-w-2xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 border border-gray-200">
              {currentUser.avatar.startsWith('data:') ? <img src={currentUser.avatar} alt="Perfil" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xl">{currentUser.avatar}</div>}
            </div>
            <div>
              <h1 className="font-bold text-gray-800 leading-none">{currentUser.name}</h1>
              {!isParent && <span className="text-xs text-indigo-600 font-medium">{formatCurrency(displayCurrent)} / {formatCurrency(ceiling)}</span>}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setEditProfileMode(!editProfileMode)} className={`p-2 rounded-full transition-colors ${editProfileMode ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-600'}`}><Settings size={20} /></button>
            <button onClick={() => setCurrentUser(null)} className="p-2 bg-red-50 text-red-500 rounded-full hover:bg-red-100"><LogOut size={20} /></button>
          </div>
        </div>
      </header>
      <div className="bg-indigo-50 border-b border-indigo-100 px-4 py-2 text-center">
         <div className="max-w-2xl mx-auto flex flex-col sm:flex-row justify-center items-center gap-1 sm:gap-4 text-xs sm:text-sm">
           <span className="font-bold text-indigo-800 flex items-center gap-1"><Calendar size={14} /> {formattedDate}</span>
           <span className="text-indigo-600 font-medium bg-white px-2 py-0.5 rounded-full shadow-sm border border-indigo-100">{countdownString}</span>
         </div>
      </div>
      {editProfileMode && (
        <div className="bg-indigo-50 border-b border-indigo-100 p-4 animate-in slide-in-from-top-2">
          <div className="max-w-2xl mx-auto text-center">
            <h3 className="font-bold text-indigo-800 mb-2">Editar Perfil</h3>
            <p className="text-xs text-indigo-600 mb-4">Exporte uma foto da sua galeria para usar como avatar.</p>
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-white text-indigo-600 rounded-lg shadow-sm border border-indigo-200 cursor-pointer hover:bg-indigo-50 font-bold text-sm">
              <Upload size={16} /> Escolher Nova Foto
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpdateProfile(e.target.files[0])} />
            </label>
          </div>
        </div>
      )}
      <main className="flex-1 p-4 max-w-2xl mx-auto w-full pb-20">
        {!isParent && (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-5 rounded-2xl shadow-lg text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10"><User size={100} /></div>
              <div className="relative z-10">
                <div className="flex justify-between items-end mb-2">
                  <span className="text-indigo-100 text-xs font-bold uppercase tracking-wider">Meta Semanal</span>
                  <span className="font-bold">{Math.min((totalEarnedWeek/ceiling)*100, 100).toFixed(0)}%</span>
                </div>
                <div className="w-full bg-black/20 rounded-full h-3 mb-4">
                  <div className="h-full bg-white/90 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(255,255,255,0.5)]" style={{ width: `${Math.min((totalEarnedWeek/ceiling)*100, 100)}%` }}></div>
                </div>
                <div className="flex items-end gap-1">
                  <span className="text-3xl font-bold">{formatCurrency(displayCurrent)}</span>
                  <span className="text-indigo-200 text-sm mb-1">ganhos</span>
                </div>
                {bankedAmount > 0 && (
                  <div className="mt-3 bg-white/20 backdrop-blur-sm p-2 rounded-lg text-center border border-white/30">
                    <p className="text-xs font-bold text-green-300">SALDO EXTRA 💰</p>
                    <p className="font-bold text-lg">+{formatCurrency(bankedAmount)}</p>
                  </div>
                )}
              </div>
            </div>
            {missionText && (
              <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl relative animate-in fade-in zoom-in-95 shadow-sm">
                <button onClick={() => setMissionText(null)} className="absolute top-2 right-2 text-yellow-400 hover:text-yellow-600"><XCircle size={16} /></button>
                <div className="flex gap-3">
                  <div className="bg-white p-2 rounded-full h-fit shadow-sm"><Sparkles className="w-5 h-5 text-yellow-500" /></div>
                  <div>
                    <p className="text-[10px] font-bold text-yellow-600 uppercase mb-1">Missão Secreta</p>
                    <p className="font-medium text-gray-800 text-sm italic">"{missionText.text}"</p>
                  </div>
                </div>
              </div>
            )}
            <div>
              <h3 className="font-bold text-gray-700 mb-3 flex items-center gap-2 text-sm uppercase tracking-wide"><CheckCircle size={16} className="text-indigo-500" /> Missões de Hoje</h3>
              <div className="grid gap-3">
                {availableTasks.map(task => {
                  const isDone = isTaskDoneToday(task.id, currentUser.id);
                  const isJustChecked = justChecked[task.id];
                  return (
                    <div key={task.id} className={`flex items-center p-3 bg-white rounded-xl border border-gray-100 shadow-sm transition-all ${isDone ? 'opacity-50 grayscale bg-gray-50' : 'hover:shadow-md'}`}>
                      <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center text-xl mr-3">{task.icon}</div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-bold text-sm truncate ${isDone ? 'text-gray-500 line-through' : 'text-gray-800'}`}>{task.label}</p>
                        <p className={`text-xs font-bold ${isDone ? 'text-gray-400' : 'text-green-600'}`}>+{formatCurrency(task.value)}</p>
                      </div>
                      <div className="flex gap-1 items-center">
                        <button onClick={() => generateEpicMission(task.label)} disabled={loadingMission || isDone} className={`p-2 rounded-lg transition-colors ${isDone ? 'text-gray-300' : 'text-yellow-500 hover:bg-yellow-50'}`}>{loadingMission && missionText?.task === task.label ? <span className="animate-spin text-xs">⌛</span> : <Sparkles size={18} />}</button>
                        <button onClick={() => !isDone && handleAddTask(task, currentUser.id)} disabled={isDone} className={`p-2 rounded-lg shadow-sm transition-all flex items-center justify-center border-2 ${(isDone || isJustChecked) ? 'bg-green-500 border-green-500 text-white cursor-default' : 'bg-white border-gray-200 text-gray-300 hover:border-indigo-400 hover:text-indigo-400 active:scale-95 cursor-pointer'}`} title={isDone ? "Tarefa já realizada hoje" : "Marcar como Feito"}>{(isDone || isJustChecked) ? <CheckSquare size={24} /> : <Square size={24} />}</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="opacity-60">
               <h3 className="font-bold text-gray-400 text-xs mb-3 uppercase tracking-wide">Últimas Atividades</h3>
               {logs.filter(l => l.userId === currentUser.id).slice(0, 3).map(log => (
                 <div key={log.id} className="flex justify-between py-2 text-xs border-b border-gray-100 last:border-0">
                   <span className="text-gray-600">{log.taskLabel}</span>
                   <span className={`font-bold ${log.status === 'approved' ? 'text-green-500' : log.status === 'rejected' ? 'text-red-500' : 'text-yellow-500'}`}>{log.status === 'approved' ? 'Feito' : log.status === 'rejected' ? 'Refazer' : 'Analisando'}</span>
                 </div>
               ))}
            </div>
          </div>
        )}
        {isParent && (
          <div className="space-y-6">
            <div className="bg-white p-1 rounded-xl shadow-sm border border-gray-200 flex">
              {['tasks', 'stats'].map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === tab ? 'bg-indigo-100 text-indigo-700' : 'text-gray-400 hover:text-gray-600'}`}>{tab === 'tasks' ? 'Aprovações' : 'Relatórios e interações'}</button>
              ))}
            </div>
            {activeTab === 'tasks' && (
              <div className="space-y-3">
                {logs.filter(l => l.status === 'pending').length === 0 ? (
                  <div className="text-center p-10 text-gray-300"><CheckCircle className="w-16 h-16 mx-auto mb-2 opacity-20" /><p>Nenhuma pendência.</p></div>
                ) : (
                  logs.filter(l => l.status === 'pending').map(log => {
                     const kid = appUsers.find(u => u.id === log.userId);
                     const logDate = log.timestamp ? new Date(log.timestamp.seconds * 1000) : new Date();
                     const dateStr = logDate.toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});
                     const timeStr = logDate.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'});
                     return (
                      <div key={log.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between gap-3">
                        <div className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden flex-shrink-0 flex items-center justify-center text-sm">{kid?.avatar.startsWith('data:') ? <img src={kid.avatar} className="w-full h-full object-cover"/> : kid?.avatar}</div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-gray-800 text-sm">{kid?.name}</p>
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-xs text-gray-600 truncate">{log.taskLabel}</p>
                            <span className="text-[10px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded">+{formatCurrency(log.value)}</span>
                          </div>
                          <div className="flex items-center text-[10px] text-gray-400 gap-1"><Clock size={10} /> <span>{dateStr} - {timeStr}</span></div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button onClick={() => handleModeration(log.id, 'rejected')} className="p-2 bg-red-50 text-red-500 rounded-lg hover:bg-red-100" title="Reprovar"><XCircle size={20} /></button>
                          <button onClick={() => handleModeration(log.id, 'approved')} className="p-2 bg-green-50 text-green-500 rounded-lg hover:bg-green-100" title="Aprovar"><CheckCircle size={20} /></button>
                        </div>
                      </div>
                     )
                  })
                )}
              </div>
            )}
            {activeTab === 'stats' && (
              <div className="space-y-4">
                {appUsers.filter(u => u.role !== 'admin').map(kid => {
                  const stats = calculateStats(kid.id);
                  const kidLogs = logs.filter(l => l.userId === kid.id && l.status === 'approved' && l.weekId === getCurrentWeekId());
                  const currentTotal = kidLogs.reduce((acc, curr) => acc + curr.value, 0);
                  return (
                    <div key={kid.id} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                      <div className="flex justify-between items-center mb-4">
                         <div className="flex items-center gap-2">
                            <div className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden flex items-center justify-center">{kid.avatar.startsWith('data:') ? <img src={kid.avatar} className="w-full h-full object-cover"/> : kid.avatar}</div>
                            <h4 className="font-bold text-gray-800">{kid.name}</h4>
                         </div>
                         <div className="text-right">
                           <p className="text-[10px] text-gray-400 uppercase">Total</p>
                           <p className="font-bold text-indigo-600">{formatCurrency(currentTotal)}</p>
                         </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center mb-4">
                        <div className="bg-gray-50 p-2 rounded-lg"><p className="text-[10px] text-gray-400">Média</p><p className="font-bold text-gray-700 text-xs">{formatCurrency(stats.mean)}</p></div>
                        <div className="bg-gray-50 p-2 rounded-lg"><p className="text-[10px] text-gray-400">Mediana</p><p className="font-bold text-gray-700 text-xs">{formatCurrency(stats.median)}</p></div>
                        <div className="bg-gray-50 p-2 rounded-lg"><p className="text-[10px] text-gray-400">Moda</p><p className="font-bold text-gray-700 text-[10px] truncate">{stats.mode}</p></div>
                      </div>
                      <div className="space-y-2">
                        <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-100">
                           <div className="flex justify-between mb-1">
                             <span className="text-[10px] font-bold text-indigo-400 uppercase flex items-center gap-1"><Sparkles size={10} /> Feedback IA</span>
                             <button onClick={() => generateParentFeedback(kid.id, stats, currentTotal, kid.ceiling)} disabled={loadingAi[kid.id]} className="text-[10px] underline text-indigo-600">Gerar</button>
                           </div>
                           <p className="text-xs text-indigo-900 italic">{aiFeedback[kid.id] || "..."}</p>
                        </div>
                        <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                           <div className="flex justify-between mb-1">
                             <span className="text-[10px] font-bold text-amber-500 uppercase flex items-center gap-1"><BookOpen size={10} /> Lenda do Dia</span>
                             <button onClick={() => generateBedtimeStory(kid.id)} disabled={loadingStory[kid.id]} className="text-[10px] underline text-amber-700">Criar</button>
                           </div>
                           <p className="text-xs text-amber-900 font-serif leading-relaxed">{stories[kid.id] || "..."}</p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}