import { useEffect, useRef } from 'react';
import { drawGrid, drawSelection } from '../utils/canvasUtils';
import { TileSelection } from '../../Tileset/TileSetGState';

interface UseGridCanvasProps {
	zoom: number;
	tileSize: number;
	selectedArea: TileSelection | null;
	drawBackground?: (ctx: CanvasRenderingContext2D) => void;
	minWidth?: number;
	minHeight?: number;
	redrawTrigger?: unknown;
	hideGridAndSelection?: boolean;
}

export function useGridCanvas({
	zoom,
	tileSize,
	selectedArea,
	drawBackground,
	minWidth = 0,
	minHeight = 0,
	redrawTrigger,
	hideGridAndSelection = false,
}: UseGridCanvasProps) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	const renderRef = useRef<() => void>(() => {});

	useEffect(() => {
		const canvas = canvasRef.current;
		const container = containerRef.current;
		if (!canvas || !container) return;

		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		const renderCanvas = () => {
			const targetWidth = Math.max(container.clientWidth, minWidth);
			const targetHeight = Math.max(container.clientHeight, minHeight);

			if (canvas.width !== targetWidth) {
				canvas.width = targetWidth;
			}
			if (canvas.height !== targetHeight) {
				canvas.height = targetHeight;
			}

			ctx.clearRect(0, 0, canvas.width, canvas.height);
			drawBackground?.(ctx);
			if (!hideGridAndSelection) {
				const scaledTileSize = tileSize * zoom;

				drawGrid({
					ctx,
					width: canvas.width,
					height: canvas.height,
					tileSize: scaledTileSize,
					color: 'white',
					opacity: 0.3,
					lineWidth: 1,
				});

				if (selectedArea) {
					const minX = Math.min(selectedArea.startX, selectedArea.endX);
					const maxX = Math.max(selectedArea.startX, selectedArea.endX);
					const minY = Math.min(selectedArea.startY, selectedArea.endY);
					const maxY = Math.max(selectedArea.startY, selectedArea.endY);

					drawSelection({
						ctx,
						minX,
						minY,
						width: maxX - minX + 1,
						height: maxY - minY + 1,
						tileSize: scaledTileSize,
						fillColor: '0,255,0',
						fillOpacity: 0.2,
						strokeColor: '#00ff0030',
						strokeWidth: 2,
					});
				}
			}
		};

		renderRef.current = renderCanvas;
		renderCanvas();
	}, [
		zoom,
		tileSize,
		selectedArea,
		drawBackground,
		minWidth,
		minHeight,
		redrawTrigger,
		hideGridAndSelection,
	]);

	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;

		const resizeObserver = new ResizeObserver(() => {
			renderRef.current();
		});

		resizeObserver.observe(container);

		return () => {
			resizeObserver.disconnect();
		};
	}, []);

	return { canvasRef, containerRef };
}
