import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  CheckCheck,
  Clock,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  Phone,
  Share2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  EmergencyTrigger,
  SimulationPhase,
  UserSettings,
} from "../types";
import type { EvidenceRecorderState } from "../hooks/useEvidenceRecorder";
import {
  buildSmsHref,
  buildWhatsAppHref,
  copyToClipboard,
} from "../lib/format";
import { cn } from "../lib/utils";
import { Button } from "./ui";
import { EvidencePreview } from "./EvidencePreview";

const TRIGGER_LABELS: Record<EmergencyTrigger, string> = {
  button: "Кнопка SOS",
  voice: "Голосовая команда",
  volume: "Кнопки громкости",
};

/* ------------------------------- Countdown ------------------------------- */

interface CountdownProps {
  countdown: number;
  isKidMode: boolean;
  cancelWord: string;
  trigger: EmergencyTrigger | null;
  onCancel: () => void;
}

export function CountdownOverlay({
  countdown,
  isKidMode,
  cancelWord,
  trigger,
  onCancel,
}: CountdownProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-black px-7"
      role="alertdialog"
      aria-label="Подтверждение вызова SOS"
    >
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 1, repeat: Infinity }}
        className="pointer-events-none absolute inset-0 bg-red-600/10"
      />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600/15 blur-[100px]" />

      <div className="relative flex w-full flex-col items-center">
        <h2 className="mb-3 text-center text-[32px] font-black uppercase leading-tight text-red-600">
          {isKidMode ? "Детский SOS" : "SOS активация"}
        </h2>
        {trigger && trigger !== "button" && (
          <span className="mb-4 flex items-center gap-1.5 rounded-full border border-red-900/60 bg-red-950/40 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-red-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
            {TRIGGER_LABELS[trigger]}
          </span>
        )}
        <p className="mb-8 max-w-[280px] text-center text-sm font-medium leading-relaxed text-zinc-400">
          {isKidMode
            ? "Уведомление родителей через:"
            : "Вызов экстренных служб через:"}
        </p>

        <div className="mb-10 text-[128px] font-black leading-none tabular-nums tracking-tighter text-white">
          {countdown}
        </div>

        <Button
          variant="secondary"
          onClick={onCancel}
          className="w-full max-w-[280px] rounded-[22px] border border-zinc-800 bg-zinc-900 py-5 text-xl"
        >
          ОТМЕНА
        </Button>

        <p className="mt-7 text-center text-[11px] font-medium leading-relaxed text-zinc-600">
          Скажите{" "}
          <span className="font-bold text-white">
            «{cancelWord.trim() || "Отмена"}»
          </span>{" "}
          или нажмите кнопку отмены.
        </p>
      </div>
    </motion.div>
  );
}

/* --------------------------- Active emergency UI -------------------------- */

interface EmergencyProps {
  settings: UserSettings;
  trigger: EmergencyTrigger | null;
  simulationPhase: SimulationPhase;
  sosMessage: string;
  autoVoiceMessage: string;
  recorder: EvidenceRecorderState;
  audioMuted: boolean;
  isAutoMessagePlaying: boolean;
  speakerOn: boolean;
  openedContacts: Record<string, boolean>;
  onMarkContactOpened: (id: string) => void;
  onToggleAutoMessage: () => void;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onGoToCall: () => void;
  onBackToSms: () => void;
  onEnd: () => void;
  onToast: (message: string) => void;
}

