import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UserState {
    walletAddress: string | null;
    setWallet: (addr: string | null) => void;
}

export const useUserStore = create<UserState>()(
    persist(
        (set) => ({
            walletAddress: null,
            setWallet: (addr) => set({ walletAddress: addr }),
        }),
        {
            name: "user-storage", // 存储 key，可根据需求修改
        }
    )
);
