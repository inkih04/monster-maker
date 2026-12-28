import { create } from 'zustand';

type RunMode = 'play' | 'debug' | 'build' | null;
type BuildStatus = 'idle' | 'building' | 'success' | 'error';
type EditorMode = 'map' | 'code' | null;
type CodeEditorMode = 'single' | 'duo' | 'dialog' | 'json' | null;

interface EngineStore {
	isRunning: boolean;
	isCompiling: boolean;
	buildStatus: BuildStatus;
	runMode: RunMode;
	editorMode: EditorMode;
	codeEditorMode: CodeEditorMode;
	translate: boolean;

	paused: boolean;

	chagePaused: (value: boolean) => void;
	changeCodeEditorMode: (mode: CodeEditorMode) => void;
	changeEditorMode: (mode: EditorMode) => void;
	startEngine: (mode: 'play' | 'debug', mapPath?: string) => void;
	stopEngine: () => void;
	startCompiling: () => void;
	finishCompiling: (success: boolean) => void;
	closeBuildTerminal: () => void;
	changeTranslate: (value: boolean) => void;
	setEngineRunning: (running: boolean) => void;
	resetEngineState: () => void;
	reset: () => void;
}

export const useEngineStore = create<EngineStore>((set) => ({
	isRunning: false,
	isCompiling: false,
	buildStatus: 'idle',
	runMode: null,
	editorMode: 'map',
	codeEditorMode: null,
	translate: false,
	paused: false,

	changeCodeEditorMode(mode) {
		set({ codeEditorMode: mode });
	},
	chagePaused(value) {
		set({ paused: value });
	},

	changeTranslate(value) {
		set({ translate: value });
	},

	changeEditorMode(mode) {
		set({ editorMode: mode });
	},
	startEngine: (mode, mapPath) => {
		set({ isRunning: true, runMode: mode });
		console.log(`Engine starting in ${mode} mode`, mapPath ? `with map: ${mapPath}` : '');
	},

	stopEngine: () => {
		set({ isRunning: false, runMode: null });
		console.log('Stopping engine...');
	},

	startCompiling: () => {
		set({ isCompiling: true, buildStatus: 'building', runMode: 'build' });
	},

	finishCompiling: (success) => {
		set({ isCompiling: false, buildStatus: success ? 'success' : 'error' });
	},

	closeBuildTerminal: () => {
		set({ isCompiling: false, buildStatus: 'idle', runMode: null });
	},

	setEngineRunning: (running) => {
		if (!running) {
			set({ isRunning: false, runMode: null });
		} else {
			set({ isRunning: running });
		}
	},

	resetEngineState: () => {
		set({ isRunning: false, runMode: null, paused: false });
		console.log('Engine state reset');
	},
	reset: () => {
		set({
			isRunning: false,
			isCompiling: false,
			buildStatus: 'idle',
			runMode: null,
			editorMode: 'map',
			translate: false,
			codeEditorMode: null,
			paused: false,
		});
		console.log('Engine state reset');
	},
}));
