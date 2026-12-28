import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

export default withMermaid(
	defineConfig({
		title: 'MonsterMaker',
		description:
			'Decoupled 2D RPG Game Editor (Electron + React) & Native C++17 / OpenGL Engine with Lua Scripting',
		base: '/monster-maker/',
		lang: 'en-US',
		cleanUrls: true,
		head: [
			[
				'link',
				{
					rel: 'icon',
					type: 'image/svg+xml',
					href: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="%233b82f6" stroke="%23111827" stroke-width="6"/><path d="M4 50h92" stroke="%23111827" stroke-width="6"/><circle cx="50" cy="50" r="14" fill="%23fff" stroke="%23111827" stroke-width="6"/></svg>',
				},
			],
		],
		vite: {
			optimizeDeps: {
				include: ['fastdom', 'mermaid'],
			},
		},
		themeConfig: {
			nav: [
				{ text: 'Guide', link: '/guide/getting-started' },
				{ text: 'Architecture', link: '/architecture/overview' },
				{ text: 'Lua API', link: '/api/globals-and-world' },
			],
			sidebar: {
				'/guide/': [
					{
						text: 'Guide',
						items: [
							{ text: 'Getting Started', link: '/guide/getting-started' },
							{ text: 'Editor Overview', link: '/guide/editor-overview' },
							{ text: 'Lua Scripting & Lifecycle', link: '/guide/scripting-lifecycle' },
							{ text: 'UI & Lua Data Binding', link: '/guide/ui-data-binding' },
						],
					},
				],
				'/architecture/': [
					{
						text: 'Architecture',
						items: [
							{ text: 'System Overview', link: '/architecture/overview' },
							{ text: 'Engine UML Diagrams', link: '/architecture/engine-uml' },
							{
								text: 'Design Patterns & Performance',
								link: '/architecture/patterns-and-performance',
							},
							{ text: 'Testing & CI', link: '/architecture/testing-and-ci' },
						],
					},
				],
				'/api/': [
					{
						text: 'Lua API Reference',
						items: [
							{ text: 'Globals & World', link: '/api/globals-and-world' },
							{ text: 'Entity', link: '/api/entity' },
							{ text: 'Components', link: '/api/components' },
							{ text: 'UI, Dialog & Localization', link: '/api/ui-dialog-lang' },
							{ text: 'Memory, Audio & Input', link: '/api/memory-audio-input' },
							{ text: 'Enums & Keys', link: '/api/enums' },
						],
					},
				],
			},
			search: {
				provider: 'local',
			},
			socialLinks: [
				{ icon: 'github', link: 'https://github.com/inkih04/monster-maker' },
			],
			footer: {
				message: 'Released under the MIT License.',
				copyright: 'MonsterMaker — Built by Víctor Díez Serrano',
			},
		},
		mermaid: {},
	})
);
