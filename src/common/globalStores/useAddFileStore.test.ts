import { describe, it, expect, beforeEach } from 'vitest';
import { useAddFileStore } from './useAddFileStore';

describe('useAddFileStore', () => {
	beforeEach(() => {
		useAddFileStore.getState().close();
	});

	it('defaults to closed', () => {
		expect(useAddFileStore.getState().isOpen).toBe(false);
	});

	it('opens, closes, and sets open state', () => {
		useAddFileStore.getState().open();
		expect(useAddFileStore.getState().isOpen).toBe(true);

		useAddFileStore.getState().close();
		expect(useAddFileStore.getState().isOpen).toBe(false);

		useAddFileStore.getState().setOpen(true);
		expect(useAddFileStore.getState().isOpen).toBe(true);
	});
});
