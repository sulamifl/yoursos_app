import { motion } from "motion/react";
import {
  Heart,
  Phone,
  Plus,
  Settings,
  Siren,
  Trash2,
} from "lucide-react";
import type { Contact, UserSettings } from "../types";
import { Button } from "./ui";
import { cn } from "../lib/utils";

const SERVICES = [
  { code: "102", label: "полиция", icon: Siren },
  { code: "103", label: "скорая помощь", icon: Heart },
  { code: "112", label: "служба спасения", icon: Siren },
] as const;

export function ServicesCard() {
  return (
    <div className="overflow-hidden rounded-[28px] border border-zinc-800 bg-zinc-900/50">
      {SERVICES.map((service, index) => {
        const Icon = service.icon;
        return (
          <div
            key={service.code}
            className={cn(
              "flex items-center justify-between gap-3 p-4",
              index !== SERVICES.length - 1 && "border-b border-zinc-800",
            )}
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white">
                <Icon size={21} />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-black leading-none">{service.code}</p>
                <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  {service.label}
                </p>
              </div>
            </div>
            <a
              href={`tel:${service.code}`}
              aria-label={`Позвонить ${service.code} — ${service.label}`}
              title={`Позвонить ${service.code}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-zinc-800 text-white transition-all hover:bg-zinc-700 active:scale-90"
            >
              <Phone size={19} />
            </a>
          </div>
        );
      })}
    </div>
  );
}

interface Props {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  onNext: () => void;
  onBack: () => void;
  onAddContact: () => void;
  onEditContact: (contact: Contact) => void;
  onToast: (message: string) => void;
}

export function ContactsScreen({
  settings,
  updateSettings,
  onNext,
  onBack,
  onAddContact,
  onEditContact,
  onToast,
}: Props) {
  const removeContact = (contact: Contact) => {
    updateSettings({
      contacts: settings.contacts.filter((item) => item.id !== contact.id),
    });
    onToast(`Контакт «${contact.name}» удалён`);
  };

  return (
    <motion.div
      key="step2"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex h-full flex-col"
    >
      <div className="screen-pad-top flex-1 overflow-y-auto px-7 pb-4">
        <h2 className="mb-7 text-center text-[28px] font-black leading-tight">
          Доверенные контакты
        </h2>

        <div className="space-y-7">
          {!settings.isKidMode && (
            <div>
              <h3 className="mb-3 text-[11px] font-black uppercase tracking-widest text-red-500">
                Службы спасения Казахстана
              </h3>
              <ServicesCard />
            </div>
          )}

          <div>
            <h3 className="mb-3 text-[11px] font-black uppercase tracking-widest text-white">
              Личные контакты
            </h3>
            <div className="space-y-3">
              {settings.contacts.length === 0 && (
                <div className="rounded-[24px] border border-dashed border-zinc-800 px-5 py-6 text-center">
                  <p className="text-xs font-bold leading-relaxed text-zinc-500">
                    Добавьте близких, которые получат SOS-сообщение
                    с вашими координатами.
                  </p>
                </div>
              )}

              {settings.contacts.map((contact, index) => (
                <div
                  key={contact.id}
                  className="flex items-center justify-between gap-3 rounded-[26px] border border-zinc-800 bg-zinc-900/50 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/5 text-white">
                      <Phone size={19} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-base font-black leading-tight">
                        {contact.name || `Контакт ${index + 1}`}
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-zinc-500">
                        {contact.phone}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => onEditContact(contact)}
                      aria-label={`Изменить контакт ${contact.name}`}
                      title="Изменить"
                      className="rounded-xl p-2 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-white"
                    >
                      <Settings size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeContact(contact)}
                      aria-label={`Удалить контакт ${contact.name}`}
                      title="Удалить"
                      className="rounded-xl p-2 text-red-600 transition-colors hover:bg-red-950/40 hover:text-red-400"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={onAddContact}
                className="flex w-full flex-col items-center gap-3 rounded-[26px] border border-dashed border-zinc-800 py-5 text-zinc-500 transition-colors hover:border-zinc-700 hover:text-zinc-300"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-[18px] border-2 border-zinc-800 bg-zinc-900 text-zinc-400">
                  <Plus size={24} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest">
                  Добавить контакт
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="screen-pad-bottom shrink-0 bg-black px-7 pt-3">
        {settings.contacts.length === 0 && (
          <p className="mb-3 text-center text-[10px] font-bold uppercase tracking-wide text-red-500">
            Добавьте хотя бы один контакт для продолжения
          </p>
        )}
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onBack} className="flex-1 py-4 rounded-[22px]">
            Назад
          </Button>
          <Button
            onClick={onNext}
            disabled={settings.contacts.length === 0}
            className="flex-[2] py-4 text-base rounded-[22px]"
          >
            Продолжить
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

export function ContactEditorHeader({
  editing,
  onBack,
}: {
  editing: boolean;
  onBack: () => void;
}) {
  return (
    <div className="mb-6 flex items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label="Назад к контактам"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-lg text-zinc-400 transition-colors hover:text-white"
      >
        <span aria-hidden="true">←</span>
      </button>
      <h2 className="flex-1 pr-10 text-center text-[24px] font-black leading-tight">
        {editing ? "Изменить контакт" : "Добавить контакт"}
      </h2>
    </div>
  );
}
