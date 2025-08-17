import { create } from "zustand";

interface UserState {
    walletAddress: string | null;
    setWallet: (addr: string | null) => void;
}

export const useUserStore = create<UserState>((set) => ({
    walletAddress: null,
    setWallet: (addr) => set({ walletAddress: addr }),
}));
