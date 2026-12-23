import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AIPreset = "ollama" | "openai" | "openrouter" | "custom";

export interface Settings {
  theme: "light" | "dark";
  fontSize: number;
  language: string;
  autoIdentifyItems: boolean;
  useLocalAI: boolean;
  localAIEndpoint: string;
  localAIModel: string;
  aiApiKey: string;
  aiPreset: AIPreset;
  onboarded: boolean;
  discoverTopics: string[];
}

export const AI_PRESETS: Record<Exclude<AIPreset, "custom">, { endpoint: string; model: string; label: string }> = {
  ollama: { endpoint: "http://localhost:11434/v1/chat/completions", model: "deepseek-r1:32b", label: "Ollama" },
  openai: { endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini", label: "OpenAI" },
  openrouter: { endpoint: "https://openrouter.ai/api/v1/chat/completions", model: "openai/gpt-4o-mini", label: "OpenRouter" },
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  fontSize: 16,
  language: "en",
  autoIdentifyItems: true,
  useLocalAI: false,
  localAIEndpoint: AI_PRESETS.ollama.endpoint,
  localAIModel: AI_PRESETS.ollama.model,
  aiApiKey: "",
  aiPreset: "ollama",
  onboarded: false,
  discoverTopics: [],
};

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}

export const useSettings = create<SettingsStore>()(
  persist((set) => ({ ...DEFAULT_SETTINGS, set: (patch) => set(patch) }), {
    name: "notekeeper.settings",
    storage: createJSONStorage(() => localStorage),
    partialize: ({ set: _set, ...rest }) => rest,
  }),
);

/** True when an AI endpoint is configured and enabled. */
export const aiEnabled = (s: Settings) => s.useLocalAI && !!s.localAIEndpoint && !!s.localAIModel;
