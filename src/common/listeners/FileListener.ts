import { useEffect } from 'react';
import { useFileToBeCreatedStore } from '../globalStores/useFileToBeCreated';
import { useAddFileStore } from '../globalStores/useAddFileStore';
import { useMapStore } from '../../Map/MapGState';
import { useProjectStore } from '../../Project/ProjectConfigGState';
import { useFolderStore } from '../globalStores/useFolderStore';
import { useTileSetStore } from '../../Tileset/TileSetGState';
import { useEngineStore } from '../../ToolBar/EngineGState';
import { useCodeEditorStore } from '../../CodeEditor/CodeEditorGState';
import { scriptContent } from '../../Files/defaultContentFiles/scripts/scriptDefaultContent';
import { useTranslation } from 'react-i18next';
import { useNotify } from '../components/toast/ToastContext';

export function FileListener() {
	const openFileCreation = useFileToBeCreatedStore((state) => state.setOpen);
	const setFileExtension = useFileToBeCreatedStore((state) => state.setExtension);
	const setContent = useFileToBeCreatedStore((state) => state.setContent);

	const mapRelativePath = useMapStore((state) => state.mapRelativePath);
	const currentProject = useProjectStore((state) => state.currentProject);
	const exportToEngineFormat = useMapStore((state) => state.exportToEngineFormat);
	const setIsDirty = useMapStore((state) => state.setIsDirty);
	const { notify } = useNotify();
	const { t } = useTranslation();
	const resetMap = useMapStore((state) => state.reset);
	const resetProject = useProjectStore((state) => state.reset);
	const resetFolder = useFolderStore((state) => state.reset);
	const resetEditorMode = useEngineStore((state) => state.reset);
	const resetTileSet = useTileSetStore((state) => state.reset);

	useEffect(() => {
		const handleExport = async () => {
			const mapJson = exportToEngineFormat();

			try {
				const result = await window.api.exportMap(mapJson);

				if (result.success) {
					console.log('Map exported successfully to:', result.path);
				} else {
					console.error('Export error:', result.error);
				}
			} catch (error) {
				console.error('Export error:', error);
			}
		};

		const cleanup = window.api.onExportMapRequest(handleExport);

		return cleanup;
	}, [exportToEngineFormat]);

	useEffect(() => {
		const unsubCompress = window.api.onCompressMapsRequest(async () => {
			if (!currentProject) return;
			const result = await window.api.compressAllMaps(currentProject);
			notify('Maps', `${result.count} maps compressed`, result.success ? 'success' : 'error');
		});

		const unsubDecompress = window.api.onDecompressMapsRequest(async () => {
			if (!currentProject) return;
			const result = await window.api.decompressAllMaps(currentProject);
			notify('Maps', `${result.count} maps decompressed`, result.success ? 'success' : 'error');
		});

		return () => {
			unsubCompress();
			unsubDecompress();
		};
	}, [currentProject, notify]);

	useEffect(() => {
		let startTimer: ReturnType<typeof setTimeout> | null = null;

		const unsubCompile = window.api.onCompileEngineRequest(() => {
			const { isCompiling, isRunning, startCompiling } = useEngineStore.getState();

			if (isCompiling) {
				notify(
					t('engine.notifications.warning_title'),
					t('engine.notifications.compile_already_running'),
					'error',
					3000
				);
				return;
			}

			if (isRunning) {
				notify(
					t('engine.notifications.error_title'),
					t('engine.notifications.compile_stop_engine_first'),
					'error',
					3000
				);
				return;
			}

			startCompiling();
			notify(t('engine.notifications.title'), t('engine.notifications.compile_start'), 'success');

			startTimer = setTimeout(() => {
				void window.api.compileEngine(currentProject);
			}, 0);
		});

		const unsubBuildFinished = window.api.onEngineBuildFinished((result) => {
			useEngineStore.getState().finishCompiling(result.success);
			if (result.success) {
				notify(
					t('engine.notifications.title'),
					t('engine.notifications.compile_success'),
					'success',
					4000
				);
			} else {
				notify(
					t('engine.notifications.error_title'),
					result.error ?? t('engine.notifications.compile_fail'),
					'error',
					5000
				);
			}
		});

		return () => {
			if (startTimer) clearTimeout(startTimer);
			unsubCompile();
			unsubBuildFinished();
		};
	}, [currentProject, notify, t]);

	useEffect(() => {
		const cleanupCreate = window.api.onCreateNewFile((fileType) => {
			let extension = '';
			let defaultContent = '';

			switch (fileType) {
				case 'map':
					extension = '.map';
					defaultContent = JSON.stringify(
						{
							mapId: crypto.randomUUID(),
							width: 100,
							height: 100,
							tileSize: currentProject?.defaultTilesize || 16,
							entities: {},
						},
						null,
						2
					);
					break;
				case 'prefab':
					extension = '.prefab';
					defaultContent = JSON.stringify(
						{
							prefabId: crypto.randomUUID(),
							components: [],
						},
						null,
						2
					);
					break;
				case 'script':
					extension = '.lua';
					defaultContent = scriptContent;
					break;

				case 'data':
					extension = '.data';
					defaultContent = `{
					
}`;
					break;
				case 'dialog':
					extension = '.json';
					defaultContent = `{
  "dialogues": [
    {
      "id": "new_dialogue_1",
      "pages": [
        {
          "speaker": "",
          "text": ""
        }
      ]
    }
  ]
}`;
					break;
			}

			setFileExtension(extension);
			setContent(defaultContent);
			openFileCreation(true);
		});

		const cleanupAdd = window.api.onAddNewFile(() => {
			if (!currentProject || !useFolderStore.getState().selectedFolder) return;
			useAddFileStore.getState().open();
		});

		const cleanupSave = window.api.onSaveFile(async () => {
			const editorMode = useEngineStore.getState().editorMode;

			if (editorMode === 'code') {
				const codeEditorMode = useEngineStore.getState().codeEditorMode;

				if (codeEditorMode === 'single' || codeEditorMode === 'json') {
					const { openFile } = useCodeEditorStore.getState();
					if (!openFile || !currentProject) return;
					await window.api.saveFile(openFile.relativePath, openFile.content, currentProject);
					useCodeEditorStore.getState().markSaved();
					return;
				}

				if (codeEditorMode === 'duo') {
					const { openUiFile } = useCodeEditorStore.getState();
					if (!openUiFile || !currentProject) return;

					const rmliContent = JSON.stringify(
						{
							htmlPath: openUiFile.htmlPath,
							cssPath: openUiFile.cssPath,
							scriptPath: openUiFile.scriptPath,
						},
						null,
						2
					);

					await Promise.all([
						window.api.saveFile(openUiFile.htmlPath, openUiFile.htmlContent, currentProject),
						window.api.saveFile(openUiFile.cssPath, openUiFile.cssContent, currentProject),
						window.api.saveFile(openUiFile.rmliPath, rmliContent, currentProject),
					]);
					useCodeEditorStore.getState().markUiSaved();
					return;
				}
			}
			const contentMap = exportToEngineFormat();
			if (mapRelativePath && currentProject) {
				const result = await window.api.saveFile(mapRelativePath, contentMap, currentProject);
				setIsDirty(false);
				console.log('File saved:', result);
			} else {
				setFileExtension('.map');
				setContent(contentMap);
				openFileCreation(true);
			}
		});
		const cleanupCloseProject = window.api.onCloseProject(() => {
			resetMap();
			resetProject();
			resetFolder();
			resetTileSet();
			resetEditorMode();
		});

		return () => {
			cleanupCreate();
			cleanupAdd();
			cleanupSave();
			cleanupCloseProject();
		};
	}, [
		openFileCreation,
		setFileExtension,
		setContent,
		mapRelativePath,
		currentProject,
		exportToEngineFormat,
		setIsDirty,
		resetMap,
		resetProject,
		resetFolder,
		resetTileSet,
		resetEditorMode,
	]);

	return null;
}
