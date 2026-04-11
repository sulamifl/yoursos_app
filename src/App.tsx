import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Siren, 
  Phone, 
  UserPlus, 
  Mic, 
  Settings, 
  MapPin, 
  Heart, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronRight, 
  Trash2, 
  Plus,
  X,
  Volume2,
  Smartphone,
  Power
} from "lucide-react";
import { cn } from "./lib/utils";
import { UserSettings, DEFAULT_SETTINGS, Contact, MedicalCard } from "./types";

// --- Components ---

const Button = ({ 
  children, 
  onClick, 
  variant = "primary", 
  className, 
  disabled 
}: { 
  children: React.ReactNode; 
  onClick?: () => void; 
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline"; 
  className?: string;
  disabled?: boolean;
}) => {
  const variants = {
    primary: "bg-red-600 text-white hover:bg-red-700 active:scale-95 shadow-[0_4px_20px_rgba(220,38,38,0.3)]",
    secondary: "bg-zinc-900 text-zinc-100 hover:bg-zinc-800 border border-zinc-800 active:scale-95",
    danger: "bg-red-600 text-white hover:bg-red-700 active:scale-95 shadow-[0_0_20px_rgba(220,38,38,0.4)]",
    ghost: "bg-transparent text-zinc-400 hover:text-white active:scale-95",
    outline: "bg-transparent border border-white text-white hover:bg-white/10 active:scale-95",
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "px-8 py-4 rounded-[20px] font-bold transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant],
        className
      )}
    >
      {children}
    </button>
  );
};

const Input = ({ 
  label, 
  value, 
  onChange, 
  placeholder, 
  type = "text",
  className 
}: { 
  label?: string; 
  value: string; 
  onChange: (val: string) => void; 
  placeholder?: string; 
  type?: string;
  className?: string;
}) => (
  <div className={cn("flex flex-col gap-1.5 w-full", className)}>
    {label && <label className="text-sm font-medium text-zinc-400 ml-1">{label}</label>}
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="bg-zinc-900 border border-zinc-800 text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600/50 focus:border-red-600/50 transition-all placeholder:text-zinc-600"
    />
  </div>
);