export function EmergencyOverlay({
  settings,
  trigger,
  simulationPhase,
  sosMessage,
  autoVoiceMessage,
  recorder,
  audioMuted,
  isAutoMessagePlaying,
  speakerOn,
  openedContacts,
  onMarkContactOpened,
  onToggleAutoMessage,
  onToggleMute,
  onToggleSpeaker,
  onGoToCall,
  onBackToSms,
  onEnd,
  onToast,
}: EmergencyProps) {
  const showSms = simulationPhase === "sms" || settings.isKidMode;
  const contacts = settings.contacts;
  const openedCount = contacts.filter((contact) => openedContacts[contact.id]).length;
  const service = settings.defaultService;
  const canShare = useMemo(
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    [],
  );

  const summary =
    contacts.length === 0
      ? "Нет доверенных контактов для рассылки"
      : openedCount === contacts.length
        ? "SMS открыто для всех получателей"
        : openedCount > 0
          ? `Передано в SMS: ${openedCount} из ${contacts.length}`
          : "Сообщение готово · откройте SMS для отправки";

  const handleCopy = async () => {
    const ok = await copyToClipboard(sosMessage);
    onToast(ok ? "Текст SOS скопирован" : "Не удалось скопировать текст");
  };

  const handleShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({ title: "YourSOS — экстренное сообщение", text: sosMessage });
    } catch (error) {
      if ((error as { name?: string } | null)?.name !== "AbortError") {
        onToast("Не удалось открыть меню «Поделиться»");
      }
    }
  };

  const triggerLabel = trigger ? TRIGGER_LABELS[trigger] : "Активно";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22 }}
      className="absolute inset-0 z-[200] flex flex-col overflow-hidden bg-zinc-950"
      role="dialog"
      aria-label="Экстренный режим SOS"
    >
      <AnimatePresence mode="wait" initial={false}>
        {showSms ? (
          <motion.div
            key="sms"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.18 }}
            className="flex h-full min-h-0 flex-col bg-zinc-950"
          >
            {/* Messenger header */}
            <div className="flex shrink-0 items-center gap-3 border-b border-zinc-900 bg-zinc-950/80 px-5 py-3.5 backdrop-blur-md">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-600/30 bg-red-600/20 text-red-500">
                <AlertTriangle size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-black uppercase tracking-tight">
                  Экстренная рассылка
                </h2>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" />
                  <p className="truncate text-[9px] font-black uppercase tracking-widest text-zinc-500">
                    Активно · {triggerLabel}
                  </p>
                </div>
              </div>
            </div>

            {/* Chat */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <EvidencePreview recorder={recorder} audioMuted={audioMuted} variant="full" />

              {contacts.length === 0 && (
                <div className="rounded-3xl border border-dashed border-zinc-800 p-5 text-center">
                  <p className="text-xs font-bold leading-relaxed text-zinc-500">
                    Нет доверенных контактов. Добавьте их в настройках, чтобы
                    отправлять SOS-сообщения близким.
                  </p>
                </div>
              )}

              {contacts.map((contact, index) => {
                const opened = Boolean(openedContacts[contact.id]);
                const smsHref = buildSmsHref(contact.phone, sosMessage);
                const waHref = contact.messengerPhone
                  ? buildWhatsAppHref(contact.messengerPhone, sosMessage)
                  : null;
                return (
                  <motion.div
                    key={contact.id}
                    initial={{ opacity: 0, y: 18, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ delay: Math.min(index * 0.12, 0.6), duration: 0.35 }}
                    className="flex flex-col items-end"
                  >
                    <div
                      className={cn(
                        "max-w-[92%] whitespace-pre-line break-words rounded-3xl rounded-tr-none p-3.5 text-[12px] font-medium leading-relaxed text-white shadow-xl",
                        settings.isKidMode
                          ? "bg-blue-600 shadow-blue-900/20"
                          : "bg-red-600 shadow-red-900/20",
                      )}
                    >
                      {sosMessage}
                    </div>

                    <div className="mt-2 flex max-w-full flex-wrap items-center justify-end gap-x-2 gap-y-1">
                      <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">
                        Получатель: {contact.name}
                      </span>
                      {opened ? (
                        <span className="flex items-center gap-0.5 text-blue-400" title="SMS передано в приложение">
                          <CheckCheck size={13} />
                          <span className="text-[9px] font-black uppercase tracking-wider">
                            SMS
                          </span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-zinc-600" title="Ещё не отправлено">
                          <Clock size={11} />
                          <span className="text-[9px] font-black uppercase tracking-wider">
                            ожидает
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap justify-end gap-2">
                      <a
                        href={smsHref}
                        onClick={() => onMarkContactOpened(contact.id)}
                        className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white transition-all hover:bg-zinc-700 active:scale-95"
                      >
                        <MessageSquare size={13} />
                        Открыть SMS
                      </a>
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => onMarkContactOpened(contact.id)}
                          className="flex items-center gap-1.5 rounded-xl border border-green-900/50 bg-green-950/40 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-green-400 transition-all hover:bg-green-950/70 active:scale-95"
                        >
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Messenger footer */}
            <div className="screen-pad-bottom shrink-0 border-t border-zinc-900 bg-zinc-950 px-5 pt-3">
              <div className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3">
                <span className="min-w-0 flex-1 text-[11px] font-bold leading-snug text-zinc-400">
                  {summary}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Скопировать текст SOS"
                  title="Скопировать текст сообщения"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
                >
                  <Copy size={14} />
                </button>
                {canShare && (
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Поделиться сообщением"
                    title="Поделиться"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
                  >
                    <Share2 size={14} />
                  </button>
                )}
                <div className="flex shrink-0 gap-1.5 pl-1">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  <span className="h-2 w-2 rounded-full bg-blue-500 opacity-30" />
                </div>
              </div>

              {settings.isKidMode ? (
                <Button
                  variant="secondary"
                  onClick={onEnd}
                  className="mt-3 w-full rounded-2xl border-zinc-700 bg-zinc-800 py-3.5 text-sm"
                >
                  Закрыть
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={onGoToCall}
                  className="mt-3 w-full rounded-2xl py-3.5 text-sm"
                >
                  <Phone size={15} /> К вызову службы {service}
                </Button>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="call"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.18 }}
            className="relative flex h-full min-h-0 flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-zinc-900 to-black px-6 pb-8 pt-5"
          >
            <div className="flex w-full shrink-0 items-start justify-between gap-3">
              <button
                type="button"
                onClick={onBackToSms}
                className="rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-zinc-400 transition-colors hover:text-white"
              >
                ← К рассылке
              </button>
              <EvidencePreview recorder={recorder} audioMuted={audioMuted} variant="pip" />
            </div>

            <div className="-mt-3 flex shrink-0 flex-col items-center text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full border-2 border-zinc-700 bg-zinc-800">
                <Phone
                  size={36}
                  className={cn(
                    "text-zinc-300",
                    isAutoMessagePlaying && "animate-pulse text-red-500",
                  )}
                />
              </div>
              <h2 className="text-[28px] font-black leading-tight">Служба {service}</h2>
              <p
                className={cn(
                  "mt-1.5 text-sm font-bold",
                  isAutoMessagePlaying ? "text-red-500" : "text-amber-400",
                )}
              >
                {isAutoMessagePlaying
                  ? speakerOn
                    ? "Воспроизведение сообщения..."
                    : "Автосообщение (звук выключен)"
                  : "Экстренный вызов..."}
              </p>

              <a
                href={`tel:${service}`}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-red-600 px-6 py-3 text-sm font-black text-white shadow-[0_4px_20px_rgba(220,38,38,0.35)] transition-all hover:bg-red-700 active:scale-95"
              >
                <Phone size={16} /> Позвонить {service}
              </a>
              <p className="mt-1.5 text-[9px] font-bold uppercase tracking-widest text-zinc-600">
                Откроет приложение «Телефон»
              </p>
            </div>

            <div className="flex min-h-[104px] w-full shrink-0 items-center justify-center py-2">
              <AnimatePresence mode="wait">
                {isAutoMessagePlaying ? (
                  <motion.div
                    key="auto-message"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="w-full rounded-[24px] border border-red-600/30 bg-red-600/10 p-4 text-center"
                  >
                    <p className="mb-1.5 flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-red-500">
                      <Volume2 size={13} />
                      {speakerOn ? "Передается диспетчеру:" : "Текст для диспетчера:"}
                    </p>
                    <p className="text-[11px] italic leading-relaxed text-zinc-300">
                      «{autoVoiceMessage}»
                    </p>
                  </motion.div>
                ) : (
                  <motion.p
                    key="auto-hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="max-w-[280px] text-center text-[11px] font-bold leading-relaxed text-zinc-600"
                  >
                    Если вы не можете говорить, через 10 секунд сообщение
                    диспетчеру будет озвучено автоматически. Можно включить
                    кнопкой Auto-Msg.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <div className="w-full shrink-0 space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-pressed={audioMuted}
                  className="flex flex-col items-center gap-2"
                >
                  <span
                    className={cn(
                      "flex h-14 w-14 items-center justify-center rounded-full transition-all active:scale-90",
                      audioMuted
                        ? "bg-red-600 text-white shadow-[0_0_24px_rgba(220,38,38,0.35)]"
                        : "bg-zinc-800 text-white hover:bg-zinc-700",
                    )}
                  >
                    {audioMuted ? <MicOff size={23} /> : <Mic size={23} />}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wide",
                      audioMuted ? "text-red-400" : "text-zinc-500",
                    )}
                  >
                    {audioMuted ? "Muted" : "Mute"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAutoMessage}
                  aria-pressed={isAutoMessagePlaying}
                  className="flex flex-col items-center gap-2"
                >
                  <span
                    className={cn(
                      "flex h-14 w-14 items-center justify-center rounded-full transition-all active:scale-90",
                      isAutoMessagePlaying
                        ? "scale-110 bg-red-600 text-white shadow-[0_0_24px_rgba(220,38,38,0.4)]"
                        : "bg-zinc-800 text-white hover:bg-zinc-700",
                    )}
                  >
                    <Volume2 size={23} />
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wide transition-colors",
                      isAutoMessagePlaying ? "text-red-500" : "text-zinc-500",
                    )}
                  >
                    Auto-Msg
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSpeaker}
                  aria-pressed={speakerOn}
                  className="flex flex-col items-center gap-2"
                >
                  <span
                    className={cn(
                      "flex h-14 w-14 items-center justify-center rounded-full transition-all active:scale-90",
                      speakerOn
                        ? "bg-zinc-800 text-white hover:bg-zinc-700"
                        : "border border-zinc-800 bg-zinc-950 text-zinc-600",
                    )}
                  >
                    {speakerOn ? <Volume2 size={23} /> : <VolumeX size={23} />}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-wide",
                      speakerOn ? "text-zinc-400" : "text-zinc-600",
                    )}
                  >
                    Speaker
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={onEnd}
                aria-label="Завершить экстренный режим"
                title="Завершить вызов и сохранить запись"
                className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full bg-red-600 shadow-lg shadow-red-600/20 transition-transform active:scale-90"
              >
                <X size={30} className="text-white" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
