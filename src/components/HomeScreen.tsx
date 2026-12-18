import { AnimatePresence, motion } from "motion/react";
import {
  Mic,
  MicOff,
  RefreshCw,
  Settings,
  Siren,
  UserPlus,
} from "lucide-react";
import type { AppTab, Contact, UserSettings } from "../types";
import type { GeolocationState } from "../hooks/useGeolocation";
import type { VoiceCommandsState } from "../hooks/useVoiceCommands";
import type { RecordingEntry } from "../lib/recordingsDb";
import { cn } from "../lib/utils";
import { ContactsTab } from "./ContactsTab";
import { LocationCard } from "./LocationCard";
import { SettingsTab, getVoiceInfo, type VoiceInfo } from "./SettingsTab";

interface Props {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  geo: GeolocationState;
  voice: VoiceCommandsState;
  recordings: RecordingEntry[];
  currentTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  onTriggerSOS: () => void;
  onEditContact: (contact: Contact) => void;
  onRewriteVoice: () => void;
  onEditMedical: () => void;
  onReset: () => void;
  onDeleteRecording: (id: string) => void;
  onToast: (message: string) => void;
}

const toneDot: Record<VoiceInfo["tone"], string> = {
  green: "bg-green-500",
  amber: "bg-amber-400 animate-pulse",
  red: "bg-red-500",
  zinc: "bg-zinc-600",
};

const tonePill: Record<VoiceInfo["tone"], string> = {
  green: "border-green-900/50 bg-green-950/20 text-green-400",
  amber: "border-amber-900/50 bg-amber-950/20 text-amber-400",
  red: "border-red-900/50 bg-red-950/20 text-red-400",
  zinc: "border-zinc-800 bg-zinc-900/50 text-zinc-500",
};

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Siren }> = [
  { id: "home", label: "ГЛАВНАЯ", icon: Siren },
  { id: "contacts", label: "КОНТАКТЫ", icon: UserPlus },
  { id: "settings", label: "НАСТРОЙКИ", icon: Settings },
];

