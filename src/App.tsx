import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Volume2 } from "lucide-react";
import {
  LEGACY_SETTINGS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  type AppTab,
  type Contact,
  type EmergencyTrigger,
  type MedicalCard,
  type OnboardingStep,
  type SimulationPhase,
  type SosPhase,
  type UserSettings,
} from "./types";
import {
  buildAutoVoiceMessage,
  buildSosMessage,
  normalizeSpeech,
} from "./lib/format";
import {
  clearRecordings,
  deleteRecording,
  getRecordings,
  type RecordingEntry,
} from "./lib/recordingsDb";
import { useGeolocation } from "./hooks/useGeolocation";
import { useVoiceCommands } from "./hooks/useVoiceCommands";
import { useEvidenceRecorder } from "./hooks/useEvidenceRecorder";
import { PhoneFrame, type VolumeButton } from "./components/PhoneFrame";
import { WelcomeScreen } from "./components/WelcomeScreen";
import { VoiceSetupScreen } from "./components/VoiceSetupScreen";
import {
  ContactEditorHeader,
  ContactsScreen,
} from "./components/ContactsScreen";
import { ContactForm } from "./components/ContactForm";
import { MedicalScreen } from "./components/MedicalScreen";
import { HomeScreen } from "./components/HomeScreen";
import {
  CountdownOverlay,
  EmergencyOverlay,
} from "./components/EmergencyOverlays";

const VOLUME_HOLD_MS = 3000;

