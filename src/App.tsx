/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  onAuthStateChanged, 
  signOut, 
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  Timestamp,
  getDocs
} from 'firebase/firestore';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from 'recharts';
import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  Plus, 
  LogOut, 
  Download, 
  Trash2, 
  Edit, 
  TrendingUp, 
  DollarSign,
  Eye,
  MousePointer2,
  Calendar,
  Layers,
  AlertCircle,
  Menu,
  X,
  ChevronDown,
  ArrowLeft,
  Target,
  MessageSquare,
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

import { auth, db, OperationType, handleFirestoreError, testConnection } from './firebase';
import { Client, Report } from './types';

// --- UI Components ---

const Button = ({ 
  children, 
  onClick, 
  variant = 'primary', 
  className = '', 
  disabled = false,
  type = 'button'
}: { 
  children: React.ReactNode; 
  onClick?: () => void; 
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'; 
  className?: string; 
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
}) => {
  const baseStyles = "px-4 py-2.5 rounded-lg font-semibold transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm active:scale-95";
  const variants = {
    primary: "bg-white text-black hover:bg-zinc-200 shadow-sm",
    secondary: "bg-zinc-800 text-zinc-100 hover:bg-zinc-700",
    outline: "border border-zinc-700 text-zinc-300 hover:bg-zinc-800",
    ghost: "text-zinc-400 hover:bg-zinc-800 hover:text-white",
    danger: "bg-red-900/20 text-red-400 hover:bg-red-900/30"
  };

  return (
    <button 
      type={type}
      onClick={onClick} 
      disabled={disabled}
      className={`${baseStyles} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

const Card = ({ children, className = "", ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
  <div className={`bg-zinc-900 border border-zinc-800 rounded-xl shadow-sm overflow-hidden ${className}`} {...props}>
    {children}
  </div>
);

const Input = ({ 
  label, 
  type = "text", 
  placeholder, 
  required = false,
  className = "",
  ...props
}: { 
  label: string; 
  type?: string; 
  placeholder?: string; 
  required?: boolean;
  className?: string;
  [key: string]: any;
}) => (
  <div className={`space-y-1.5 ${className}`}>
    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{label}</label>
    <input
      type={type}
      placeholder={placeholder}
      required={required}
      className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/10 focus:border-white transition-all text-sm text-white placeholder:text-zinc-600"
      {...props}
    />
  </div>
);

const Select = ({ 
  label, 
  options, 
  required = false,
  className = "",
  ...props
}: { 
  label: string; 
  options: { value: string; label: string }[]; 
  required?: boolean; 
  className?: string;
  [key: string]: any;
}) => (
  <div className={`space-y-1.5 ${className}`}>
    <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{label}</label>
    <div className="relative">
      <select
        required={required}
        className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/10 focus:border-white transition-all text-sm appearance-none text-white"
        {...props}
      >
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
        <ChevronDown size={16} />
      </div>
    </div>
  </div>
);

const MetricCard = ({ 
  label, 
  value, 
  icon: Icon, 
  color = "zinc" 
}: { 
  label: string; 
  value: string | number; 
  icon: any; 
  color?: "blue" | "green" | "purple" | "orange" | "zinc" | "red";
}) => {
  const colors = {
    blue: "bg-blue-900/20 text-blue-400 border-blue-900/30",
    green: "bg-emerald-900/20 text-emerald-400 border-emerald-900/30",
    purple: "bg-purple-900/20 text-purple-400 border-purple-900/30",
    orange: "bg-orange-900/20 text-orange-400 border-orange-900/30",
    zinc: "bg-zinc-800 text-zinc-400 border-zinc-700",
    red: "bg-red-900/20 text-red-400 border-red-900/30"
  };

  return (
    <Card className="p-6">
      <div className="flex items-center gap-4">
        <div className={`p-3 rounded-xl border ${colors[color]}`}>
          <Icon size={24} />
        </div>
        <div>
          <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">{label}</p>
          <h3 className="text-2xl font-black text-white mt-0.5">{value}</h3>
        </div>
      </div>
    </Card>
  );
};

// --- Main Application ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'dashboard' | 'clients' | 'reports' | 'client-form' | 'report-form' | 'report-view'>('dashboard');
  const [clients, setClients] = useState<Client[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  const [selectedClientForEdit, setSelectedClientForEdit] = useState<Client | null>(null);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{ 
    isOpen: boolean; 
    title: string; 
    message: string; 
    onConfirm: () => void;
    isDanger?: boolean;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    isDanger: false
  });

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) testConnection();
    });
    return () => unsubscribe();
  }, []);

  // Data Listeners
  useEffect(() => {
    if (!user) return;

    const clientsQuery = query(collection(db, 'clients'), orderBy('createdAt', 'desc'));
    const unsubscribeClients = onSnapshot(clientsQuery, (snapshot) => {
      setClients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'clients'));

    const reportsQuery = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const unsubscribeReports = onSnapshot(reportsQuery, (snapshot) => {
      setReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Report)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'reports'));

    return () => {
      unsubscribeClients();
      unsubscribeReports();
    };
  }, [user]);

  // --- Handlers ---

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthenticating(true);

    try {
      if (authMode === 'register') {
        const userCredential = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        if (authName) {
          await updateProfile(userCredential.user, { displayName: authName });
        }
      } else {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      let message = 'Ocorreu um erro na autenticação.';
      if (err.code === 'auth/email-already-in-use') message = 'Este e-mail já está em uso.';
      if (err.code === 'auth/invalid-email') message = 'E-mail inválido.';
      if (err.code === 'auth/weak-password') message = 'A senha deve ter pelo menos 6 caracteres.';
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') message = 'E-mail ou senha incorretos.';
      if (err.code === 'auth/invalid-credential') message = 'Credenciais inválidas.';
      setAuthError(message);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setView('dashboard');
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveClient = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const clientData: Partial<Client> = {
      name: formData.get('name') as string,
      logoUrl: formData.get('logoUrl') as string || `https://picsum.photos/seed/${formData.get('name')}/200/200`,
      createdBy: user!.uid,
      createdAt: selectedClientForEdit?.createdAt || Timestamp.now(),
    };

    try {
      if (selectedClientForEdit?.id) {
        await updateDoc(doc(db, 'clients', selectedClientForEdit.id), clientData);
      } else {
        await addDoc(collection(db, 'clients'), clientData);
      }
      setView('clients');
      setSelectedClientForEdit(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'clients');
    }
  };

  const handleSaveReport = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const reportData: Partial<Report> = {
      clientId: formData.get('clientId') as string,
      campaignName: formData.get('campaignName') as string,
      campaignType: formData.get('campaignType') as any,
      startDate: formData.get('startDate') as string,
      endDate: formData.get('endDate') as string,
      spend: Number(formData.get('spend')),
      impressions: Number(formData.get('impressions')),
      reach: Number(formData.get('reach')),
      cpc: Number(formData.get('cpc')),
      result: Number(formData.get('result')),
      costPerResult: Number(formData.get('costPerResult')),
      costPerMessage: Number(formData.get('costPerMessage')),
      createdBy: user!.uid,
      createdAt: selectedReport?.createdAt || Timestamp.now(),
    };

    try {
      if (selectedReport?.id) {
        await updateDoc(doc(db, 'reports', selectedReport.id), reportData);
      } else {
        await addDoc(collection(db, 'reports'), reportData);
      }
      setView('reports');
      setSelectedReport(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'reports');
    }
  };

  const handleDeleteClient = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Parceiro',
      message: 'Tem certeza que deseja excluir este parceiro? Esta ação não pode ser desfeita.',
      isDanger: true,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'clients', id));
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, 'clients');
        }
      }
    });
  };

  const handleDeleteReport = async (id: string) => {
    setConfirmModal({
      isOpen: true,
      title: 'Excluir Campanha',
      message: 'Tem certeza que deseja excluir esta campanha?',
      isDanger: true,
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, 'reports', id));
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, 'reports');
        }
      }
    });
  };

  const handleClearAllData = async () => {
    setConfirmModal({
      isOpen: true,
      title: 'LIMPAR TUDO',
      message: 'ATENÇÃO: Isso apagará TODOS os parceiros e campanhas permanentemente. Deseja continuar?',
      isDanger: true,
      onConfirm: async () => {
        try {
          // Delete reports
          const reportsSnap = await getDocs(collection(db, 'reports'));
          const reportDeletes = reportsSnap.docs.map(d => deleteDoc(doc(db, 'reports', d.id)));
          
          // Delete clients
          const clientsSnap = await getDocs(collection(db, 'clients'));
          const clientDeletes = clientsSnap.docs.map(d => deleteDoc(doc(db, 'clients', d.id)));
          
          await Promise.all([...reportDeletes, ...clientDeletes]);
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
          setView('dashboard');
          setSelectedClientId('all');
        } catch (err) {
          console.error('Erro ao limpar dados:', err);
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  const generatePDF = async () => {
    const element = document.getElementById('report-content');
    if (!element) {
      console.error('Elemento report-content não encontrado');
      return;
    }

    setIsGeneratingPDF(true);
    console.log('Iniciando geração de PDF...');

    try {
      // Wait for everything to settle and images to load
      await new Promise(resolve => setTimeout(resolve, 1500));

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        logging: false,
        backgroundColor: '#000000',
        width: element.offsetWidth,
        height: element.offsetHeight,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.getElementById('report-content');
          if (clonedElement) {
            clonedElement.style.maxHeight = 'none';
            clonedElement.style.overflow = 'visible';
            clonedElement.style.position = 'static';
            clonedElement.style.margin = '0';
            clonedElement.style.padding = '40px';
            clonedElement.style.width = '800px';
            clonedElement.style.backgroundColor = '#000000';
            
            // Force computed styles to inline styles to bypass oklch parsing issue
            const allElements = clonedElement.getElementsByTagName('*');
            for (let i = 0; i < allElements.length; i++) {
              const el = allElements[i] as HTMLElement;
              const style = window.getComputedStyle(el);
              
              // Only apply if it's not already set
              if (!el.style.color) el.style.color = style.color;
              if (!el.style.backgroundColor) el.style.backgroundColor = style.backgroundColor;
              if (!el.style.borderColor) el.style.borderColor = style.borderColor;
            }

            // Ensure all images in the clone have crossOrigin set
            const imgs = clonedElement.getElementsByTagName('img');
            for (let i = 0; i < imgs.length; i++) {
              imgs[i].crossOrigin = 'anonymous';
            }
          }
        }
      });
      
      console.log('Canvas gerado com sucesso');
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
        compress: true
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = imgWidth / imgHeight;
      
      let finalWidth = pdfWidth - 20; // Margin
      let finalHeight = finalWidth / ratio;
      
      if (finalHeight > pdfHeight - 20) {
        finalHeight = pdfHeight - 20;
        finalWidth = finalHeight * ratio;
      }
      
      const xOffset = (pdfWidth - finalWidth) / 2;
      const yOffset = 10; // Top margin
      
      pdf.addImage(imgData, 'PNG', xOffset, yOffset, finalWidth, finalHeight, undefined, 'FAST');
      pdf.save(`Relatorio_${selectedReport?.campaignName || 'ApexFlow'}.pdf`);
      console.log('PDF salvo com sucesso');
    } catch (err) {
      console.error('Erro detalhado ao gerar PDF:', err);
      let errorMessage = 'Não foi possível gerar o PDF.';
      
      if (err instanceof Error) {
        if (err.message.includes('tainted')) {
          errorMessage = 'Erro de segurança: Algumas imagens não permitem a exportação. Tente remover o logo ou usar imagens com permissão CORS.';
        } else {
          errorMessage = `Erro: ${err.message}`;
        }
      }

      setConfirmModal({
        isOpen: true,
        title: 'Erro na Exportação',
        message: errorMessage,
        onConfirm: () => setConfirmModal(prev => ({ ...prev, isOpen: false }))
      });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  // --- Filtered Data ---
  const filteredReports = useMemo(() => {
    if (selectedClientId === 'all') return reports;
    return reports.filter(r => r.clientId === selectedClientId);
  }, [reports, selectedClientId]);

  const dashboardMetrics = useMemo(() => {
    const totalSpend = filteredReports.reduce((acc, r) => acc + r.spend, 0);
    const totalImpressions = filteredReports.reduce((acc, r) => acc + r.impressions, 0);
    const totalReach = filteredReports.reduce((acc, r) => acc + r.reach, 0);
    const totalResult = filteredReports.reduce((acc, r) => acc + r.result, 0);
    
    return {
      totalSpend,
      totalImpressions,
      totalReach,
      totalResult
    };
  }, [filteredReports]);

  const chartData = useMemo(() => {
    const dailyData: { [key: string]: { date: string, impressions: number, reach: number } } = {};
    
    // Get last 30 days or all reports if less
    filteredReports.forEach(report => {
      const date = format(new Date(report.startDate), 'dd/MM');
      if (!dailyData[date]) {
        dailyData[date] = { date, impressions: 0, reach: 0 };
      }
      dailyData[date].impressions += report.impressions;
      dailyData[date].reach += report.reach;
    });

    return Object.values(dailyData).sort((a, b) => {
      const [dayA, monthA] = a.date.split('/').map(Number);
      const [dayB, monthB] = b.date.split('/').map(Number);
      if (monthA !== monthB) return monthA - monthB;
      return dayA - dayB;
    });
  }, [filteredReports]);

  // --- Views ---

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="w-10 h-10 border-2 border-zinc-800 border-t-white rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black p-6">
        <div className="max-w-md w-full">
          <div className="text-center mb-10">
            <div className="flex justify-center mb-6">
              <img 
                src="https://i.ibb.co/xqwQT9F8/Sem-nome-90-x-60-px-3.png" 
                alt="Logo" 
                className="h-32 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className="text-zinc-500 font-medium mt-1">Marketing Intelligence Dashboard</p>
          </div>
          
          <Card className="p-8 shadow-2xl border-zinc-800">
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white">
                  {authMode === 'login' ? 'Acesse sua conta' : 'Crie sua conta'}
                </h2>
                <p className="text-zinc-500 text-sm">Insira suas credenciais para continuar.</p>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-4">
                {authMode === 'register' && (
                  <Input 
                    label="Nome da Agência" 
                    required 
                    value={authName}
                    onChange={(e: any) => setAuthName(e.target.value)}
                    placeholder="Ex: ApexFlow Agency"
                  />
                )}
                <Input 
                  label="E-mail" 
                  type="email" 
                  required 
                  value={authEmail}
                  onChange={(e: any) => setAuthEmail(e.target.value)}
                  placeholder="seu@email.com"
                />
                <Input 
                  label="Senha" 
                  type="password" 
                  required 
                  value={authPassword}
                  onChange={(e: any) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                />

                {authError && (
                  <div className="p-3 bg-red-900/20 border border-red-900/30 rounded-xl flex items-center gap-3 text-red-400 text-xs font-bold">
                    <AlertCircle size={16} />
                    {authError}
                  </div>
                )}

                <Button type="submit" variant="primary" className="w-full py-3.5 text-base" disabled={isAuthenticating}>
                  {isAuthenticating ? 'Processando...' : (authMode === 'login' ? 'Entrar' : 'Cadastrar')}
                </Button>
              </form>
              
              <p className="text-center text-sm text-zinc-500">
                {authMode === 'login' ? 'Ainda não tem conta?' : 'Já possui conta?'}
                <button 
                  onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                  className="ml-2 text-white font-bold hover:underline"
                >
                  {authMode === 'login' ? 'Cadastre-se' : 'Faça login'}
                </button>
              </p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const renderSidebar = () => (
    <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-zinc-950 border-r border-zinc-900 transition-transform duration-300 transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
      <div className="flex flex-col h-full">
        <div className="p-8">
          <img 
            src="https://i.ibb.co/xqwQT9F8/Sem-nome-90-x-60-px-3.png" 
            alt="Logo" 
            className="h-16 w-auto object-contain"
            referrerPolicy="no-referrer"
          />
        </div>

        <nav className="flex-1 px-4 space-y-1.5">
          <button 
            onClick={() => setView('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${view === 'dashboard' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300'}`}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </button>
          <button 
            onClick={() => setView('clients')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${view === 'clients' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300'}`}
          >
            <Users size={18} />
            Parceiros
          </button>
          <button 
            onClick={() => setView('reports')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${view === 'reports' ? 'bg-white text-black shadow-lg' : 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300'}`}
          >
            <FileText size={18} />
            Campanhas
          </button>
        </nav>

        <div className="p-6 border-t border-zinc-900">
          <div className="flex items-center gap-3 mb-6 px-2">
            <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-400 border border-zinc-700">
              <UserIcon size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate">{user.displayName || 'Agência'}</p>
              <p className="text-xs text-zinc-500 truncate">{user.email}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300 transition-colors"
          >
            <LogOut size={18} />
            Sair do Sistema
          </button>

          <button 
            onClick={handleClearAllData}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-red-900/40 hover:text-red-400 transition-colors mt-2"
          >
            <Trash2 size={18} />
            Limpar Todos os Dados
          </button>
        </div>
      </div>
    </aside>
  );

  const renderDashboard = () => (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-white">Olá, {user.displayName || 'Agência'}</h1>
          <p className="text-zinc-500 font-medium mt-1">Acompanhe os resultados das suas campanhas.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative min-w-[200px]">
            <select 
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm font-bold text-white appearance-none focus:outline-none focus:ring-2 focus:ring-white/10"
            >
              <option value="all">Todos os Parceiros</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
              <ChevronDown size={16} />
            </div>
          </div>
          <Button onClick={() => setView('report-form')} variant="primary">
            <Plus size={18} />
            Nova Campanha
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard 
          label="Valor Gasto" 
          value={new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(dashboardMetrics.totalSpend)} 
          icon={DollarSign}
          color="zinc"
        />
        <MetricCard 
          label="Impressões" 
          value={new Intl.NumberFormat('pt-BR').format(dashboardMetrics.totalImpressions)} 
          icon={Eye}
          color="blue"
        />
        <MetricCard 
          label="Alcance" 
          value={new Intl.NumberFormat('pt-BR').format(dashboardMetrics.totalReach)} 
          icon={Users}
          color="purple"
        />
        <MetricCard 
          label="Resultados" 
          value={new Intl.NumberFormat('pt-BR').format(dashboardMetrics.totalResult)} 
          icon={Target}
          color="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-black text-white">Performance Mensal</h3>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest mt-1">Impressões vs Alcance</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]"></div>
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Impressões</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.5)]"></div>
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Alcance</span>
              </div>
            </div>
          </div>
          
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorImpressions" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorReach" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#27272a" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#71717a', fontSize: 10, fontWeight: 700 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#71717a', fontSize: 10, fontWeight: 700 }}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#09090b', 
                    border: '1px solid #27272a', 
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: 'bold'
                  }}
                  itemStyle={{ padding: '2px 0' }}
                  cursor={{ stroke: '#3f3f46', strokeWidth: 1 }}
                />
                <Area 
                  type="monotone" 
                  dataKey="impressions" 
                  stroke="#3b82f6" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorImpressions)" 
                  animationDuration={1500}
                />
                <Area 
                  type="monotone" 
                  dataKey="reach" 
                  stroke="#a855f7" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorReach)" 
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-black text-white mb-6">Distribuição</h3>
          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">
                <span>Impressões</span>
                <span className="text-white">{new Intl.NumberFormat('pt-BR').format(dashboardMetrics.totalImpressions)}</span>
              </div>
              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: '100%' }}
                  className="h-full bg-blue-500"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">
                <span>Alcance</span>
                <span className="text-white">{new Intl.NumberFormat('pt-BR').format(dashboardMetrics.totalReach)}</span>
              </div>
              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${(dashboardMetrics.totalReach / dashboardMetrics.totalImpressions) * 100}%` }}
                  className="h-full bg-purple-500"
                />
              </div>
            </div>
            <div className="pt-6 border-t border-zinc-800">
              <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-4">Eficiência de Alcance</p>
              <div className="flex items-end gap-2">
                <span className="text-4xl font-black text-white">
                  {dashboardMetrics.totalImpressions > 0 
                    ? ((dashboardMetrics.totalReach / dashboardMetrics.totalImpressions) * 100).toFixed(1)
                    : 0}%
                </span>
                <span className="text-xs font-bold text-zinc-500 mb-1">do total</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
          <h3 className="font-bold text-white">Campanhas Recentes</h3>
          <Button onClick={() => setView('reports')} variant="ghost">Ver todas</Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-900/50">
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Campanha</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Investimento</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Resultado</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {filteredReports.slice(0, 5).map(report => (
                <tr key={report.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-white">{report.campaignName}</p>
                    <p className="text-xs text-zinc-500">{clients.find(c => c.id === report.clientId)?.name || 'Parceiro N/A'}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-widest bg-zinc-800 text-zinc-400 border border-zinc-700">
                      {report.campaignType}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm font-bold text-white">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(report.spend)}
                  </td>
                  <td className="px-6 py-4 text-sm font-black text-white">
                    {new Intl.NumberFormat('pt-BR').format(report.result)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => { setSelectedReport(report); setView('report-view'); }}
                      className="p-2 text-zinc-500 hover:text-white transition-colors"
                    >
                      <Download size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredReports.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-zinc-500 font-medium">
                    Nenhuma campanha encontrada para este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  const renderClients = () => (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-white">Parceiros</h1>
          <p className="text-zinc-500 font-medium mt-1">Gerencie sua base de parceiros.</p>
        </div>
        <Button onClick={() => { setSelectedClientForEdit(null); setView('client-form'); }} variant="primary">
          <Plus size={18} />
          Novo Parceiro
        </Button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {clients.map(client => (
          <Card key={client.id} className="p-6 group">
            <div className="flex items-start justify-between mb-6">
              <div className="w-14 h-14 rounded-2xl bg-zinc-800 border border-zinc-700 flex items-center justify-center overflow-hidden shadow-lg">
                <img src={client.logoUrl} alt={client.name} className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => { setSelectedClientForEdit(client); setView('client-form'); }}
                  className="p-2 text-zinc-500 hover:text-white transition-colors"
                >
                  <Edit size={16} />
                </button>
                <button 
                  onClick={() => handleDeleteClient(client.id!)}
                  className="p-2 text-zinc-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <h3 className="text-xl font-black text-white mb-1">{client.name}</h3>
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">
              {reports.filter(r => r.clientId === client.id).length} Campanhas
            </p>
            <div className="mt-6 pt-6 border-t border-zinc-800">
              <Button 
                onClick={() => { setSelectedClientId(client.id!); setView('dashboard'); }}
                variant="outline" 
                className="w-full"
              >
                Ver Dashboard
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderReports = () => (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-white">Campanhas</h1>
          <p className="text-zinc-500 font-medium mt-1">Histórico completo de performance.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Select 
            label="Filtrar por Parceiro" 
            className="w-full sm:w-64"
            value={selectedClientId}
            onChange={(e: any) => setSelectedClientId(e.target.value)}
            options={[
              { value: 'all', label: 'Todos os Parceiros' },
              ...clients.map(c => ({ value: c.id!, label: c.name }))
            ]}
          />
          <Button onClick={() => { setSelectedReport(null); setView('report-form'); }} variant="primary" className="w-full sm:w-auto mt-auto">
            <Plus size={18} />
            Nova Campanha
          </Button>
        </div>
      </header>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-900/50">
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Campanha</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Parceiro</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Investimento</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest">Resultado</th>
                <th className="px-6 py-4 text-xs font-bold text-zinc-500 uppercase tracking-widest text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {filteredReports.map(report => (
                <tr key={report.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <p className="text-sm font-bold text-white">{report.campaignName}</p>
                    <p className="text-xs text-zinc-500">{format(new Date(report.startDate), 'dd/MM')} - {format(new Date(report.endDate), 'dd/MM/yy')}</p>
                  </td>
                  <td className="px-6 py-4 text-sm font-medium text-zinc-400">
                    {clients.find(c => c.id === report.clientId)?.name || 'N/A'}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-widest bg-zinc-800 text-zinc-400 border border-zinc-700">
                      {report.campaignType}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm font-bold text-white">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(report.spend)}
                  </td>
                  <td className="px-6 py-4 text-sm font-black text-white">
                    {new Intl.NumberFormat('pt-BR').format(report.result)}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => { setSelectedReport(report); setView('report-view'); }}
                        className="p-2 text-zinc-500 hover:text-white transition-colors"
                        title="Gerar PDF"
                      >
                        <Download size={18} />
                      </button>
                      <button 
                        onClick={() => { setSelectedReport(report); setView('report-form'); }}
                        className="p-2 text-zinc-500 hover:text-white transition-colors"
                        title="Editar"
                      >
                        <Edit size={18} />
                      </button>
                      <button 
                        onClick={() => handleDeleteReport(report.id!)}
                        className="p-2 text-zinc-500 hover:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  const renderClientForm = () => (
    <div className="max-w-2xl mx-auto space-y-8">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('clients')} className="p-2 text-zinc-500 hover:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <div>
          <h1 className="text-3xl font-black text-white">{selectedClientForEdit ? 'Editar Parceiro' : 'Novo Parceiro'}</h1>
          <p className="text-zinc-500 font-medium mt-1">Preencha os dados básicos do parceiro.</p>
        </div>
      </header>

      <Card className="p-8">
        <form onSubmit={handleSaveClient} className="space-y-6">
          <Input 
            label="Nome da Empresa / Parceiro" 
            name="name" 
            required 
            defaultValue={selectedClientForEdit?.name}
            placeholder="Ex: Restaurante do João"
          />
          <Input 
            label="URL da Logo (Opcional)" 
            name="logoUrl" 
            defaultValue={selectedClientForEdit?.logoUrl}
            placeholder="https://exemplo.com/logo.png"
          />
          <div className="pt-4 flex items-center justify-end gap-4">
            <Button onClick={() => setView('clients')} variant="ghost">Cancelar</Button>
            <Button type="submit" variant="primary" className="px-8">Salvar Parceiro</Button>
          </div>
        </form>
      </Card>
    </div>
  );

  const renderReportForm = () => (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      <header className="flex items-center gap-4">
        <button onClick={() => setView('reports')} className="p-2 text-zinc-500 hover:text-white transition-colors">
          <ArrowLeft size={24} />
        </button>
        <div>
          <h1 className="text-3xl font-black text-white">{selectedReport ? 'Editar Campanha' : 'Nova Campanha'}</h1>
          <p className="text-zinc-500 font-medium mt-1">Insira os dados da performance manualmente.</p>
        </div>
      </header>

      <Card className="p-8">
        <form onSubmit={handleSaveReport} className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Select 
              label="Parceiro" 
              name="clientId" 
              required 
              defaultValue={selectedReport?.clientId || selectedClientId !== 'all' ? selectedClientId : ''}
              options={[
                { value: '', label: 'Selecione um parceiro' },
                ...clients.map(c => ({ value: c.id!, label: c.name }))
              ]}
            />
            <Select 
              label="Tipo de Campanha" 
              name="campaignType" 
              required 
              defaultValue={selectedReport?.campaignType || 'Tráfego'}
              options={[
                { value: 'Tráfego', label: 'Tráfego' },
                { value: 'Mensagens', label: 'Mensagens' },
                { value: 'Leads', label: 'Leads' },
                { value: 'Conversão', label: 'Conversão' }
              ]}
            />
          </div>

          <Input 
            label="Nome da Campanha" 
            name="campaignName" 
            required 
            defaultValue={selectedReport?.campaignName}
            placeholder="Ex: Black Friday 2024 - Remarketing"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Data de Início" name="startDate" type="date" required defaultValue={selectedReport?.startDate} />
            <Input label="Data de Término" name="endDate" type="date" required defaultValue={selectedReport?.endDate} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-zinc-800">
            <Input label="Valor Gasto (R$)" name="spend" type="number" step="0.01" required defaultValue={selectedReport?.spend} placeholder="0,00" />
            <Input label="Impressões" name="impressions" type="number" required defaultValue={selectedReport?.impressions} placeholder="0" />
            <Input label="Alcance" name="reach" type="number" required defaultValue={selectedReport?.reach} placeholder="0" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Custo por Clique (CPC)" name="cpc" type="number" step="0.01" required defaultValue={selectedReport?.cpc} placeholder="0,00" />
            <Input label="Resultado (Qtd)" name="result" type="number" required defaultValue={selectedReport?.result} placeholder="ex: 50" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Input label="Custo por Resultado" name="costPerResult" type="number" step="0.01" required defaultValue={selectedReport?.costPerResult} placeholder="0,00" />
            <Input label="Custo por Mensagem" name="costPerMessage" type="number" step="0.01" required defaultValue={selectedReport?.costPerMessage} placeholder="0,00" />
          </div>

          <div className="pt-6 flex items-center justify-end gap-4">
            <Button onClick={() => setView('reports')} variant="ghost">Cancelar</Button>
            <Button type="submit" variant="primary" className="px-10">Salvar Campanha</Button>
          </div>
        </form>
      </Card>
    </div>
  );

  const renderReportView = () => {
    if (!selectedReport) return null;
    const client = clients.find(c => c.id === selectedReport.clientId);

    const metrics = [
      { label: 'Valor Gasto', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedReport.spend), icon: DollarSign },
      { label: 'Impressões', value: new Intl.NumberFormat('pt-BR').format(selectedReport.impressions), icon: Eye },
      { label: 'Alcance', value: new Intl.NumberFormat('pt-BR').format(selectedReport.reach), icon: Users },
      { label: 'Custo por Clique', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedReport.cpc), icon: MousePointer2 },
      { label: 'Resultado', value: new Intl.NumberFormat('pt-BR').format(selectedReport.result), icon: Target },
      { label: 'Custo por Resultado', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedReport.costPerResult), icon: Layers },
      { label: 'Custo por Mensagem', value: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedReport.costPerMessage), icon: MessageSquare },
    ];

    return (
      <div className="space-y-8 pb-12">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => setView('reports')} className="p-2 text-zinc-500 hover:text-white transition-colors">
              <ArrowLeft size={24} />
            </button>
            <h1 className="text-3xl font-black text-white">Visualizar Relatório</h1>
          </div>
          <Button onClick={generatePDF} variant="primary" disabled={isGeneratingPDF}>
            {isGeneratingPDF ? (
              <div className="w-4 h-4 border-2 border-zinc-800 border-t-white rounded-full animate-spin"></div>
            ) : (
              <Download size={18} />
            )}
            {isGeneratingPDF ? 'Gerando...' : 'Gerar PDF'}
          </Button>
        </header>

        <div id="report-content" className="bg-black p-12 text-white max-w-[800px] mx-auto shadow-2xl border border-zinc-800">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-8 mb-10">
            <div className="flex items-center gap-3">
              <img 
                src="https://i.ibb.co/xqwQT9F8/Sem-nome-90-x-60-px-3.png" 
                alt="Logo" 
                className="h-20 w-auto object-contain"
                referrerPolicy="no-referrer"
                crossOrigin="anonymous"
              />
            </div>
            <div className="text-right">
              <p className="text-xs font-black text-zinc-500 uppercase tracking-widest">Relatório de Performance</p>
              <p className="text-sm font-bold text-white">{format(new Date(), "MMMM 'de' yyyy", { locale: ptBR })}</p>
            </div>
          </div>

          {/* Info */}
          <div className="grid grid-cols-2 gap-12 mb-12">
            <div>
              <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Parceiro</p>
              <h2 className="text-2xl font-black text-white">{client?.name || 'Parceiro'}</h2>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Campanha</p>
              <h2 className="text-xl font-bold text-white">{selectedReport.campaignName}</h2>
              <p className="text-sm font-medium text-zinc-400 mt-1">
                {selectedReport.campaignType} • {format(new Date(selectedReport.startDate), 'dd/MM/yy')} - {format(new Date(selectedReport.endDate), 'dd/MM/yy')}
              </p>
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-6 mb-12">
            {metrics.map((m, i) => (
              <div key={i} className={`p-6 rounded-2xl border border-zinc-800 ${i === 0 ? 'bg-zinc-900 border-zinc-700' : ''}`}>
                <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">{m.label}</p>
                <p className="text-2xl font-black text-white">{m.value}</p>
              </div>
            ))}
          </div>

          {/* Explanations */}
          <div className="mt-16 pt-10 border-t border-zinc-800">
            <h4 className="text-xs font-black uppercase tracking-widest mb-6 text-zinc-500">Entenda as Métricas</h4>
            <div className="space-y-6">
              <div>
                <p className="text-sm font-black mb-1 text-white">Alcance</p>
                <p className="text-sm text-zinc-400 leading-relaxed">Quantidade de pessoas únicas que visualizaram o anúncio pelo menos uma vez.</p>
              </div>
              <div>
                <p className="text-sm font-black mb-1 text-white">Impressões</p>
                <p className="text-sm text-zinc-400 leading-relaxed">Quantidade total de vezes que o anúncio foi exibido na tela (pode ser visto mais de uma vez pela mesma pessoa).</p>
              </div>
              <div>
                <p className="text-sm font-black mb-1 text-white">Custo por resultado</p>
                <p className="text-sm text-zinc-400 leading-relaxed">Valor médio pago para gerar cada resultado (clique, mensagem ou lead) da campanha.</p>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-20 text-center">
            <p className="text-[10px] font-black text-zinc-700 uppercase tracking-[0.3em]">Gerado por ApexFlow Intelligence</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
      {renderSidebar()}
      
      <main className={`transition-all duration-300 ${isSidebarOpen ? 'lg:ml-64' : ''} p-6 lg:p-10`}>
        <div className="max-w-7xl mx-auto">
          {view === 'dashboard' && renderDashboard()}
          {view === 'clients' && renderClients()}
          {view === 'reports' && renderReports()}
          {view === 'client-form' && renderClientForm()}
          {view === 'report-form' && renderReportForm()}
          {view === 'report-view' && renderReportView()}
        </div>
      </main>

      {/* Mobile Sidebar Toggle */}
      <button 
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className="fixed bottom-6 right-6 z-50 lg:hidden w-14 h-14 bg-white text-black rounded-full shadow-2xl flex items-center justify-center active:scale-90 transition-transform"
      >
        {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-2xl"
            >
              <h3 className={`text-xl font-black mb-2 ${confirmModal.isDanger ? 'text-red-400' : 'text-white'}`}>
                {confirmModal.title}
              </h3>
              <p className="text-zinc-400 text-sm font-medium mb-8 leading-relaxed">
                {confirmModal.message}
              </p>
              <div className="flex items-center gap-3">
                <Button 
                  onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))} 
                  variant="ghost" 
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={confirmModal.onConfirm} 
                  variant={confirmModal.isDanger ? 'danger' : 'primary'} 
                  className="flex-1"
                >
                  Confirmar
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
