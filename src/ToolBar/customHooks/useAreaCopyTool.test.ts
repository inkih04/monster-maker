/* eslint-disable @typescript-eslint/no-explicit-any */
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAreaCopyTool } from './useAreaCopyTool';
import { useMapStore } from '../../Map/MapGState';

vi.mock('../../Map/MapGState', () => {
	const mockGetState = vi.fn();
	const mockSetState = vi.fn();

	const useStore: any = vi.fn((selector) => {
		return selector(mockGetState());
	});

	useStore.getState = mockGetState;
	useStore.setState = mockSetState;

	return {
		useMapStore: useStore,
	};
});

describe('useAreaCopyTool', () => {
	const mockToggleSelectedTilePosition = vi.fn();
	const mockSetIsDirty = vi.fn();

	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('should return initial state correctly', () => {
		const state = {
			paintedTiles: [],
			activeLayer: 'ground',
			selectedTilePositions: [],
			toggleSelectedTilePosition: mockToggleSelectedTilePosition,
			setIsDirty: mockSetIsDirty,
			map: { tileSize: 16, entities: {} },
		};

		(useMapStore.getState as any).mockReturnValue(state);
		(useMapStore as any).mockImplementation((selector: any) => selector(state));

		const { result } = renderHook(() => useAreaCopyTool());

		expect(result.current.isActive).toBe(false);
		expect(result.current.previewPosition).toBeNull();
		expect(result.current.copiedTiles).toEqual([]);
	});

	it('should allow copying a tile to selectedTilePositions via ctrl+click', () => {
		const state = {
			paintedTiles: [
				{
					x: 1,
					y: 1,
					layer: 'ground',
					entityId: 'tile1',
					tilesetX: 0,
					tilesetY: 0,
					spriteSheetPath: 'test.png',
				},
			],
			activeLayer: 'ground',
			selectedTilePositions: [],
			toggleSelectedTilePosition: mockToggleSelectedTilePosition,
			setIsDirty: mockSetIsDirty,
			map: {
				tileSize: 16,
				entities: {
					tile1: { id: 'tile1', layer: 'ground', components: { POSITION: { x: 16, y: 16 } } },
				},
			},
		};

		(useMapStore.getState as any).mockReturnValue(state);
		(useMapStore as any).mockImplementation((selector: any) => selector(state));

		const { result } = renderHook(() => useAreaCopyTool());

		act(() => {
			result.current.onTileClick(1, 1, { ctrl: true });
		});

		expect(mockToggleSelectedTilePosition).toHaveBeenCalledWith({ x: 1, y: 1, layer: 'ground' });
	});

	it('should copy tile from one layer and paste it to a different activeLayer', () => {
		const state = {
			paintedTiles: [
				{
					x: 1,
					y: 1,
					layer: 'ground',
					entityId: 'tile1',
					tilesetX: 0,
					tilesetY: 0,
					spriteSheetPath: 'test.png',
				},
			],
			activeLayer: 'decoration', // pasting to decoration
			selectedTilePositions: [{ x: 1, y: 1, layer: 'ground' }],
			toggleSelectedTilePosition: mockToggleSelectedTilePosition,
			setIsDirty: mockSetIsDirty,
			map: {
				tileSize: 16,
				entities: {
					tile1: { id: 'tile1', layer: 'ground', components: { POSITION: { x: 16, y: 16 } } },
				},
			},
		};

		(useMapStore.getState as any).mockReturnValue(state);
		(useMapStore as any).mockImplementation((selector: any) => selector(state));

		const { result } = renderHook(() => useAreaCopyTool());

		act(() => {
			result.current.onTileClick(2, 2); // paste to (2, 2)
		});

		expect(mockSetIsDirty).toHaveBeenCalledWith(true);
		expect(useMapStore.setState).toHaveBeenCalled();

		const setStateArg = (useMapStore.setState as any).mock.calls[0][0];

		// Check that the new tile was added to 'decoration' layer
		expect(setStateArg.paintedTiles).toHaveLength(2);
		const newTile = setStateArg.paintedTiles.find((t: any) => t.x === 2 && t.y === 2);
		expect(newTile).toBeDefined();
		expect(newTile.layer).toBe('decoration');

		// Check that the new entity has its layer property set to 'decoration'
		const newEntityId = newTile.entityId;
		const newEntity = setStateArg.map.entities[newEntityId];
		expect(newEntity).toBeDefined();
		expect(newEntity.layer).toBe('decoration');
		expect(newEntity.components.POSITION.x).toBe(32);
		expect(newEntity.components.POSITION.y).toBe(32);
	});

	it('should overwrite existing tiles on the activeLayer at destination', () => {
		const state = {
			paintedTiles: [
				{
					x: 1,
					y: 1,
					layer: 'ground',
					entityId: 'tile1',
					tilesetX: 0,
					tilesetY: 0,
					spriteSheetPath: 'test.png',
				},
				{
					x: 2,
					y: 2,
					layer: 'decoration',
					entityId: 'tile_existing',
					tilesetX: 1,
					tilesetY: 1,
					spriteSheetPath: 'test.png',
				},
			],
			activeLayer: 'decoration',
			selectedTilePositions: [{ x: 1, y: 1, layer: 'ground' }],
			toggleSelectedTilePosition: mockToggleSelectedTilePosition,
			setIsDirty: mockSetIsDirty,
			map: {
				tileSize: 16,
				entities: {
					tile1: { id: 'tile1', layer: 'ground', components: { POSITION: { x: 16, y: 16 } } },
					tile_existing: {
						id: 'tile_existing',
						layer: 'decoration',
						components: { POSITION: { x: 32, y: 32 } },
					},
				},
			},
		};

		(useMapStore.getState as any).mockReturnValue(state);
		(useMapStore as any).mockImplementation((selector: any) => selector(state));

		const { result } = renderHook(() => useAreaCopyTool());

		act(() => {
			result.current.onTileClick(2, 2); // paste onto (2, 2) on decoration layer
		});

		expect(mockSetIsDirty).toHaveBeenCalledWith(true);
		expect(useMapStore.setState).toHaveBeenCalled();

		const setStateArg = (useMapStore.setState as any).mock.calls[0][0];

		// The existing tile 'tile_existing' should be deleted, and replaced by the new copy
		expect(setStateArg.map.entities['tile_existing']).toBeUndefined();

		const replacedTile = setStateArg.paintedTiles.find((t: any) => t.x === 2 && t.y === 2);
		expect(replacedTile).toBeDefined();
		expect(replacedTile.entityId).not.toBe('tile_existing');
		expect(replacedTile.layer).toBe('decoration');
	});
});
