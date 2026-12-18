export interface Contact {
  id: string;
  name: string;
  phone: string;
  messengerPhone?: string;
}

export interface MedicalCard {
  bloodType: string;
  allergies: string;
  conditions: string;
  medications: string;
  other: string;
}

export interface UserSettings {
  onboardingComplete: boolean;
  codeWord: string;
  cancelWord: string;
  defaultService: "112" | "102" | "103";
  contacts: Contact[];
  medicalCard: MedicalCard;
  voiceEnabled: boolean;
  buttonEnabled: boolean;
  isKidMode: boolean;
}

export type SosPhase = "idle" | "countdown" | "active";
export type SimulationPhase = "sms" | "call";
export type EmergencyTrigger = "button" | "voice" | "volume";
export type AppTab = "home" | "contacts" | "settings";
export type OnboardingStep = 0 | 1 | 2 | 3 | 4 | 5;

export const DEFAULT_SETTINGS: UserSettings = {
  onboardingComplete: false,
  codeWord: "",
  cancelWord: "Отмена",
  defaultService: "112",
  contacts: [],
  medicalCard: {
    bloodType: "",
    allergies: "",
    conditions: "",
    medications: "",
    other: "",
  },
  voiceEnabled: true,
  buttonEnabled: true,
  isKidMode: false,
};

export const SETTINGS_STORAGE_KEY = "yoursos_settings";
export const LEGACY_SETTINGS_STORAGE_KEY = "safecircle_settings";

/** Safely merges persisted (possibly old or partial) settings with defaults. */
export function loadSettings(): UserSettings {
  try {
    const saved =
      localStorage.getItem(SETTINGS_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY);
    if (!saved) return { ...DEFAULT_SETTINGS, medicalCard: { ...DEFAULT_SETTINGS.medicalCard } };
    const parsed = JSON.parse(saved) as Partial<UserSettings>;
    const contacts = Array.isArray(parsed.contacts)
      ? parsed.contacts.filter((c): c is Contact => Boolean(c && c.id && c.phone))
      : [];
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultService: ["112", "102", "103"].includes(parsed.defaultService as string)
        ? (parsed.defaultService as UserSettings["defaultService"])
        : DEFAULT_SETTINGS.defaultService,
      contacts,
      medicalCard: { ...DEFAULT_SETTINGS.medicalCard, ...(parsed.medicalCard ?? {}) },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, medicalCard: { ...DEFAULT_SETTINGS.medicalCard } };
  }
}
