import { create } from 'zustand';
import type { AIChatMessage, AIProposal, AIProviderSettings } from '@/types/ai';
import { generateId } from '@/core/geometry/math';
import { useSceneStore } from './useSceneStore';

const STORAGE_KEY = 'sketchforge:ai-byok-settings';

const DEFAULT_SETTINGS: AIProviderSettings = {
  provider: 'gemini',
  geminiKey: '',
  geminiModel: 'gemini-2.5-flash',
  pollinationsKey: '',
  pollinationsModel: 'openai',
  pollinationsImageModel: 'flux',
  openaiKey: '',
  openaiModel: 'gpt-4o-mini',
  openaiBaseUrl: 'https://api.openai.com/v1',
  anthropicKey: '',
  anthropicModel: 'claude-3-5-sonnet-latest',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.1',
};

function loadSettings(): AIProviderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AIProviderSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface AIState {
  settings: AIProviderSettings;
  messages: AIChatMessage[];
  pendingProposal: AIProposal | null;
  loading: boolean;
  error: string | null;

  updateSettings: (patch: Partial<AIProviderSettings>) => void;
  addMessage: (role: 'user' | 'assistant', text: string) => void;
  setPendingProposal: (proposal: AIProposal | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  acceptProposal: () => void;
  rejectProposal: () => void;
  clearMessages: () => void;
}

export const useAIStore = create<AIState>((set, get) => ({
  settings: loadSettings(),
  messages: [],
  pendingProposal: null,
  loading: false,
  error: null,

  updateSettings: (patch) =>
    set((state) => {
      const next = { ...state.settings, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return { settings: next };
    }),

  addMessage: (role, text) =>
    set((state) => ({
      messages: [
        ...state.messages,
        { id: generateId(), role, text, timestamp: Date.now() },
      ],
    })),

  setPendingProposal: (pendingProposal) => set({ pendingProposal }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  acceptProposal: () => {
    const proposal = get().pendingProposal;
    if (!proposal) return;
    const scene = useSceneStore.getState();

    if (proposal.assets) {
      for (const asset of Object.values(proposal.assets)) {
        scene.addAsset(asset);
      }
    }
    if (proposal.deletions.length > 0) {
      scene.deleteElements(proposal.deletions, `AI: ${proposal.title}`, true);
    }
    if (proposal.updates.length > 0) {
      scene.updateElements(proposal.updates, `AI: ${proposal.title}`, true);
    }
    if (proposal.additions.length > 0) {
      scene.addElements(proposal.additions, `AI: ${proposal.title}`, true);
    }

    set((state) => ({
      pendingProposal: null,
      messages: [
        ...state.messages,
        {
          id: generateId(),
          role: 'assistant',
          text: `Applied: ${proposal.title} (${proposal.summary}).`,
          timestamp: Date.now(),
        },
      ],
    }));
  },

  rejectProposal: () => {
    const proposal = get().pendingProposal;
    if (!proposal) return;
    set((state) => ({
      pendingProposal: null,
      messages: [
        ...state.messages,
        {
          id: generateId(),
          role: 'assistant',
          text: `Rejected proposed changes for "${proposal.title}". Canvas unchanged.`,
          timestamp: Date.now(),
        },
      ],
    }));
  },

  clearMessages: () => set({ messages: [], error: null }),
}));
