import { useState } from "react";
import { motion } from "motion/react";
import { Phone, Plus, Settings, Trash2, X } from "lucide-react";
import type { Contact, UserSettings } from "../types";
import { ContactForm } from "./ContactForm";

interface Props {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
  onEditContact: (contact: Contact) => void;
  onToast: (message: string) => void;
}

export function ContactsTab({
  settings,
  updateSettings,
  onClose,
  onEditContact,
  onToast,
}: Props) {
  const [adding, setAdding] = useState(false);

  const removeContact = (contact: Contact) => {
    updateSettings({
      contacts: settings.contacts.filter((item) => item.id !== contact.id),
    });
    onToast(`Контакт «${contact.name}» удалён`);
  };

  const addContact = (contact: Contact) => {
    updateSettings({ contacts: [...settings.contacts, contact] });
    setAdding(false);
    onToast(`Контакт «${contact.name}» добавлен`);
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
        aria-label="Закрыть контакты"
        className="absolute right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-zinc-400 transition-colors hover:text-white"
      >
        <X size={22} />
      </button>

      <div className="h-full overflow-y-auto px-7 screen-pad-top screen-pad-bottom">
        <h2 className="mb-7 pr-10 text-[28px] font-black leading-tight">
          Доверенные контакты
        </h2>

      <div className="space-y-3">
        {settings.contacts.length === 0 && (
          <div className="rounded-[26px] border border-dashed border-zinc-800 px-5 py-6 text-center">
            <p className="text-xs font-bold leading-relaxed text-zinc-500">
              Пока нет контактов. Добавьте близких, чтобы они получили
              SOS-сообщение с координатами.
            </p>
          </div>
        )}

        {settings.contacts.map((contact) => (
          <div
            key={contact.id}
            className="flex items-center justify-between gap-3 rounded-[26px] border border-zinc-800 bg-zinc-900 p-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/5 text-zinc-300">
                <Phone size={18} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-black leading-tight">{contact.name}</p>
                <p className="mt-0.5 truncate text-xs font-bold text-zinc-500">
                  {contact.phone}
                </p>
                {contact.messengerPhone && (
                  <p className="mt-0.5 truncate text-[10px] font-bold text-zinc-600">
                    Мессенджер: {contact.messengerPhone}
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 gap-0.5">
              <button
                type="button"
                onClick={() => onEditContact(contact)}
                aria-label={`Изменить контакт ${contact.name}`}
                className="rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
              >
                <Settings size={19} />
              </button>
              <button
                type="button"
                onClick={() => removeContact(contact)}
                aria-label={`Удалить контакт ${contact.name}`}
                className="rounded-xl p-2 text-red-600 transition-colors hover:bg-red-950/40 hover:text-red-400"
              >
                <Trash2 size={19} />
              </button>
            </div>
          </div>
        ))}

        {adding ? (
          <div className="rounded-[26px] border border-zinc-800 bg-zinc-900 p-5">
            <h3 className="mb-4 text-base font-black">Новый контакт</h3>
            <ContactForm onSave={addContact} onCancel={() => setAdding(false)} />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-full items-center justify-center gap-2 rounded-[24px] border-2 border-dashed border-zinc-800 py-4 text-sm font-bold text-zinc-500 transition-all hover:border-zinc-700 hover:text-zinc-300"
          >
            <Plus size={19} /> Добавить контакт
          </button>
        )}
        </div>
      </div>
    </motion.div>
  );
}
