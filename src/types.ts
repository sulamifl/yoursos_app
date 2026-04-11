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
