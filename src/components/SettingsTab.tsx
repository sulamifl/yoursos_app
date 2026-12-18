import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  Pencil,
  Power,
  RefreshCw,
  UserPlus,
  X,
} from "lucide-react";
import type { UserSettings } from "../types";
import type { VoiceCommandsState } from "../hooks/useVoiceCommands";
import type { RecordingEntry } from "../lib/recordingsDb";
import { RecordingsPanel } from "./RecordingsPanel";
import { Button, Input, Modal, Toggle } from "./ui";
import { cn } from "../lib/utils";

export interface VoiceInfo {
  tone: "green" | "amber" | "red" | "zinc";
  text: string;
  canRetry: boolean;
}

export function getVoiceInfo(
  settings: UserSettings,
  voice: VoiceCommandsState,
): VoiceInfo {
  const codeWord = settings.codeWord.trim();
  if (!codeWord) {
    return {
      tone: "amber",
      text: "Задайте кодовое слово, чтобы активировать голос",
      canRetry: false,
    };
  }
  if (!settings.voiceEnabled) {
    return { tone: "zinc", text: "Голосовые команды выключены", canRetry: false };
  }
  switch (voice.status) {
    case "listening":
      return {
        tone: "green",
        text: `Слушаю микрофон · жду «${codeWord.toUpperCase()}»`,
        canRetry: false,
      };
    case "starting":
      return { tone: "amber", text: "Запуск распознавания речи…", canRetry: false };
    case "denied":
      return {
        tone: "red",
        text: voice.error ?? "Нет доступа к микрофону",
        canRetry: true,
      };
    case "error":
      return {
        tone: "amber",
        text: voice.error ?? "Сбой распознавания речи",
        canRetry: true,
      };
    case "unsupported":
      return {
        tone: "red",
        text: "Браузер не поддерживает распознавание речи. Откройте Chrome, Edge или Safari.",
        canRetry: false,
      };
    default:
      return { tone: "zinc", text: "Голосовое управление неактивно", canRetry: false };
  }
}

interface Props {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  voice: VoiceCommandsState;
  recordings: RecordingEntry[];
  onDeleteRecording: (id: string) => void;
  onClose: () => void;
  onRewriteVoice: () => void;
  onEditMedical: () => void;
  onManageContacts: () => void;
  onReset: () => void;
}

