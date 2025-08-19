import { create } from "zustand";
import { persist } from "zustand/middleware";
import { nanoid } from "nanoid";

export type Message = { id: string; role: "user" | "assistant"; content: string };

interface ChatState {
    messages: Message[];
    addMessage: (role: "user" | "assistant", content: string) => void;
    clear: () => void;
}

export const useChatStore = create<ChatState>()(
    persist(
        (set) => ({
            messages: [],
            addMessage: (role, content) =>
                set((s) => ({
                    messages: [...s.messages, { id: nanoid(), role, content }],
                })),
            clear: () => set({ messages: [] }),
        }),
        {
            name: "chat-storage", // 本地存储的 key，可以根据需要改
        }
    )
);