export function HomeScreen({
  settings,
  updateSettings,
  geo,
  voice,
  recordings,
  currentTab,
  onChangeTab,
  onTriggerSOS,
  onEditContact,
  onRewriteVoice,
  onEditMedical,
  onReset,
  onDeleteRecording,
  onToast,
}: Props) {
  const voiceInfo = getVoiceInfo(settings, voice);
  const showTranscript =
    Boolean(voice.lastTranscript) && voice.status === "listening";
  const pillText = showTranscript
    ? `Услышано: «${voice.lastTranscript}»`
    : voiceInfo.text;
  const pillTone = showTranscript ? "green" : voiceInfo.tone;
  const tabIndex = currentTab === "home" ? 0 : currentTab === "contacts" ? 1 : 2;
  const codeWord = settings.codeWord.trim().toUpperCase();

  const handleVoicePillClick = () => {
    if (!settings.codeWord.trim()) {
      onChangeTab("settings");
      onToast("Сначала задайте кодовое слово в настройках");
      return;
    }
    if (!settings.voiceEnabled) {
      onChangeTab("settings");
      onToast("Голосовая активация выключена в настройках");
      return;
    }
    if (voice.status === "unsupported") {
      onToast("Этот браузер не поддерживает распознавание речи");
      return;
    }
    if (voice.status === "denied" || voice.status === "error") {
      voice.retry();
      onToast("Запрашиваем доступ к микрофону для голосовых команд…");
    }
  };

  return (
    <motion.div
      key="step5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative flex h-full flex-col overflow-hidden bg-black"
    >
      {/* Header */}
      <div className="shrink-0 px-6 pb-2 pt-4 text-center">
        <h2 className="text-[21px] font-black uppercase leading-[1.18] tracking-tight">
          Нажмите или
          <br />
          используйте голос
        </h2>
      </div>

      {/* Default service */}
      {!settings.isKidMode && (
        <div className="mb-2 shrink-0 px-7">
          <p className="mb-1.5 text-center text-[9px] font-bold uppercase tracking-widest text-zinc-500">
            Служба по умолчанию
          </p>
          <div className="flex gap-1.5 rounded-[22px] border border-zinc-800 bg-zinc-900/50 p-1.5">
            {(["112", "102", "103"] as const).map((service) => (
              <button
                key={service}
                type="button"
                onClick={() => updateSettings({ defaultService: service })}
                aria-pressed={settings.defaultService === service}
                className={cn(
                  "flex-1 rounded-[16px] py-2.5 text-xs font-black transition-all",
                  settings.defaultService === service
                    ? "bg-red-600 text-white shadow-[0_4px_16px_rgba(220,38,38,0.3)]"
                    : "text-zinc-500 hover:text-zinc-300",
                )}
              >
                {service}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Voice status pill */}
      <button
        type="button"
        onClick={handleVoicePillClick}
        title={
          voiceInfo.canRetry || voice.status === "inactive"
            ? "Нажмите, чтобы перезапустить голосовое управление"
            : undefined
        }
        className={cn(
          "mx-auto mb-1 flex max-w-[88%] shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 transition-colors",
          tonePill[pillTone],
          (voiceInfo.canRetry || voiceInfo.tone === "amber") && "cursor-pointer",
        )}
      >
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", toneDot[pillTone])} />
        {settings.voiceEnabled && voiceInfo.tone === "green" && !showTranscript ? (
          <Mic size={11} className="shrink-0" />
        ) : !settings.voiceEnabled ? (
          <MicOff size={11} className="shrink-0" />
        ) : null}
        <span className="truncate text-[10px] font-black uppercase tracking-wide">
          {pillText}
        </span>
        {voiceInfo.canRetry && <RefreshCw size={11} className="shrink-0" />}
      </button>
      {!showTranscript &&
        settings.voiceEnabled &&
        voiceInfo.tone === "green" &&
        codeWord && (
          <p className="mb-0.5 shrink-0 text-center text-[9px] font-bold text-zinc-600">
            Произнесите «{codeWord}» или «{settings.cancelWord.trim().toUpperCase() || "ОТМЕНА"}» для отмены
          </p>
        )}

      {/* Main SOS Button */}
      <div className="flex min-h-0 flex-1 items-center justify-center py-2">
        <div className="relative">
          <motion.div
            animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="absolute -inset-2 rounded-full bg-red-600 blur-[70px]"
          />
          <motion.button
            type="button"
            onClick={onTriggerSOS}
            whileTap={{ scale: 0.9 }}
            aria-label="Вызвать SOS"
            aria-disabled={!settings.buttonEnabled}
            className={cn(
              "relative flex h-[210px] w-[210px] items-center justify-center rounded-full border-[8px] border-red-600/20 bg-red-900/80 shadow-[0_0_100px_rgba(220,38,38,0.3)] transition-all",
              !settings.buttonEnabled && "opacity-40 grayscale",
            )}
          >
            <span className="absolute inset-3 rounded-full border border-red-500/20" />
            <span className="text-[46px] font-black tracking-tighter text-white">SOS</span>
          </motion.button>
        </div>
      </div>

      {/* Real geolocation */}
      <LocationCard geo={geo} onToast={onToast} />

      {/* Bottom Navigation */}
      <div className="screen-pad-bottom shrink-0 px-7">
        <div className="mb-5 flex h-[2px] bg-zinc-900">
          <motion.div
            animate={{ x: `${tabIndex * 100}%` }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="h-full w-1/3 bg-white"
          />
        </div>
        <div className="flex items-center justify-between px-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={cn(
                  "flex flex-col items-center gap-1.5 transition-colors",
                  active ? "text-white" : "text-zinc-600 hover:text-zinc-400",
                )}
              >
                <Icon size={23} />
                <span className="text-[9px] font-black uppercase tracking-widest">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab overlays */}
      <AnimatePresence mode="wait" initial={false}>
        {currentTab === "contacts" && (
          <ContactsTab
            key="contacts-tab"
            settings={settings}
            updateSettings={updateSettings}
            onClose={() => onChangeTab("home")}
            onEditContact={onEditContact}
            onToast={onToast}
          />
        )}
        {currentTab === "settings" && (
          <SettingsTab
            key="settings-tab"
            settings={settings}
            updateSettings={updateSettings}
            voice={voice}
            recordings={recordings}
            onDeleteRecording={onDeleteRecording}
            onClose={() => onChangeTab("home")}
            onRewriteVoice={onRewriteVoice}
            onEditMedical={onEditMedical}
            onManageContacts={() => onChangeTab("contacts")}
            onReset={onReset}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