export function SettingsTab({
  settings,
  updateSettings,
  voice,
  recordings,
  onDeleteRecording,
  onClose,
  onRewriteVoice,
  onEditMedical,
  onManageContacts,
  onReset,
}: Props) {
  const [showMedical, setShowMedical] = useState(false);
  const voiceInfo = getVoiceInfo(settings, voice);

  const toneDot: Record<VoiceInfo["tone"], string> = {
    green: "bg-green-500",
    amber: "bg-amber-400",
    red: "bg-red-500",
    zinc: "bg-zinc-600",
  };
  const toneText: Record<VoiceInfo["tone"], string> = {
    green: "text-green-400",
    amber: "text-amber-400",
    red: "text-red-400",
    zinc: "text-zinc-500",
  };

  return (
    <motion.div
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", damping: 30, stiffness: 320 }}
      className="absolute inset-0 z-50 overflow-hidden bg-black"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Закрыть настройки"
        className="absolute right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-400 transition-colors hover:text-white"
      >
        <X size={22} />
      </button>

      <div className="h-full overflow-y-auto px-7 screen-pad-top screen-pad-bottom">
        <h2 className="mb-6 pr-10 text-[28px] font-black leading-tight">Настройки</h2>

        <div className="space-y-5">
          {/* Voice commands */}
          <section className="rounded-[28px] border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-[11px] font-black uppercase tracking-widest text-zinc-500">
              Голосовые команды
            </h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold">Голосовая активация</span>
                <Toggle
                  checked={settings.voiceEnabled}
                  onChange={() => updateSettings({ voiceEnabled: !settings.voiceEnabled })}
                  label="Голосовая активация"
                />
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-zinc-800/60 pt-4">
                <div className="min-w-0">
                  <span className="text-sm font-bold">Детский режим</span>
                  <p className="mt-0.5 text-[10px] font-medium leading-relaxed text-zinc-500">
                    Без звонка в 112 — SOS уходит только родителям
                  </p>
                </div>
                <Toggle
                  checked={settings.isKidMode}
                  onChange={() => updateSettings({ isKidMode: !settings.isKidMode })}
                  activeClassName="bg-blue-600"
                  label="Детский режим"
                />
              </div>

              <div className="space-y-3 pt-1">
                <Input
                  label="Кодовое слово SOS"
                  value={settings.codeWord}
                  onChange={(value) => updateSettings({ codeWord: value })}
                  placeholder="Напр. ПОМОГИТЕ"
                  maxLength={40}
                />
                <Input
                  label="Слово отмены"
                  value={settings.cancelWord}
                  onChange={(value) => updateSettings({ cancelWord: value })}
                  placeholder="Напр. ОТМЕНА"
                  maxLength={40}
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3">
                <span
                  className={cn(
                    "mt-1 h-2 w-2 shrink-0 rounded-full",
                    toneDot[voiceInfo.tone],
                    voiceInfo.tone === "amber" && "animate-pulse",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-[11px] font-bold leading-relaxed", toneText[voiceInfo.tone])}>
                    {voiceInfo.text}
                  </p>
                  {voiceInfo.canRetry && (
                    <button
                      type="button"
                      onClick={voice.retry}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-white transition-colors hover:bg-zinc-700"
                    >
                      <RefreshCw size={11} /> Повторить
                    </button>
                  )}
                </div>
              </div>

              <Button
                variant="outline"
                onClick={onRewriteVoice}
                className="w-full py-3 text-xs rounded-2xl"
              >
                <Mic size={15} /> Перезаписать голос
              </Button>
            </div>
          </section>

          {/* Controls */}
          <section className="rounded-[28px] border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-[11px] font-black uppercase tracking-widest text-zinc-500">
              Управление
            </h3>
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <Power
                  size={18}
                  className={settings.buttonEnabled ? "shrink-0 text-green-500" : "shrink-0 text-zinc-500"}
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold">Кнопка SOS и кнопки громкости</p>
                  <p className="mt-0.5 text-[10px] font-medium leading-relaxed text-zinc-500">
                    Нажатие SOS на экране и удержание качельки громкости на рамке 3 секунды
                  </p>
                </div>
              </div>
              <Toggle
                checked={settings.buttonEnabled}
                onChange={() => updateSettings({ buttonEnabled: !settings.buttonEnabled })}
                label="Кнопка SOS и кнопки громкости"
              />
            </div>
          </section>

          {/* Medical */}
          <section className="rounded-[28px] border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-[11px] font-black uppercase tracking-widest text-zinc-500">
              Мед. информация
            </h3>
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-zinc-400">
                Группа крови:{" "}
                <span className="text-zinc-200">
                  {settings.medicalCard.bloodType || "Не указана"}
                </span>
              </p>
              <p className="text-xs font-bold text-zinc-400">
                Аллергии:{" "}
                <span className="text-zinc-200">
                  {settings.medicalCard.allergies || "Нет"}
                </span>
              </p>
              <p className="text-xs font-bold text-zinc-400">
                Заболевания:{" "}
                <span className="text-zinc-200">
                  {settings.medicalCard.conditions || "Нет"}
                </span>
              </p>
              <p className="text-xs font-bold text-zinc-400">
                Лекарства:{" "}
                <span className="text-zinc-200">
                  {settings.medicalCard.medications || "Нет"}
                </span>
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => setShowMedical(true)}
              className="mt-4 w-full py-3 text-xs rounded-2xl"
            >
              Открыть мед. карту
            </Button>
          </section>

          {/* Contacts summary */}
          <section className="rounded-[28px] border border-zinc-800 bg-zinc-900 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-500">
                Доверенные контакты
              </h3>
              <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-black text-zinc-400">
                {settings.contacts.length}
              </span>
            </div>
            <div className="space-y-2">
              {settings.contacts.length === 0 && (
                <p className="text-xs font-bold text-zinc-500">Контакты не добавлены</p>
              )}
              {settings.contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2.5"
                >
                  <span className="truncate text-sm font-bold">{contact.name}</span>
                  <span className="shrink-0 text-[11px] font-bold text-zinc-500">
                    {contact.phone}
                  </span>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              onClick={onManageContacts}
              className="mt-4 w-full justify-start py-3 text-xs rounded-2xl"
            >
              <UserPlus size={15} /> Управление контактами
            </Button>
          </section>

          {/* Recordings archive */}
          <section className="rounded-[28px] border border-zinc-800 bg-zinc-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[11px] font-black uppercase tracking-widest text-zinc-500">
                Записи SOS
              </h3>
              <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-black text-zinc-400">
                {recordings.length}
              </span>
            </div>
            <RecordingsPanel entries={recordings} onDelete={onDeleteRecording} />
          </section>

          <Button
            variant="ghost"
            onClick={onReset}
            className="w-full py-3 text-xs font-bold text-red-600"
          >
            СБРОСИТЬ ВСЕ ДАННЫЕ
          </Button>
        </div>
      </div>

      <Modal
        isOpen={showMedical}
        onClose={() => setShowMedical(false)}
        title="Мед. карта"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-zinc-800/50 p-3.5">
              <p className="text-[10px] font-bold uppercase text-zinc-500">Группа крови</p>
              <p className="mt-1 text-sm font-semibold">
                {settings.medicalCard.bloodType || "Не указана"}
              </p>
            </div>
            <div className="rounded-2xl bg-zinc-800/50 p-3.5">
              <p className="text-[10px] font-bold uppercase text-zinc-500">Служба</p>
              <p className="mt-1 text-sm font-semibold">{settings.defaultService}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-zinc-800/50 p-3.5">
            <p className="text-[10px] font-bold uppercase text-zinc-500">Аллергии</p>
            <p className="mt-1 text-sm font-semibold">
              {settings.medicalCard.allergies || "Нет"}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-800/50 p-3.5">
            <p className="text-[10px] font-bold uppercase text-zinc-500">Заболевания</p>
            <p className="mt-1 text-sm font-semibold">
              {settings.medicalCard.conditions || "Нет"}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-800/50 p-3.5">
            <p className="text-[10px] font-bold uppercase text-zinc-500">Лекарства</p>
            <p className="mt-1 text-sm font-semibold">
              {settings.medicalCard.medications || "Нет"}
            </p>
          </div>
          {settings.medicalCard.other && (
            <div className="rounded-2xl bg-zinc-800/50 p-3.5">
              <p className="text-[10px] font-bold uppercase text-zinc-500">Другое</p>
              <p className="mt-1 text-sm font-semibold">{settings.medicalCard.other}</p>
            </div>
          )}
          <div className="flex gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setShowMedical(false)}
              className="flex-1 py-3.5 text-sm"
            >
              Закрыть
            </Button>
            <Button
              onClick={() => {
                setShowMedical(false);
                onEditMedical();
              }}
              className="flex-1 py-3.5 text-sm"
            >
              <Pencil size={15} /> Редактировать
            </Button>
          </div>
          <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[10px] font-bold text-zinc-600">
            {settings.medicalCard.bloodType ? (
              <CheckCircle2 size={12} className="text-green-500" />
            ) : (
              <AlertTriangle size={12} className="text-amber-500" />
            )}
            Данные попадают в SOS-сообщение и озвучиваются автоматически
          </p>
        </div>
      </Modal>
    </motion.div>
  );
}