const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  children 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  title: string; 
  children: React.ReactNode; 
}) => (
  <AnimatePresence>
    {isOpen && (
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        />
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-lg bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-[32px] sm:rounded-[32px] p-8 shadow-2xl overflow-hidden"
        >
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold">{title}</h2>
            <button onClick={onClose} className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center text-zinc-400">
              <X size={20} />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);

// --- Main App ---

export default function App() {
  const [settings, setSettings] = useState<UserSettings>(() => {
    const saved = localStorage.getItem("yoursos_settings") || localStorage.getItem("safecircle_settings");
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  const [step, setStep] = useState(settings.onboardingComplete ? 5 : 0);
  const [isSOSActive, setIsSOSActive] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  const startRecordingVoice = () => {
    setIsRecordingVoice(true);
    setTimeout(() => {
      setIsRecordingVoice(false);
      // In a real app, we'd use speech-to-text here
      if (!settings.codeWord) updateSettings({ codeWord: "ПОМОГИТЕ" });
    }, 3000);
  };
  const [simulationPhase, setSimulationPhase] = useState<"sms" | "call">("sms");
  const [isAutoMessagePlaying, setIsAutoMessagePlaying] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [showMedical, setShowMedical] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [currentTab, setCurrentTab] = useState<"home" | "contacts" | "settings">("home");
  const countdownRef = useRef<NodeJS.Timeout | null>(null);

  // Persistence
  useEffect(() => {
    localStorage.setItem("yoursos_settings", JSON.stringify(settings));
  }, [settings]);

  // Location tracking
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.error("Location error:", err)
      );
    }
  }, []);

  // SOS Logic
  const triggerSOS = useCallback(() => {
    if (isSOSActive) return;
    setIsSOSActive(true);
    setCountdown(5);
    
    countdownRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current!);
          executeSOS();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [isSOSActive]);

  const cancelSOS = () => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    setIsSOSActive(false);
    setCountdown(5);
  };

  const executeSOS = () => {
    setIsSOSActive(false);
    setIsSimulating(true);
    setIsRecording(true);
    setSimulationPhase("sms");
    
    // Phase 1: Simulate SMS sending
    if (!settings.isKidMode) {
      setTimeout(() => {
        setSimulationPhase("call");
      }, 5000);
    } else {
      // In Kid Mode, we stay on the SMS screen
      setSimulationPhase("sms");
      setTimeout(() => {
        // Just a placeholder to ensure no transition happens
      }, 5000);
    }
  };

  // Simulation Auto-Start Message (Silence Detection)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isSimulating && simulationPhase === "call" && !isAutoMessagePlaying) {
      // If user doesn't speak/interact for 10 seconds, play auto-message
      timer = setTimeout(() => {
        setIsAutoMessagePlaying(true);
      }, 10000);
    }
    return () => clearTimeout(timer);
  }, [isSimulating, simulationPhase, isAutoMessagePlaying]);

  // Voice Detection (Simplified)
  useEffect(() => {
    if (!settings.voiceEnabled || !settings.onboardingComplete) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.lang = "ru-RU";
    
    recognition.onresult = (event: any) => {
      const last = event.results.length - 1;
      const text = event.results[last][0].transcript.toLowerCase();
      
      // Activation
      if (settings.codeWord && text.includes(settings.codeWord.toLowerCase()) && !isSOSActive) {
        triggerSOS();
      }
      
      // Cancellation
      if (isSOSActive && settings.cancelWord && text.includes(settings.cancelWord.toLowerCase())) {
        cancelSOS();
      }
    };

    recognition.start();
    return () => recognition.stop();
  }, [settings.voiceEnabled, settings.codeWord, settings.cancelWord, settings.onboardingComplete, triggerSOS, isSOSActive]);

  // --- Onboarding Steps ---

  const nextStep = () => setStep((s) => s + 1);
  const prevStep = () => setStep((s) => s - 1);

  const updateSettings = (updates: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  };

  const addContact = (contact: Contact) => {
    const exists = settings.contacts.find(c => c.id === contact.id);
    if (exists) {
      updateSettings({ contacts: settings.contacts.map(c => c.id === contact.id ? contact : c) });
    } else {
      updateSettings({ contacts: [...settings.contacts, contact] });
    }
  };

  const removeContact = (id: string) => {
    updateSettings({ contacts: settings.contacts.filter((c) => c.id !== id) });
  };

  const updateMedical = (updates: Partial<MedicalCard>) => {
    updateSettings({ medicalCard: { ...settings.medicalCard, ...updates } });
  };

  // --- Render ---

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-red-600/30">
      <AnimatePresence mode="wait">
        {/* Step 0: Welcome (PDF Page 2) */}
        {step === 0 && (
          <motion.div
            key="step0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col p-8 min-h-screen bg-black"
          >
            <div className="text-center mt-12 mb-12">
              <h1 className="text-4xl font-black mb-4 tracking-tight leading-tight">Добро пожаловать в<br />YourSOS</h1>
              <p className="text-zinc-500 text-sm font-medium leading-relaxed px-4">
                Настройте способы вызова помощи:<br />Голос и физические кнопки.
              </p>
            </div>

            <div className="space-y-6 mb-auto">
              {/* Voice ID Setup Card */}
              <div className="bg-zinc-900/50 border border-zinc-800 p-8 rounded-[32px] flex items-center gap-6">
                <div className="w-16 h-16 bg-white text-black rounded-2xl flex items-center justify-center shrink-0">
                  <Mic size={32} />
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-black mb-1">Голосовая активация</h3>
                  <p className="text-zinc-500 text-xs font-bold mb-4">(Используйте кодовое слово)</p>
                  <Button variant="outline" onClick={() => setStep(1)} className="py-2 px-6 rounded-xl text-xs">Настроить</Button>
                </div>
              </div>

              {/* Volume Buttons Card */}
              <div className="bg-zinc-900/50 border border-zinc-800 p-8 rounded-[32px] flex items-center gap-6">
                <div className="w-16 h-16 bg-white text-black rounded-2xl flex items-center justify-center shrink-0">
                  <div className="flex items-center gap-1">
                    <Volume2 size={32} />
                    <span className="text-2xl font-black">+</span>
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-black mb-1">Кнопки громкости</h3>
                  <p className="text-zinc-500 text-xs font-bold mb-4">(Удерживайте 3 сек)</p>
                  <Button variant="outline" className="py-2 px-6 rounded-xl text-xs">Активировать</Button>
                </div>
              </div>
            </div>

            <Button onClick={() => setStep(2)} className="w-full py-5 text-lg mt-8 rounded-[24px]">
              Продолжить
            </Button>
          </motion.div>
        )}

        {/* Step 1: Voice ID Setup (PDF Page 1) */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col p-8 min-h-screen bg-black items-center"
          >
            <h2 className="text-3xl font-black mt-12 mb-12">Голосовая активация</h2>
            
            <div className="relative mb-8">
              <div className="absolute inset-0 bg-red-600/20 blur-3xl rounded-full" />
              <button 
                onClick={startRecordingVoice}
                className="relative w-40 h-40 bg-zinc-900/80 border-4 border-zinc-800 rounded-full flex items-center justify-center active:scale-95 transition-transform"
              >
                <Mic size={64} className={cn("text-red-600", isRecordingVoice && "animate-pulse")} />
                {isRecordingVoice && (
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1.2, opacity: 1 }}
                    className="absolute inset-0 border-4 border-red-600 rounded-full"
                  />
                )}
              </button>
            </div>

            <div className="w-full space-y-6 mb-auto">
              <div className="space-y-2">
                <p className="text-zinc-500 text-center font-bold text-sm leading-relaxed px-4">
                  Введите или запишите кодовое слово для активации SOS
                </p>
                <Input 
                  placeholder="Напр. ПОМОГИТЕ" 
                  value={settings.codeWord} 
                  onChange={(v) => updateSettings({ codeWord: v })} 
                  className="text-center"
                />
              </div>

              <div className="space-y-2">
                <p className="text-zinc-500 text-center font-bold text-sm leading-relaxed px-4">
                  Слово для отмены (по умолчанию "Отмена")
                </p>
                <Input 
                  placeholder="Напр. ОТМЕНА" 
                  value={settings.cancelWord} 
                  onChange={(v) => updateSettings({ cancelWord: v })} 
                  className="text-center"
                />
              </div>
            </div>

            <div className="w-full flex gap-3 mt-8">
              <Button 
                variant="secondary" 
                onClick={() => settings.onboardingComplete ? setStep(5) : setStep(0)} 
                className="flex-1"
              >
                Назад
              </Button>
              <Button 
                onClick={() => settings.onboardingComplete ? setStep(5) : setStep(2)} 
                disabled={!settings.codeWord}
                className="flex-[2]"
              >
                {settings.onboardingComplete ? "Сохранить" : "Продолжить"}
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 2: Emergency Contacts (PDF Page 3) */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col p-8 min-h-screen bg-black"
          >
            <h2 className="text-3xl font-black text-center mt-12 mb-12">Доверенные контакты</h2>
            
            <div className="space-y-8 mb-auto">
              {!settings.isKidMode && (
                <div>
                  <h3 className="text-red-600 font-black uppercase tracking-widest text-xs mb-4">Службы спасения Казахстана</h3>
                  <div className="bg-zinc-900/50 border border-zinc-800 rounded-[32px] overflow-hidden">
                    {[
                      { code: "102", label: "полиция", icon: Siren },
                      { code: "103", label: "скорая помощь", icon: Heart },
                      { code: "112", label: "служба спасения", icon: Siren }
                    ].map((service, i) => (
                      <div key={service.code} className={cn("p-6 flex items-center justify-between", i !== 2 && "border-bottom border-zinc-800")}>
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-white/10 text-white rounded-2xl flex items-center justify-center">
                            <service.icon size={24} />
                          </div>
                          <div>
                            <p className="font-black text-xl leading-none">{service.code}</p>
                            <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">{service.label}</p>
                          </div>
                        </div>
                        <button className="w-12 h-12 bg-zinc-800 rounded-2xl flex items-center justify-center text-white">
                          <Phone size={20} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-white font-black uppercase tracking-widest text-xs mb-4">Личные контакты</h3>
                <div className="space-y-4">
                  {settings.contacts.map((contact, i) => (
                    <div key={contact.id} className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-[32px] flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Phone size={24} className="text-white" />
                        <div>
                          <p className="font-black text-lg">{contact.name || `Контакт ${i + 1}`}:</p>
                          <p className="text-sm font-bold text-zinc-500">{contact.phone}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => { setEditingContact(contact); setStep(3); }} className="p-2 text-zinc-500 hover:text-white"><Settings size={20} /></button>
                        <button onClick={() => removeContact(contact.id)} className="p-2 text-red-600 hover:text-red-500"><Trash2 size={20} /></button>
                      </div>
                    </div>
                  ))}
                  
                  <button 
                    onClick={() => { setEditingContact(null); setStep(3); }}
                    className="w-full flex flex-col items-center gap-4 py-8"
                  >
                    <div className="w-16 h-16 bg-zinc-900 border-2 border-zinc-800 rounded-[24px] flex items-center justify-center text-zinc-500">
                      <Plus size={32} />
                    </div>
                    <span className="font-black text-zinc-500 uppercase tracking-widest text-xs">Добавить контакт</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-8">
              {settings.contacts.length === 0 && (
                <p className="text-red-500 text-[10px] font-bold uppercase text-center mb-4">Добавьте хотя бы один контакт для продолжения</p>
              )}
              <div className="flex gap-3">
                <Button 
                  variant="secondary" 
                  onClick={() => setStep(1)} 
                  className="flex-1 py-5 rounded-[24px]"
                >
                  Назад
                </Button>
                <Button 
                  onClick={() => setStep(5)} 
                  disabled={settings.contacts.length === 0}
                  className="flex-[2] py-5 text-lg rounded-[24px]"
                >
                  Продолжить
                </Button>
              </div>
            </div>
          </motion.div>
        )}
        {/* Step 3: Add/Edit Contact Form */}
        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col p-8 min-h-screen bg-black"
          >
            <h2 className="text-3xl font-black text-center mt-12 mb-12">
              {editingContact ? "Изменить контакт" : "Добавить контакт"}
            </h2>
            <AddContactForm 
              initialData={editingContact || undefined}
              onAdd={(c) => { addContact(c); setStep(2); }} 
            />
            <Button variant="ghost" onClick={() => setStep(2)} className="mt-4">Назад</Button>
          </motion.div>
        )}

        {/* Step 4: Medical Card & Service */}
        {step === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col p-8 min-h-screen"
          >
            <h2 className="text-3xl font-black mb-2 text-center mt-12">Мед. карта</h2>
            <p className="text-zinc-500 mb-8 text-center font-bold uppercase tracking-widest text-xs">Эта информация поможет врачам.</p>
            
            <div className="mb-auto space-y-4 overflow-y-auto max-h-[65vh] pr-2">
              <Input 
                label="Группа крови" 
                placeholder="напр. A+ (II)" 
                value={settings.medicalCard.bloodType} 
                onChange={(v) => updateMedical({ bloodType: v })} 
              />
              <Input 
                label="Аллергии" 
                placeholder="напр. Пенициллин" 
                value={settings.medicalCard.allergies} 
                onChange={(v) => updateMedical({ allergies: v })} 
              />
              <Input 
                label="Заболевания" 
                placeholder="напр. Диабет" 
                value={settings.medicalCard.conditions} 
                onChange={(v) => updateMedical({ conditions: v })} 
              />
            </div>

            <div className="flex gap-3 mt-8">
              <Button variant="secondary" onClick={prevStep} className="flex-1">Назад</Button>
              <Button onClick={() => {
                updateSettings({ onboardingComplete: true });
                setStep(5);
              }} className="flex-[2]">Завершить</Button>
            </div>
          </motion.div>
        )}

        {/* Step 5: Main SOS Screen (PDF Page 4) */}
        {step === 5 && (
          <motion.div
            key="step5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col min-h-screen bg-black relative"
          >
            {/* Header */}
            <div className="p-12 text-center">
              <h2 className="text-2xl font-black tracking-tighter leading-tight uppercase">
                НАЖМИТЕ ИЛИ<br />ИСПОЛЬЗУЙТЕ ГОЛОС
              </h2>
            </div>

            {/* Service Selection (Hidden in Kid Mode) */}
            {!settings.isKidMode && (
              <div className="px-8 mb-4">
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest text-center mb-2">Служба по умолчанию</p>
                <div className="bg-zinc-900/50 p-2 rounded-[24px] border border-zinc-800 flex gap-2">
                  {(["112", "102", "103"] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => updateSettings({ defaultService: s })}
                      className={cn(
                        "flex-1 py-2 rounded-[18px] font-black text-xs transition-all",
                        settings.defaultService === s 
                          ? "bg-red-600 text-white" 
                          : "text-zinc-500"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Main SOS Button */}
            <div className="flex-1 flex items-center justify-center">
              <div className="relative">
                <motion.div
                  animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.6, 0.3] }}
                  transition={{ duration: 3, repeat: Infinity }}
                  className="absolute inset-0 bg-red-600 blur-[80px] rounded-full"
                />
                <button
                  onClick={triggerSOS}
                  className="relative w-56 h-56 bg-red-900/80 border-8 border-red-600/20 rounded-full flex items-center justify-center shadow-[0_0_100px_rgba(220,38,38,0.3)] active:scale-90 transition-transform"
                >
                  <span className="text-5xl font-black tracking-tighter text-white">SOS</span>
                </button>
              </div>
            </div>

            {/* Bottom Navigation */}
            <div className="p-8 pb-10">
              <div className="h-[2px] bg-zinc-900 mb-6 flex">
                <motion.div 
                  className={cn(
                    "h-full bg-white w-1/3 transition-all duration-300",
                    currentTab === "home" ? "translate-x-0" : currentTab === "contacts" ? "translate-x-full" : "translate-x-[200%]"
                  )}
                />
              </div>
              <div className="flex justify-between items-center px-4 pt-2">
                <button 
                  onClick={() => setCurrentTab("home")}
                  className={cn("flex flex-col items-center gap-1.5 transition-colors", currentTab === "home" ? "text-white" : "text-zinc-600")}
                >
                  <Siren size={24} />
                  <span className="text-[9px] font-black uppercase tracking-widest">ГЛАВНАЯ</span>
                </button>
                <button 
                  onClick={() => setCurrentTab("contacts")}
                  className={cn("flex flex-col items-center gap-1.5 transition-colors", currentTab === "contacts" ? "text-white" : "text-zinc-600")}
                >
                  <UserPlus size={24} />
                  <span className="text-[9px] font-black uppercase tracking-widest">КОНТАКТЫ</span>
                </button>
                <button 
                  onClick={() => setCurrentTab("settings")}
                  className={cn("flex flex-col items-center gap-1.5 transition-colors", currentTab === "settings" ? "text-white" : "text-zinc-600")}
                >
                  <Settings size={24} />
                  <span className="text-[9px] font-black uppercase tracking-widest">НАСТРОЙКИ</span>
                </button>
              </div>
            </div>

            {/* Tab Overlays */}
            <AnimatePresence>
              {currentTab === "contacts" && (
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  className="fixed inset-0 bg-black z-50 p-8 pt-20 overflow-y-auto"
                >
                  <button onClick={() => setCurrentTab("home")} className="absolute top-8 right-8 text-zinc-500"><X size={32} /></button>
                  <h2 className="text-3xl font-black mb-12">Доверенные контакты</h2>
                  <div className="space-y-4">
                    {settings.contacts.map(c => (
                      <div key={c.id} className="bg-zinc-900 p-6 rounded-[32px] border border-zinc-800 flex items-center justify-between">
                        <div>
                          <p className="font-black text-xl">{c.name}</p>
                          <p className="text-sm font-bold text-zinc-500">{c.phone}</p>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => { setEditingContact(c); setStep(3); }} className="text-zinc-500"><Settings size={24} /></button>
                          <button onClick={() => removeContact(c.id)} className="text-red-600"><Trash2 size={24} /></button>
                        </div>
                      </div>
                    ))}
                    <AddContactForm onAdd={addContact} />
                  </div>
                </motion.div>
              )}

              {currentTab === "settings" && (
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  className="fixed inset-0 bg-black z-50 p-8 pt-20 overflow-y-auto"
                >
                  <button onClick={() => setCurrentTab("home")} className="absolute top-8 right-8 text-zinc-500"><X size={32} /></button>
                  <h2 className="text-3xl font-black mb-12">Настройки</h2>
                  <div className="space-y-6">
                    <div className="bg-zinc-900 p-6 rounded-[32px] border border-zinc-800">
                      <h3 className="text-sm font-black text-zinc-500 uppercase mb-4">Голосовые команды</h3>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="font-bold">Голосовая активация</span>
                          <button 
                            onClick={() => updateSettings({ voiceEnabled: !settings.voiceEnabled })}
                            className={cn("w-12 h-6 rounded-full relative transition-colors", settings.voiceEnabled ? "bg-red-600" : "bg-zinc-800")}
                          >
                            <motion.div animate={{ x: settings.voiceEnabled ? 24 : 4 }} className="absolute top-1 w-4 h-4 bg-white rounded-full" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-zinc-800/50">
                          <div className="flex flex-col">
                            <span className="font-bold">Детский режим</span>
                            <span className="text-[10px] text-zinc-500">Без звонка в 112, только родителям</span>
                          </div>
                          <button 
                            onClick={() => updateSettings({ isKidMode: !settings.isKidMode })}
                            className={cn("w-12 h-6 rounded-full relative transition-colors", settings.isKidMode ? "bg-blue-600" : "bg-zinc-800")}
                          >
                            <motion.div animate={{ x: settings.isKidMode ? 24 : 4 }} className="absolute top-1 w-4 h-4 bg-white rounded-full" />
                          </button>
                        </div>
                        <div className="space-y-3 pt-2">
                          <Input 
                            label="Кодовое слово SOS" 
                            value={settings.codeWord} 
                            onChange={(v) => updateSettings({ codeWord: v })} 
                          />
                          <Input 
                            label="Слово отмены" 
                            value={settings.cancelWord} 
                            onChange={(v) => updateSettings({ cancelWord: v })} 
                          />
                        </div>
                        <Button variant="outline" onClick={() => setStep(1)} className="w-full mt-2 py-2 text-xs">Перезаписать голос</Button>
                      </div>
                    </div>

                    <div className="bg-zinc-900 p-6 rounded-[32px] border border-zinc-800">
                      <h3 className="text-sm font-black text-zinc-500 uppercase mb-4">Мед. информация</h3>
                      <div className="space-y-2">
                        <p className="text-xs text-zinc-500 font-bold">Группа крови: {settings.medicalCard.bloodType || "Не указана"}</p>
                        <p className="text-xs text-zinc-500 font-bold">Аллергии: {settings.medicalCard.allergies || "Нет"}</p>
                      </div>
                      <Button variant="outline" onClick={() => setShowMedical(true)} className="w-full mt-4 py-2 text-xs">Редактировать мед. карту</Button>
                    </div>

                    <Button variant="ghost" onClick={() => {
                      if(confirm("Вы уверены, что хотите сбросить все настройки?")) {
                        localStorage.removeItem("yoursos_settings");
                        localStorage.removeItem("safecircle_settings");
                        window.location.reload();
                      }
                    }} className="w-full text-red-600 font-bold">
                      СБРОСИТЬ ВСЕ ДАННЫЕ
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Modals */}
            <Modal isOpen={showMedical} onClose={() => setShowMedical(false)} title="Мед. карта">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-zinc-800/50 p-3 rounded-xl">
                    <p className="text-[10px] text-zinc-500 uppercase font-bold">Группа крови</p>
                    <p className="font-semibold">{settings.medicalCard.bloodType || "Не указана"}</p>
                  </div>
                  <div className="bg-zinc-800/50 p-3 rounded-xl">
                    <p className="text-[10px] text-zinc-500 uppercase font-bold">Служба</p>
                    <p className="font-semibold">{settings.defaultService}</p>
                  </div>
                </div>
                <div className="bg-zinc-800/50 p-3 rounded-xl">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold">Аллергии</p>
                  <p className="font-semibold">{settings.medicalCard.allergies || "Нет"}</p>
                </div>
                <div className="bg-zinc-800/50 p-3 rounded-xl">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold">Заболевания</p>
                  <p className="font-semibold">{settings.medicalCard.conditions || "Нет"}</p>
                </div>
                <Button variant="secondary" onClick={() => { setShowMedical(false); setStep(4); }} className="w-full">
                  Редактировать
                </Button>
              </div>
            </Modal>

            <Modal isOpen={showSettings} onClose={() => setShowSettings(false)} title="Настройки">
              <div className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-zinc-500 uppercase">Управление</h3>
                  <button 
                    onClick={() => updateSettings({ buttonEnabled: !settings.buttonEnabled })}
                    className="w-full flex items-center justify-between bg-zinc-800/30 p-4 rounded-xl border border-zinc-800"
                  >
                    <div className="flex items-center gap-3">
                      <Power size={18} className={settings.buttonEnabled ? "text-green-500" : "text-zinc-500"} />
                      <span>Кнопка SOS</span>
                    </div>
                    <div className={cn(
                      "w-12 h-6 rounded-full relative transition-colors",
                      settings.buttonEnabled ? "bg-red-600" : "bg-zinc-700"
                    )}>
                      <div className={cn(
                        "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                        settings.buttonEnabled ? "left-7" : "left-1"
                      )} />
                    </div>
                  </button>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-zinc-500 uppercase">Доверенные контакты</h3>
                  {settings.contacts.map(c => (
                    <div key={c.id} className="flex justify-between items-center bg-zinc-800/30 p-3 rounded-xl border border-zinc-800">
                      <span>{c.name}</span>
                      <span className="text-xs text-zinc-500">{c.phone}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-4">
                  <Button variant="secondary" onClick={() => { setShowSettings(false); setStep(2); }} className="w-full justify-start">
                    <Mic size={18} /> Изменить кодовое слово
                  </Button>
                  <Button variant="secondary" onClick={() => { setShowSettings(false); setStep(3); }} className="w-full justify-start">
                    <UserPlus size={18} /> Управление контактами
                  </Button>
                  <Button variant="ghost" onClick={() => {
                    if(confirm("Вы уверены, что хотите сбросить все настройки?")) {
                      localStorage.removeItem("guardianvoice_settings");
                      window.location.reload();
                    }
                  }} className="w-full text-red-500">
                    Сбросить настройки
                  </Button>
                </div>
              </div>
            </Modal>

            {/* SOS Overlay */}
            <AnimatePresence>
              {isSOSActive && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black z-[100] flex flex-col items-center justify-center p-8"
                >
                  <motion.div
                    animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1, repeat: Infinity }}
                    className="absolute inset-0 bg-red-600/10"
                  />
                  
                  <h2 className="text-4xl font-black mb-4 text-red-600 uppercase">
                    {settings.isKidMode ? "ДЕТСКИЙ SOS" : "SOS АКТИВАЦИЯ"}
                  </h2>
                  <p className="text-zinc-400 mb-12 text-center">
                    {settings.isKidMode 
                      ? "Уведомление родителей через:" 
                      : "Вызов экстренных служб через:"}
                  </p>
                  
                  <div className="text-9xl font-black mb-16 tabular-nums">
                    {countdown}
                  </div>
                  
                  <Button variant="secondary" onClick={cancelSOS} className="w-full max-w-xs py-5 text-xl bg-zinc-900 border border-zinc-800">
                    ОТМЕНА
                  </Button>
                  
                  <p className="mt-8 text-zinc-600 text-xs text-center leading-relaxed">
                    Скажите <span className="text-white font-bold">"{settings.cancelWord}"</span> или нажмите отмену.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Simulation Overlay */}
            <AnimatePresence>
              {isSimulating && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="fixed inset-0 bg-zinc-950 z-[200] flex flex-col"
                >
                  {simulationPhase === "sms" || settings.isKidMode ? (
                    <div className="flex-1 flex flex-col bg-zinc-950">
                      {/* Messenger Header */}
                      <div className="p-6 pt-12 border-b border-zinc-900 flex items-center gap-4 bg-zinc-950/50 backdrop-blur-md sticky top-0 z-10">
                        <div className="w-12 h-12 bg-red-600/20 text-red-500 rounded-full flex items-center justify-center border border-red-600/30">
                          <AlertTriangle size={24} />
                        </div>
                        <div>
                          <h2 className="text-lg font-black uppercase tracking-tight">Экстренная рассылка</h2>
                          <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Активно</p>
                          </div>
                        </div>
                      </div>
                      
                      {/* Chat Messages */}
                      <div className="flex-1 p-6 space-y-6 overflow-y-auto">
                        {settings.contacts.map((contact, i) => (
                          <motion.div 
                            key={contact.id}
                            initial={{ opacity: 0, y: 20, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ delay: i * 1.2, duration: 0.4 }}
                            className="flex flex-col items-end"
                          >
                            <div className={cn("p-4 rounded-3xl rounded-tr-none max-w-[85%] text-sm font-medium shadow-xl", settings.isKidMode ? "bg-blue-600 text-white shadow-blue-900/20" : "bg-red-600 text-white shadow-red-900/20")}>
                              {settings.isKidMode 
                                ? `ВНИМАНИЕ: Опасность угрожает! Мои координаты: ${location ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : "определяются..."}`
                                : `SOS! Мне нужна помощь. Мои координаты: ${location ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : "определяются..."}`}
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-[9px] text-zinc-600 font-black uppercase tracking-widest">Получатель: {contact.name}</span>
                              <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: i * 1.2 + 0.6 }}
                                className="flex items-center gap-0.5"
                              >
                                <CheckCircle2 size={12} className="text-blue-500" />
                                <CheckCircle2 size={12} className="text-blue-500 -ml-1.5" />
                              </motion.div>
                            </div>
                          </motion.div>
                        ))}

                        {/* Audio Recording Prototype Indicator */}
                        {isRecording && (
                          <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl flex items-center gap-3 mx-auto max-w-xs"
                          >
                            <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
                            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Идет запись окружения...</span>
                          </motion.div>
                        )}
                      </div>

                      {/* Messenger Footer */}
                      <div className="p-6 pb-12 bg-zinc-950 border-t border-zinc-900">
                        <div className="bg-zinc-900/50 rounded-2xl p-4 flex items-center justify-between border border-zinc-800">
                          <span className="text-xs text-zinc-500 font-bold italic">
                            {settings.isKidMode ? "Родители уведомлены" : "Все сообщения доставлены"}
                          </span>
                          <div className="flex gap-2">
                            <div className={cn("w-2 h-2 rounded-full", settings.isKidMode ? "bg-blue-500" : "bg-blue-500")} />
                            <div className={cn("w-2 h-2 rounded-full opacity-50", settings.isKidMode ? "bg-blue-500" : "bg-blue-500")} />
                          </div>
                        </div>
                        {settings.isKidMode && (
                          <Button 
                            variant="secondary" 
                            onClick={() => setIsSimulating(false)} 
                            className="w-full mt-4 bg-zinc-800 border-zinc-700"
                          >
                            Закрыть
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-between p-12 bg-gradient-to-b from-zinc-900 to-black">
                      <div className="text-center mt-12">
                        <div className="w-24 h-24 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-6 border-2 border-zinc-700">
                          <Phone size={48} className={cn("text-zinc-400", isAutoMessagePlaying && "text-red-500 animate-pulse")} />
                        </div>
                        <h2 className="text-3xl font-bold mb-2">Служба {settings.defaultService}</h2>
                        <p className="text-red-500 font-medium animate-pulse">
                          {isAutoMessagePlaying ? "Воспроизведение сообщения..." : "Экстренный вызов..."}
                        </p>
                      </div>

                      {isAutoMessagePlaying && (
                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="bg-red-600/10 border border-red-600/30 p-6 rounded-3xl max-w-xs text-center"
                        >
                          <p className="text-xs text-red-500 font-bold uppercase mb-2 flex items-center justify-center gap-2">
                            <Volume2 size={14} /> Передается диспетчеру:
                          </p>
                          <p className="text-sm italic text-zinc-300 leading-relaxed">
                            "Внимание! Это автоматическое сообщение YourSOS. Пользователь не может говорить. Местоположение: {location ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : "определяется"}. Требуется помощь!"
                          </p>
                        </motion.div>
                      )}

                      <div className="w-full space-y-8">
                        <div className="grid grid-cols-3 gap-4">
                          <div className="flex flex-col items-center gap-2">
                            <div className="w-14 h-14 bg-zinc-800 rounded-full flex items-center justify-center text-white">
                              <Mic size={24} />
                            </div>
                            <span className="text-[10px] text-zinc-500 uppercase font-bold">Mute</span>
                          </div>
                          <button 
                            onClick={() => setIsAutoMessagePlaying(!isAutoMessagePlaying)}
                            className={cn(
                              "flex flex-col items-center gap-2 transition-all",
                              isAutoMessagePlaying ? "scale-110" : "opacity-70"
                            )}
                          >
                            <div className={cn(
                              "w-14 h-14 rounded-full flex items-center justify-center transition-colors",
                              isAutoMessagePlaying ? "bg-red-600 text-white" : "bg-zinc-800 text-white"
                            )}>
                              <Volume2 size={24} />
                            </div>
                            <span className={cn(
                              "text-[10px] uppercase font-bold",
                              isAutoMessagePlaying ? "text-red-500" : "text-zinc-500"
                            )}>Auto-Msg</span>
                          </button>
                          <div className="flex flex-col items-center gap-2">
                            <div className="w-14 h-14 bg-zinc-800 rounded-full flex items-center justify-center text-white">
                              <Smartphone size={24} />
                            </div>
                            <span className="text-[10px] text-zinc-500 uppercase font-bold">Speaker</span>
                          </div>
                        </div>

                        <button 
                          onClick={() => {
                            setIsSimulating(false);
                            setIsAutoMessagePlaying(false);
                            setIsRecording(false);
                          }}
                          className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-red-600/20 active:scale-90 transition-transform"
                        >
                          <X size={32} className="text-white" />
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Sub-components ---

function AddContactForm({ onAdd, initialData }: { onAdd: (c: Contact) => void, initialData?: Contact }) {
  const [isOpen, setIsOpen] = useState(!!initialData);
  const [name, setName] = useState(initialData?.name || "");
  const [phone, setPhone] = useState(initialData?.phone || "");
  const [messengerPhone, setMessengerPhone] = useState(initialData?.messengerPhone || "");

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setPhone(initialData.phone);
      setMessengerPhone(initialData.messengerPhone || "");
      setIsOpen(true);
    }
  }, [initialData]);

  const handleSubmit = () => {
    if (name && phone) {
      onAdd({ id: initialData?.id || Date.now().toString(), name, phone, messengerPhone });
      setName("");
      setPhone("");
      setMessengerPhone("");
      setIsOpen(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="w-full py-4 border-2 border-dashed border-zinc-800 rounded-2xl text-zinc-500 flex items-center justify-center gap-2 hover:border-zinc-700 hover:text-zinc-400 transition-all"
      >
        <Plus size={20} /> Добавить контакт
      </button>
    );
  }

  return (
    <div className="bg-zinc-900 p-5 rounded-2xl border border-zinc-800 space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="font-bold">{initialData ? "Изменить контакт" : "Новый контакт"}</h3>
        <button onClick={() => setIsOpen(false)} className="text-zinc-500"><X size={20} /></button>
      </div>
      <Input placeholder="Имя" value={name} onChange={setName} />
      <Input placeholder="Телефон" value={phone} onChange={setPhone} type="tel" />
      <Input placeholder="Телефон в мессенджере (опц.)" value={messengerPhone} onChange={setMessengerPhone} type="tel" />
      <Button onClick={handleSubmit} className="w-full">Сохранить</Button>
    </div>
  );
}
