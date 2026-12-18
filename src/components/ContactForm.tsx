import { useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import type { Contact } from "../types";
import { Button, Input } from "./ui";

interface Props {
  initialData?: Contact;
  onSave: (contact: Contact) => void;
  onCancel: () => void;
  submitLabel?: string;
}

export function ContactForm({
  initialData,
  onSave,
  onCancel,
  submitLabel = "Сохранить контакт",
}: Props) {
  const [name, setName] = useState(initialData?.name ?? "");
  const [phone, setPhone] = useState(initialData?.phone ?? "");
  const [messengerPhone, setMessengerPhone] = useState(
    initialData?.messengerPhone ?? "",
  );
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    messengerPhone?: string;
  }>({});

  useEffect(() => {
    setName(initialData?.name ?? "");
    setPhone(initialData?.phone ?? "");
    setMessengerPhone(initialData?.messengerPhone ?? "");
    setErrors({});
  }, [initialData]);

  const handleSave = () => {
    const nextErrors: typeof errors = {};
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedMessenger = messengerPhone.trim();

    if (trimmedName.length < 2) {
      nextErrors.name = "Укажите имя (минимум 2 символа)";
    }
    if (trimmedPhone.replace(/\D/g, "").length < 5) {
      nextErrors.phone = "Введите корректный номер телефона";
    }
    if (
      trimmedMessenger &&
      trimmedMessenger.replace(/\D/g, "").length < 5
    ) {
      nextErrors.messengerPhone = "Проверьте номер для мессенджера";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSave({
      id:
        initialData?.id ??
        `contact_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      phone: trimmedPhone,
      messengerPhone: trimmedMessenger || undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <Input
          label="Имя"
          placeholder="Например, Мама"
          value={name}
          onChange={(value) => {
            setName(value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          autoComplete="name"
          maxLength={60}
        />
        {errors.name && (
          <p className="ml-1 mt-1 text-[10px] font-bold text-red-500">{errors.name}</p>
        )}
      </div>

      <div>
        <Input
          label="Телефон"
          placeholder="+7 701 123 45 67"
          value={phone}
          onChange={(value) => {
            setPhone(value);
            if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
          }}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={24}
        />
        {errors.phone && (
          <p className="ml-1 mt-1 text-[10px] font-bold text-red-500">{errors.phone}</p>
        )}
      </div>

      <div>
        <Input
          label="Телефон в мессенджере (опционально)"
          placeholder="+7 701 123 45 67"
          value={messengerPhone}
          onChange={(value) => {
            setMessengerPhone(value);
            if (errors.messengerPhone) {
              setErrors((prev) => ({ ...prev, messengerPhone: undefined }));
            }
          }}
          type="tel"
          inputMode="tel"
          maxLength={24}
        />
        {errors.messengerPhone && (
          <p className="ml-1 mt-1 text-[10px] font-bold text-red-500">
            {errors.messengerPhone}
          </p>
        )}
        <p className="ml-1 mt-1.5 text-[10px] font-medium leading-relaxed text-zinc-600">
          Используется для быстрой отправки сообщения в WhatsApp при SOS.
        </p>
      </div>

      <div className="flex gap-3 pt-1">
        <Button variant="secondary" onClick={onCancel} className="flex-1 py-3.5 text-sm">
          <X size={16} /> Отмена
        </Button>
        <Button onClick={handleSave} className="flex-[1.6] py-3.5 text-sm">
          <Save size={16} /> {submitLabel}
        </Button>
      </div>
    </div>
  );
}
