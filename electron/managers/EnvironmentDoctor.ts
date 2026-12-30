import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { detectVcpkgToolchain, resolveEngineSourceDir } from './EngineBuildManager';

export type EnvironmentCheckId = 'engineSource' | 'cmake' | 'compiler' | 'buildTool' | 'vcpkg';

export interface EnvironmentCheckItem {
	id: EnvironmentCheckId;
	label: string;
	ok: boolean;
	detail: string;
	hint?: string;
}

export interface EnvironmentReport {
	ok: boolean;
	checks: EnvironmentCheckItem[];
}

export interface CommandProbeResult {
	ok: boolean;
	output?: string;
}

export type CommandRunner = (command: string, args: string[]) => CommandProbeResult;

export interface EnvironmentDoctorOptions {
	engineDir?: string;
	runCommand?: CommandRunner;
	detectVcpkg?: () => string | null;
	fileExists?: (p: string) => boolean;
}

function defaultRunCommand(command: string, args: string[]): CommandProbeResult {
	try {
		const stdout = execFileSync(command, args, {
			encoding: 'utf-8',
			timeout: 3000,
			stdio: ['ignore', 'pipe', 'pipe'],
		});
		const firstLine = stdout
			.split(/\r?\n/)
			.map((line) => line.trim())
			.find((line) => line.length > 0);
		return { ok: true, output: firstLine ?? 'available' };
	} catch {
		return { ok: false };
	}
}

function probeFirstAvailable(
	runCommand: CommandRunner,
	candidates: Array<[string, string[]]>
): { command: string; output: string } | null {
	for (const [command, args] of candidates) {
		const result = runCommand(command, args);
		if (result.ok) {
			return { command, output: result.output ?? 'available' };
		}
	}
	return null;
}

export function runEnvironmentDoctor(options: EnvironmentDoctorOptions = {}): EnvironmentReport {
	const runCommand = options.runCommand ?? defaultRunCommand;
	const detectVcpkg = options.detectVcpkg ?? (() => detectVcpkgToolchain());
	const fileExists = options.fileExists ?? ((p: string) => fs.existsSync(p));

	const engineDir = resolveEngineSourceDir(options.engineDir);
	const cmakeListsPath = path.join(engineDir, 'CMakeLists.txt');
	const hasEngineSource = fileExists(cmakeListsPath);

	const checks: EnvironmentCheckItem[] = [];

	checks.push(
		hasEngineSource
			? {
					id: 'engineSource',
					label: 'Engine Source',
					ok: true,
					detail: cmakeListsPath,
				}
			: {
					id: 'engineSource',
					label: 'Engine Source',
					ok: false,
					detail: `Not found at ${cmakeListsPath}`,
					hint: 'SDK mode requires the engine/ directory containing CMakeLists.txt.',
				}
	);

	const cmake = probeFirstAvailable(runCommand, [['cmake', ['--version']]]);
	checks.push(
		cmake
			? {
					id: 'cmake',
					label: 'CMake',
					ok: true,
					detail: cmake.output,
				}
			: {
					id: 'cmake',
					label: 'CMake',
					ok: false,
					detail: 'Not found in PATH',
					hint: 'Install CMake (>= 3.20) and ensure cmake is available in PATH.',
				}
	);

	const compiler = probeFirstAvailable(runCommand, [
		['g++', ['--version']],
		['clang++', ['--version']],
		['c++', ['--version']],
	]);
	checks.push(
		compiler
			? {
					id: 'compiler',
					label: 'C++ Compiler',
					ok: true,
					detail: `${compiler.command} (${compiler.output})`,
				}
			: {
					id: 'compiler',
					label: 'C++ Compiler',
					ok: false,
					detail: 'No g++, clang++, or c++ found in PATH',
					hint: 'Install g++ or clang++ (e.g., build-essential on Linux or Xcode Command Line Tools on macOS).',
				}
	);

	const buildTool = probeFirstAvailable(runCommand, [
		['ninja', ['--version']],
		['make', ['--version']],
	]);
	checks.push(
		buildTool
			? {
					id: 'buildTool',
					label: 'Build Tool',
					ok: true,
					detail: `${buildTool.command} (${buildTool.output})`,
				}
			: {
					id: 'buildTool',
					label: 'Build Tool',
					ok: false,
					detail: 'No ninja or make found in PATH',
					hint: 'Install ninja or make and ensure it is available in PATH.',
				}
	);

	const vcpkgPath = detectVcpkg();
	checks.push(
		vcpkgPath
			? {
					id: 'vcpkg',
					label: 'vcpkg Toolchain',
					ok: true,
					detail: vcpkgPath,
				}
			: {
					id: 'vcpkg',
					label: 'vcpkg Toolchain',
					ok: false,
					detail: 'vcpkg.cmake not found',
					hint: 'Set VCPKG_ROOT or install vcpkg in ~/vcpkg or /opt/vcpkg.',
				}
	);

	return {
		ok: checks.every((check) => check.ok),
		checks,
	};
}

export function formatEnvironmentReport(report: EnvironmentReport): string {
	return report.checks
		.map((check) => {
			if (check.ok) {
				return `✓ ${check.label}: ${check.detail}`;
			}
			const line = `✗ ${check.label}: ${check.detail}`;
			return check.hint ? `${line}\n  → ${check.hint}` : line;
		})
		.join('\n');
}
