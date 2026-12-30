import { useCallback, useRef } from 'react';

interface Position {
	x: number;
	y: number;
}

export interface TileModifiers {
	ctrl?: boolean;
	shift?: boolean;
}

interface UseCanvasMouseParams {
	zoom: number;
	tileSize: number;
	isToolActive: boolean;
	setIsToolActive: (value: boolean) => void;
	setPreviewPosition: (pos: Position | null) => void;
	onTileClick: (x: number, y: number, modifiers?: TileModifiers) => void;
	onTileDrag: (x: number, y: number, modifiers?: TileModifiers) => void;
	onStrokeStart?: () => void;
	onStrokeEnd?: () => void;
}

export function useCanvasMouse({
	zoom,
	tileSize,
	isToolActive,
	setIsToolActive,
	setPreviewPosition,
	onTileClick,
	onTileDrag,
	onStrokeStart,
	onStrokeEnd,
}: UseCanvasMouseParams) {
	const lastTileRef = useRef<Position | null>(null);
	const isDraggingStrokeRef = useRef(false);

	const getTileFromEvent = useCallback(
		(e: React.MouseEvent<HTMLCanvasElement>) => {
			const rect = e.currentTarget.getBoundingClientRect();
			const x = Math.floor((e.clientX - rect.left) / (tileSize * zoom));
			const y = Math.floor((e.clientY - rect.top) / (tileSize * zoom));
			return { x, y };
		},
		[tileSize, zoom]
	);

	const getModifiers = (e: React.MouseEvent): TileModifiers => ({
		ctrl: e.ctrlKey || e.metaKey,
		shift: e.shiftKey,
	});

	const handleMouseDown = useCallback(
		(e: React.MouseEvent<HTMLCanvasElement>) => {
			const { x, y } = getTileFromEvent(e);
			lastTileRef.current = { x, y };
			setIsToolActive(true);
			onTileClick(x, y, getModifiers(e));
			isDraggingStrokeRef.current = true;
			onStrokeStart?.();
		},
		[getTileFromEvent, onStrokeStart, onTileClick, setIsToolActive]
	);

	const handleMouseMove = useCallback(
		(e: React.MouseEvent<HTMLCanvasElement>) => {
			const { x, y } = getTileFromEvent(e);
			if (lastTileRef.current && lastTileRef.current.x === x && lastTileRef.current.y === y) {
				return;
			}
			lastTileRef.current = { x, y };
			setPreviewPosition({ x, y });

			if (isToolActive) {
				onTileDrag(x, y, getModifiers(e));
			}
		},
		[getTileFromEvent, isToolActive, onTileDrag, setPreviewPosition]
	);

	const handleMouseUp = useCallback(() => {
		setIsToolActive(false);
		if (isDraggingStrokeRef.current) {
			isDraggingStrokeRef.current = false;
			onStrokeEnd?.();
		}
	}, [onStrokeEnd, setIsToolActive]);

	const handleMouseLeave = useCallback(() => {
		lastTileRef.current = null;
		setIsToolActive(false);
		setPreviewPosition(null);
		if (isDraggingStrokeRef.current) {
			isDraggingStrokeRef.current = false;
			onStrokeEnd?.();
		}
	}, [onStrokeEnd, setIsToolActive, setPreviewPosition]);

	return {
		handleMouseDown,
		handleMouseMove,
		handleMouseUp,
		handleMouseLeave,
	};
}