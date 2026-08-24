import { readdirSync } from 'node:fs';

/**
 * Windows on ARM: npm resolves optional native dependencies by machine architecture, so an
 * x64 Node running under emulation gets arm64 binaries it cannot load. The resulting failure
 * surfaces as an unrelated "Cannot find native binding" stack trace from the bundler.
 *
 * The machine's real architecture cannot be read from inside an emulated process — it reports
 * PROCESSOR_ARCHITECTURE=AMD64 and omits PROCESSOR_ARCHITEW6432 — so this checks the symptom
 * instead: which platform binaries npm actually put on disk.
 */
if (process.platform === 'win32') {
  const installed = new Set();

  for (const scope of ['@rolldown', '@esbuild', '@rollup', '@swc']) {
    let entries;
    try {
      entries = readdirSync(`node_modules/${scope}`);
    } catch {
      continue; // scope absent, or dependencies not installed yet
    }
    for (const entry of entries) {
      const match = /win32-(x64|arm64|ia32)/.exec(entry);
      if (match) installed.add(match[1]);
    }
  }

  if (installed.size > 0 && !installed.has(process.arch)) {
    const found = [...installed].join(', ');
    console.error(
      [
        '',
        `  Node is ${process.arch}, but the installed native packages target ${found}.`,
        '',
        '  npm picks native binaries for the machine architecture. If Node is running under',
        '  emulation it cannot load them, and the bundler fails with a confusing',
        '  "Cannot find native binding" error that points nowhere near this cause.',
        '',
        `  Fix: use a Node build for ${found}. If one is already installed (commonly at`,
        '  C:\\Program Files\\nodejs), put it ahead of any version-manager shim on PATH.',
        '',
      ].join('\n'),
    );
    process.exit(1);
  }
}
