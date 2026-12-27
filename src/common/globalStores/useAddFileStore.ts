import { create } from 'zustand';

interface AddFileStore {
	isOpen: boolean;
	setOpen: (open: boolean) => void;
	open: () => void;
	close: () => void;
}

export const useAddFileStore = create<AddFileStore>((set) => ({
	isOpen: false,
	setOpen: (open) => set({ isOpen: open }),
	open: () => set({ isOpen: true }),
	close: () => set({ isOpen: false }),
}));
