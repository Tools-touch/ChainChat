import { create } from "zustand";
import { nanoid } from "nanoid";

export type Message = { id: string; role: "user" | "assistant"; content: string };

interface ChatState {
    messages: Message[];
    addMessage: (role: "user" | "assistant", content: string) => void;
    clear: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
    messages: [],
    addMessage: (role, content) =>
        set((s) => ({ messages: [...s.messages, { id: nanoid(), role, content }] })),
    clear: () => set({ messages: [] }),
}));
