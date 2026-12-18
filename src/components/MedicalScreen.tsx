import { motion } from "motion/react";
import type { MedicalCard } from "../types";
import { Button, Input } from "./ui";

interface Props {
  medicalCard: MedicalCard;
  updateMedical: (patch: Partial<MedicalCard>) => void;
  onBack: () => void;
  onFinish: () => void;
}

export function MedicalScreen({ medicalCard, updateMedical, onBack, onFinish }: Props) {
  return (
    <motion.div
      key="step4"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex h-full flex-col"
    >
      <div className="screen-pad-top shrink-0 px-7 pb-4">
        <h2 className="mb-1.5 text-center text-[28px] font-black leading-tight">
          Мед. карта
        </h2>
        <p className="text-center text-[10px] font-bold uppercase tracking-widest text-zinc-500">
          Эта информация поможет врачам и попадёт в SOS-сообщение
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-7 pb-4">
        <Input
          label="Группа крови"
          placeholder="напр. A+ (II)"
          value={medicalCard.bloodType}
          onChange={(value) => updateMedical({ bloodType: value })}
          maxLength={20}
        />
        <Input
          label="Аллергии"
          placeholder="напр. Пенициллин"
          value={medicalCard.allergies}
          onChange={(value) => updateMedical({ allergies: value })}
          maxLength={120}
        />
        <Input
          label="Заболевания"
          placeholder="напр. Диабет"
          value={medicalCard.conditions}
          onChange={(value) => updateMedical({ conditions: value })}
          maxLength={160}
        />
        <Input
          label="Постоянные лекарства"
          placeholder="напр. Инсулин 10 ЕД"
          value={medicalCard.medications}
          onChange={(value) => updateMedical({ medications: value })}
          maxLength={160}
        />
        <Input
          label="Другое"
          placeholder="напр. Кардиостимулятор"
          value={medicalCard.other}
          onChange={(value) => updateMedical({ other: value })}
          maxLength={160}
        />
      </div>

      <div className="screen-pad-bottom flex shrink-0 gap-3 bg-black px-7 pt-3">
        <Button variant="secondary" onClick={onBack} className="flex-1">
          Назад
        </Button>
        <Button onClick={onFinish} className="flex-[2]">
          Сохранить
        </Button>
      </div>
    </motion.div>
  );
}
