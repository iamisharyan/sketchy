import type { SketchElement } from './elements';
import type { BinaryAsset } from './scene';

export type AIProviderId = 'gemini' | 'pollinations' | 'openai' | 'anthropic' | 'ollama';

export interface AIProviderSettings {
  provider: AIProviderId;
  geminiKey: string;
  geminiModel: string;
  pollinationsKey: string;
  pollinationsModel: string;
  pollinationsImageModel: string;
  openaiKey: string;
  openaiModel: string;
  openaiBaseUrl: string;
  anthropicKey: string;
  anthropicModel: string;
  ollamaUrl: string;
  ollamaModel: string;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

export interface AIProposal {
  id: string;
  title: string;
  summary: string;
  additions: SketchElement[];
  updates: SketchElement[];
  deletions: string[];
  assets?: Record<string, BinaryAsset>;
  previewImageUrl?: string;
}

export interface AIStructuredResponse {
  message?: string;
  diagram?: {
    layout?: 'flowchart' | 'tidy-tree' | 'mindmap' | 'grid' | 'radial';
    nodes?: {
      key: string;
      label: string;
      type?: 'rectangle' | 'rounded-rectangle' | 'ellipse' | 'diamond' | 'sticky-note';
      fillColor?: string;
      strokeColor?: string;
    }[];
    edges?: {
      from: string;
      to: string;
      label?: string;
    }[];
  };
  updates?: {
    id: string;
    label?: string;
    x?: number;
    y?: number;
    fillColor?: string;
    strokeColor?: string;
  }[];
  deletions?: string[];
}