export default function App() {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [step, setStep] = useState<OnboardingStep>(() =>
    settings.onboardingComplete ? 5 : 0,
  );
  const [currentTab, setCurrentTab] = useState<AppTab>("home");
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [contactReturnStep, setContactReturnStep] = useState<OnboardingStep>(2);

  const [phase, setPhaseState] = useState<SosPhase>("idle");
  const phaseRef = useRef<SosPhase>("idle");
  const [countdown, setCountdown] = useState(5);
  const [triggerSource, setTriggerSource] = useState<EmergencyTrigger | null>(null);
  const [simulationPhase, setSimulationPhase] = useState<SimulationPhase>("sms");
  const [openedContacts, setOpenedContacts] = useState<Record<string, boolean>>({});
  const [isAutoMessagePlaying, setIsAutoMessagePlaying] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [audioMuted, setAudioMuted] = useState(false);
  const [autoCallArmed, setAutoCallArmed] = useState(true);
  const [interactionTick, setInteractionTick] = useState(0);

  const [recordings, setRecordings] = useState<RecordingEntry[]>([]);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [holdButton, setHoldButton] = useState<VolumeButton | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);

  const settingsRef = useRef(settings);
  const stepRef = useRef(step);
  settingsRef.current = settings;
  stepRef.current = step;

  const setPhase = useCallback((next: SosPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Persist settings (backward compatible with the prototype keys).
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage can be unavailable in private mode — the app still works in memory.
    }
  }, [settings]);

  // Real geolocation: watchPosition + manual refresh.
  const geo = useGeolocation();
  const { refresh: refreshGeo } = geo;

  // Load evidence archive from IndexedDB.
  useEffect(() => {
    let cancelled = false;
    getRecordings()
      .then((list) => {
        if (!cancelled) setRecordings(list);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const mergeRecording = useCallback((entry: RecordingEntry) => {
    setRecordings((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)]);
  }, []);

  const handleEvidenceSaved = useCallback(
    (entry: RecordingEntry) => {
      mergeRecording(entry);
      showToast(
        entry.kind === "audio"
          ? "Аудиозапись SOS сохранена в архив"
          : "Видеозапись SOS сохранена в архив",
      );
    },
    [mergeRecording, showToast],
  );

  const handleEvidenceError = useCallback(
    (message: string) => showToast(message),
    [showToast],
  );

  const evidence = useEvidenceRecorder({
    onSaved: handleEvidenceSaved,
    onError: handleEvidenceError,
  });
  const {
    start: startEvidence,
    stop: stopEvidence,
    setAudioEnabled: setEvidenceAudioEnabled,
  } = evidence;

  // Latest emergency handlers are exposed to the voice recognizer via refs.
  const triggerSOSRef = useRef<((source?: EmergencyTrigger) => void) | null>(null);
  const cancelCountdownRef = useRef<((source?: "button" | "voice") => void) | null>(null);
  const endEmergencyRef = useRef<(() => void) | null>(null);

  const handleVoicePhrase = useCallback(
    (text: string) => {
      const norm = normalizeSpeech(text);
      if (!norm) return;
      const current = settingsRef.current;
      const cancelWord = normalizeSpeech(current.cancelWord);

      if (cancelWord && norm.includes(cancelWord) && phaseRef.current !== "idle") {
        if (phaseRef.current === "countdown") {
          cancelCountdownRef.current?.("voice");
        } else {
          endEmergencyRef.current?.();
          showToast("Экстренный режим отменён голосовой командой");
        }
        return;
      }

      const codeWord = normalizeSpeech(current.codeWord);
      if (codeWord && norm.includes(codeWord) && phaseRef.current === "idle") {
        triggerSOSRef.current?.("voice");
      }
    },
    [showToast],
  );

  const voiceListeningEnabled =
    step === 5 && settings.onboardingComplete && settings.voiceEnabled;
  const voice = useVoiceCommands({
    enabled: voiceListeningEnabled,
    onPhrase: handleVoicePhrase,
  });

  /* ------------------------------ SOS lifecycle ----------------------------- */

  const triggerSOS = useCallback(
    (source: EmergencyTrigger = "button") => {
      if (phaseRef.current !== "idle") return;
      if (stepRef.current !== 5) return;
      const current = settingsRef.current;
      if (!current.onboardingComplete) return;
      if (source === "button" && !current.buttonEnabled) {
        showToast("Кнопка SOS отключена. Включите её в настройках.");
        return;
      }

      setTriggerSource(source);
      setCountdown(5);
      setPhase("countdown");
      refreshGeo();
      try {
        if (typeof navigator.vibrate === "function") navigator.vibrate([120, 60, 120]);
      } catch {
        // vibration is optional
      }
    },
    [refreshGeo, setPhase, showToast],
  );

  const beginEmergency = useCallback(() => {
    if (phaseRef.current !== "countdown") return;
    setPhase("active");
    setCountdown(0);
    setSimulationPhase("sms");
    setOpenedContacts({});
    setIsAutoMessagePlaying(false);
    setSpeakerOn(true);
    setAudioMuted(false);
    setAutoCallArmed(!settingsRef.current.isKidMode);
    setInteractionTick((tick) => tick + 1);
    refreshGeo();
    void startEvidence(true);
    try {
      if (typeof navigator.vibrate === "function") navigator.vibrate([300, 100, 300]);
    } catch {
      // vibration is optional
    }
  }, [refreshGeo, setPhase, startEvidence]);

  const cancelCountdown = useCallback(
    (source: "button" | "voice" = "button") => {
      if (phaseRef.current !== "countdown") return;
      setPhase("idle");
      setCountdown(5);
      setTriggerSource(null);
      showToast(source === "voice" ? "SOS отменён голосовой командой" : "SOS отменён");
    },
    [setPhase, showToast],
  );

  const endEmergency = useCallback(() => {
    const currentPhase = phaseRef.current;
    if (currentPhase === "idle") return;
    setPhase("idle");
    setCountdown(5);
    setSimulationPhase("sms");
    setOpenedContacts({});
    setIsAutoMessagePlaying(false);
    setSpeakerOn(true);
    setAudioMuted(false);
    setTriggerSource(null);
    setAutoCallArmed(true);
    setInteractionTick((tick) => tick + 1);
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    if (currentPhase === "active") {
      // Stops recording (or cancels a pending permission request) and saves the file.
      void stopEvidence();
    }
  }, [setPhase, stopEvidence]);

  triggerSOSRef.current = triggerSOS;
  cancelCountdownRef.current = cancelCountdown;
  endEmergencyRef.current = endEmergency;

  // 5-second countdown before activation.
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdown <= 0) {
      beginEmergency();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, countdown, beginEmergency]);

  // Auto-transition from SMS broadcast to the call screen after 5 seconds.
  useEffect(() => {
    if (
      phase !== "active" ||
      simulationPhase !== "sms" ||
      settings.isKidMode ||
      !autoCallArmed
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSimulationPhase("call");
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [phase, simulationPhase, settings.isKidMode, autoCallArmed]);

  // Silence detection: if the user does not interact on the call screen for 10 s,
  // the automatic voice message starts playing.
  useEffect(() => {
    if (
      phase !== "active" ||
      simulationPhase !== "call" ||
      settings.isKidMode ||
      isAutoMessagePlaying
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setSpeakerOn(true);
      setIsAutoMessagePlaying(true);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [
    phase,
    simulationPhase,
    settings.isKidMode,
    isAutoMessagePlaying,
    interactionTick,
  ]);

  const sosMessage = useMemo(
    () => buildSosMessage(settings, geo.coords, geo.accuracy),
    [settings, geo.coords, geo.accuracy],
  );
  const autoVoiceMessage = useMemo(
    () => buildAutoVoiceMessage(geo.coords, geo.accuracy),
    [geo.coords, geo.accuracy],
  );

  // Real text-to-speech for the auto message.
  useEffect(() => {
    if (
      phase !== "active" ||
      simulationPhase !== "call" ||
      !isAutoMessagePlaying ||
      !speakerOn
    ) {
      return;
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(autoVoiceMessage);
      utterance.lang = "ru-RU";
      utterance.rate = 0.95;
      utterance.pitch = 1;
      const russianVoice = synth
        .getVoices()
        .find((item) => item.lang?.toLowerCase().startsWith("ru"));
      if (russianVoice) utterance.voice = russianVoice;
      synth.speak(utterance);
    } catch {
      // If speech synthesis fails, the message remains visible on screen.
    }
    return () => {
      try {
        synth.cancel();
      } catch {
        // ignore
      }
    };
  }, [phase, simulationPhase, isAutoMessagePlaying, speakerOn, autoVoiceMessage]);

  /* -------------------------- Emergency UI handlers ------------------------- */

  const bumpInteraction = () => setInteractionTick((tick) => tick + 1);

  const handleToggleAutoMessage = () => {
    bumpInteraction();
    const next = !isAutoMessagePlaying;
    if (next) {
      setSpeakerOn(true);
      if (!("speechSynthesis" in window)) {
        showToast("Синтез речи не поддерживается — текст сообщения показан на экране");
      }
    }
    setIsAutoMessagePlaying(next);
  };

  const handleToggleMute = () => {
    bumpInteraction();
    const next = !audioMuted;
    setAudioMuted(next);
    setEvidenceAudioEnabled(!next);
  };

  const handleToggleSpeaker = () => {
    bumpInteraction();
    setSpeakerOn((value) => !value);
  };

  const handleGoToCall = () => {
    bumpInteraction();
    setSimulationPhase("call");
  };

  const handleBackToSms = () => {
    bumpInteraction();
    setAutoCallArmed(false);
    setIsAutoMessagePlaying(false);
    setSimulationPhase("sms");
  };

  const handleMarkContactOpened = (id: string) => {
    setOpenedContacts((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  /* ------------------------------ Volume buttons ---------------------------- */

  const handleVolumePress = useCallback(
    (button: VolumeButton) => {
      const current = settingsRef.current;
      if (!current.onboardingComplete) {
        showToast("Сначала завершите настройку приложения");
        return;
      }
      if (stepRef.current !== 5 || phaseRef.current !== "idle") return;
      if (!current.buttonEnabled) {
        showToast("Кнопки громкости отключены в настройках");
        return;
      }
      setHoldButton((prev) => prev ?? button);
    },
    [showToast],
  );

  const handleVolumeRelease = useCallback(() => {
    setHoldButton(null);
    setHoldProgress(0);
  }, []);

  useEffect(() => {
    if (!holdButton) {
      setHoldProgress(0);
      return;
    }
    const startedAt = performance.now();
    setHoldProgress(0);
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / VOLUME_HOLD_MS);
      setHoldProgress(progress);
      if (progress >= 1) {
        window.clearInterval(timer);
        setHoldButton(null);
        setHoldProgress(0);
        triggerSOSRef.current?.("volume");
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [holdButton]);

  /* ------------------------------ Settings & CRUD --------------------------- */

  const updateSettings = useCallback((updates: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  }, []);

  const updateMedical = useCallback((updates: Partial<MedicalCard>) => {
    setSettings((prev) => ({
      ...prev,
      medicalCard: { ...prev.medicalCard, ...updates },
    }));
  }, []);

  const handleContactSave = useCallback(
    (contact: Contact) => {
      setSettings((prev) => {
        const exists = prev.contacts.some((item) => item.id === contact.id);
        return {
          ...prev,
          contacts: exists
            ? prev.contacts.map((item) => (item.id === contact.id ? contact : item))
            : [...prev.contacts, contact],
        };
      });
      setEditingContact(null);
      setStep(contactReturnStep);
      showToast(`Контакт «${contact.name}» сохранён`);
    },
    [contactReturnStep, showToast],
  );

  const handleDeleteRecording = useCallback(
    async (id: string) => {
      try {
        await deleteRecording(id);
        setRecordings((prev) => prev.filter((item) => item.id !== id));
        showToast("Запись удалена");
      } catch {
        showToast("Не удалось удалить запись");
      }
    },
    [showToast],
  );

  const handleReset = useCallback(async () => {
    if (!window.confirm("Сбросить все настройки и удалить сохранённые записи?")) {
      return;
    }
    try {
      await clearRecordings();
    } catch {
      // Even if archive cleanup fails, settings should still be reset.
    }
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
      localStorage.removeItem(LEGACY_SETTINGS_STORAGE_KEY);
    } catch {
      // ignore
    }
    window.location.reload();
  }, []);

  /* ------------------------------- Navigation ------------------------------- */

  const openContactEditor = (contact: Contact | null, returnStep: OnboardingStep) => {
    setEditingContact(contact);
    setContactReturnStep(returnStep);
    setStep(3);
  };

  const handleContactsNext = () => {
    updateSettings({ onboardingComplete: true });
    setCurrentTab("home");
    setStep(5);
    showToast("Настройка завершена — YourSOS готов к работе");
  };

  const handleVoiceNext = () => {
    if (settingsRef.current.onboardingComplete) {
      setStep(5);
    } else {
      setStep(2);
    }
  };

  const handleVoiceBack = () => {
    setStep(settingsRef.current.onboardingComplete ? 5 : 0);
  };

  const handleMedicalFinish = () => {
    updateSettings({ onboardingComplete: true });
    setStep(5);
  };

  const recordingNow =
    phase === "active" &&
    (evidence.status === "recording" ||
      evidence.status === "requesting" ||
      evidence.status === "saving");

  /* --------------------------------- Render --------------------------------- */

  return (
    <PhoneFrame
      recording={recordingNow}
      recordingElapsedMs={evidence.elapsedMs}
      volumePressed={holdButton}
      onVolumePress={handleVolumePress}
      onVolumeRelease={handleVolumeRelease}
    >
      <div className="relative h-full w-full overflow-hidden bg-black font-sans text-white selection:bg-red-600/30">
        <AnimatePresence mode="wait" initial={false}>
          {step === 0 && (
            <WelcomeScreen
              key="welcome"
              buttonEnabled={settings.buttonEnabled}
              onVoiceSetup={() => setStep(1)}
              onActivateVolume={() => {
                updateSettings({ buttonEnabled: true });
                showToast("Кнопки громкости активны: удерживайте качельку на рамке 3 секунды");
              }}
              onContinue={() => setStep(2)}
            />
          )}

          {step === 1 && (
            <VoiceSetupScreen
              key="voice-setup"
              settings={settings}
              updateSettings={updateSettings}
              onNext={handleVoiceNext}
              onBack={handleVoiceBack}
              onSampleSaved={mergeRecording}
            />
          )}

          {step === 2 && (
            <ContactsScreen
              key="contacts-step"
              settings={settings}
              updateSettings={updateSettings}
              onNext={handleContactsNext}
              onBack={() => setStep(1)}
              onAddContact={() => openContactEditor(null, 2)}
              onEditContact={(contact) => openContactEditor(contact, 2)}
              onToast={showToast}
            />
          )}

          {step === 3 && (
            <motion.div
              key="contact-editor"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="screen-pad-top screen-pad-bottom flex h-full flex-col overflow-y-auto bg-black px-7"
            >
              <ContactEditorHeader
                editing={Boolean(editingContact)}
                onBack={() => {
                  setEditingContact(null);
                  setStep(contactReturnStep);
                }}
              />
              <div className="rounded-[28px] border border-zinc-800 bg-zinc-900/50 p-5">
                <ContactForm
                  initialData={editingContact ?? undefined}
                  onSave={handleContactSave}
                  onCancel={() => {
                    setEditingContact(null);
                    setStep(contactReturnStep);
                  }}
                />
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <MedicalScreen
              key="medical"
              medicalCard={settings.medicalCard}
              updateMedical={updateMedical}
              onBack={() => setStep(5)}
              onFinish={handleMedicalFinish}
            />
          )}

          {step === 5 && (
            <HomeScreen
              key="home-screen"
              settings={settings}
              updateSettings={updateSettings}
              geo={geo}
              voice={voice}
              recordings={recordings}
              currentTab={currentTab}
              onChangeTab={setCurrentTab}
              onTriggerSOS={() => triggerSOS("button")}
              onEditContact={(contact) => {
                setCurrentTab("contacts");
                openContactEditor(contact, 5);
              }}
              onRewriteVoice={() => setStep(1)}
              onEditMedical={() => setStep(4)}
              onReset={handleReset}
              onDeleteRecording={handleDeleteRecording}
              onToast={showToast}
            />
          )}
        </AnimatePresence>

        {/* Countdown / active emergency overlays */}
        <AnimatePresence>
          {phase === "countdown" && (
            <CountdownOverlay
              key="countdown"
              countdown={countdown}
              isKidMode={settings.isKidMode}
              cancelWord={settings.cancelWord}
              trigger={triggerSource}
              onCancel={() => cancelCountdown("button")}
            />
          )}
          {phase === "active" && (
            <EmergencyOverlay
              key="emergency"
              settings={settings}
              trigger={triggerSource}
              simulationPhase={simulationPhase}
              sosMessage={sosMessage}
              autoVoiceMessage={autoVoiceMessage}
              recorder={evidence}
              audioMuted={audioMuted}
              isAutoMessagePlaying={isAutoMessagePlaying}
              speakerOn={speakerOn}
              openedContacts={openedContacts}
              onMarkContactOpened={handleMarkContactOpened}
              onToggleAutoMessage={handleToggleAutoMessage}
              onToggleMute={handleToggleMute}
              onToggleSpeaker={handleToggleSpeaker}
              onGoToCall={handleGoToCall}
              onBackToSms={handleBackToSms}
              onEnd={endEmergency}
              onToast={showToast}
            />
          )}
        </AnimatePresence>

        {/* Hold volume buttons for 3 seconds */}
        <AnimatePresence>
          {holdButton && (
            <motion.div
              key="hold-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-[150] flex flex-col items-center justify-center bg-black/90 px-8 text-center backdrop-blur-md"
            >
              <div
                className="relative flex h-40 w-40 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#dc2626 ${holdProgress * 360}deg, rgba(63, 63, 70, 0.55) 0deg)`,
                }}
              >
                <div className="flex h-[140px] w-[140px] flex-col items-center justify-center rounded-full bg-zinc-950">
                  <Volume2 size={30} className="mb-1 text-red-500" />
                  <span className="text-4xl font-black tabular-nums">
                    {Math.max(0, Math.ceil(3 - holdProgress * 3))}
                  </span>
                </div>
              </div>
              <p className="mt-6 text-base font-black uppercase tracking-wide">
                Удерживайте громкость {holdButton === "up" ? "+" : "−"}
              </p>
              <p className="mt-2 max-w-[260px] text-xs font-medium leading-relaxed text-zinc-500">
                Отпустите, чтобы отменить. Через 3 секунды запустится SOS.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scoped toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-none absolute inset-x-0 bottom-24 z-[500] flex justify-center px-6"
              role="status"
              aria-live="polite"
            >
              <div className="max-w-full rounded-2xl border border-zinc-700 bg-zinc-900/95 px-4 py-3 text-center text-[11px] font-bold leading-relaxed text-white shadow-2xl">
                {toast.message}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PhoneFrame>
  );
}
