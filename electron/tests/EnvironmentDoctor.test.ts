import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
	app: {
		isPackaged: false,
		getPath: () => '/tmp/mock-userdata',
	},
}));

import {
	formatEnvironmentReport,
	runEnvironmentDoctor,
	type CommandRunner,
} from '../managers/EnvironmentDoctor';

describe('EnvironmentDoctor', () => {
	it('reports all checks OK when all dependencies are available', () => {
		const runCommand: CommandRunner = (command) => {
			const versions: Record<string, string> = {
				cmake: 'cmake version 3.28.1',
				'g++': 'g++ (Ubuntu 13.2.0) 13.2.0',
				ninja: '1.11.1',
			};
			return versions[command] ? { ok: true, output: versions[command] } : { ok: false };
		};

		const report = runEnvironmentDoctor({
			engineDir: '/repo/engine',
			fileExists: (p) => p === '/repo/engine/CMakeLists.txt',
			runCommand,
			detectVcpkg: () => '/opt/vcpkg/scripts/buildsystems/vcpkg.cmake',
		});

		expect(report.ok).toBe(true);
		expect(report.checks).toHaveLength(5);
		expect(report.checks.every((check) => check.ok)).toBe(true);

		const formatted = formatEnvironmentReport(report);
		expect(formatted.match(/✓/g)).toHaveLength(5);
		expect(formatted).not.toContain('✗');
		expect(formatted).not.toContain('→');
	});

	it('reports failures with hints when dependencies are missing', () => {
		const runCommand: CommandRunner = () => ({ ok: false });

		const report = runEnvironmentDoctor({
			engineDir: '/repo/engine',
			fileExists: () => false,
			runCommand,
			detectVcpkg: () => null,
		});

		expect(report.ok).toBe(false);
		expect(report.checks).toHaveLength(5);
		for (const check of report.checks) {
			expect(check.ok).toBe(false);
			expect(check.hint).toBeTruthy();
		}

		const formatted = formatEnvironmentReport(report);
		expect(formatted.match(/✗/g)).toHaveLength(5);
		expect(formatted.match(/→/g)).toHaveLength(5);
	});

	it('falls back to clang++ and make when g++ and ninja are unavailable', () => {
		const runCommand: CommandRunner = (command) => {
			if (command === 'cmake') return { ok: true, output: 'cmake version 3.30.0' };
			if (command === 'clang++') return { ok: true, output: 'clang version 18.1.3' };
			if (command === 'make') return { ok: true, output: 'GNU Make 4.3' };
			return { ok: false };
		};

		const report = runEnvironmentDoctor({
			engineDir: '/repo/engine',
			fileExists: () => true,
			runCommand,
			detectVcpkg: () => '/home/user/vcpkg/scripts/buildsystems/vcpkg.cmake',
		});

		expect(report.ok).toBe(true);
		const compiler = report.checks.find((c) => c.id === 'compiler');
		const buildTool = report.checks.find((c) => c.id === 'buildTool');
		expect(compiler?.detail).toContain('clang++');
		expect(buildTool?.detail).toContain('make');
	});
});
