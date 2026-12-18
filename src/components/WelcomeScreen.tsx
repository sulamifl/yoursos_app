import { useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Mic, Volume2 } from "lucide-react";
import { Button } from "./ui";

interface Props {
  onVoiceSetup: () => void;
  onActivateVolume: () => void;
  onContinue: () => void;
  buttonEnabled: boolean;
}

export function WelcomeScreen({
  onVoiceSetup,
  onActivateVolume,
  onContinue,
  buttonEnabled,
}: Props) {
  const [volumeConfirmed, setVolumeConfirmed] = useState(false);

  const handleVolume = () => {
    setVolumeConfirmed(true);
    onActivateVolume();
  };

  return (
    <motion.div
      key="step0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="screen-pad-top screen-pad-bottom flex h-full flex-col overflow-y-auto bg-black px-7"
    >
      <div className="mb-8 mt-1 text-center">
        <h1 className="mb-3 text-[33px] font-black leading-[1.1] tracking-tight">
          Добро пожаловать
          <br />в YourSOS
        </h1>
        <p className="px-2 text-[12px] font-medium leading-relaxed text-zinc-500">
          Настройте способы вызова помощи:
          <br />
          голос, кнопка на экране и кнопки громкости.
        </p>
      </div>

      <div className="mb-auto space-y-5">
        {/* Voice ID setup card */}
        <div className="flex items-center gap-5 rounded-[30px] border border-zinc-800 bg-zinc-900/50 p-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-black">
            <Mic size={30} />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="mb-1 text-[19px] font-black leading-tight">
              Голосовая активация
            </h3>
            <p className="mb-3.5 text-[11px] font-bold text-zinc-500">
              (Используйте кодовое слово)
            </p>
            <Button
              variant="outline"
              onClick={onVoiceSetup}
              className="rounded-xl px-5 py-2 text-[11px]"
            >
              Настроить
            </Button>
          </div>
        </div>

        {/* Volume buttons card */}
        <div className="flex items-center gap-5 rounded-[30px] border border-zinc-800 bg-zinc-900/50 p-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-black">
            <div className="flex items-center gap-0.5">
              <Volume2 size={29} />
              <span className="text-2xl font-black leading-none">+</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="mb-1 text-[19px] font-black leading-tight">
              Кнопки громкости
            </h3>
            <p className="mb-3.5 text-[11px] font-bold text-zinc-500">
              (Удерживайте 3 сек)
            </p>
            <Button
              variant="outline"
              onClick={handleVolume}
              className="rounded-xl px-5 py-2 text-[11px]"
            >
              {volumeConfirmed && buttonEnabled ? (
                <>
                  <CheckCircle2 size={14} /> Активно
                </>
              ) : (
                "Активировать"
              )}
            </Button>
          </div>
        </div>

        {volumeConfirmed && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-3 text-center text-[10px] font-bold leading-relaxed text-zinc-500"
          >
            Удерживайте качельку громкости на боковой рамке телефона 3 секунды —
            сработает SOS.
          </motion.p>
        )}
      </div>

      <Button
        onClick={onContinue}
        className="mt-7 w-full rounded-[24px] py-4 text-lg"
      >
        Продолжить
      </Button>
    </motion.div>
  );
}
