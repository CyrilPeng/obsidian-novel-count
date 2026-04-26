# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development

```bash
npm install --legacy-peer-deps    # Install dependencies (--legacy-peer-deps required)
npm run build                      # Type-check (tsc) + production bundle (esbuild)
npm run dev                        # Watch mode with sourcemaps
```

Build output: `main.js` (single CJS bundle). Deploy with `manifest.json` + `styles.css` to `.obsidian/plugins/obsidian-novel-count/`.

No test suite. Verify changes by installing in a real Obsidian vault.

## Architecture

This is an Obsidian plugin (extends `Plugin`) that counts words in four display locations, each driven by a different update mechanism.

### Two Update Paths

**CM6 path** (20ms debounce): `editor-plugin.ts` → `StatusBarEditorPlugin` listens to CodeMirror 6 transactions → feeds document/selection text to `status-bar.ts` and `stats-manager.ts`. This is real-time, keystroke-level.

**Vault event path** (500ms debounce): `event-helper.ts` listens to vault create/modify/delete/rename → `file-counter.ts` reads and parses the file → updates `cachedCounts` (in-memory `CountsByFile` map) → `main.ts:updateDisplayedCounts()` writes `data-novel-word-count-plugin` attributes on File Explorer DOM elements. CSS `::after` pseudo-elements render these attributes.

### Data Flow

```
File on disk
  → file-counter.ts (reads file, strips frontmatter, calls parser)
  → parser.ts:countMarkdown() (content exclusion pipeline + counting)
  → CountData (stored in cachedCounts[path])
  → folder-aggregator.ts:getCachedDataForPath() (sums children by path prefix)
  → node-label.ts (formats CountData into display string)
  → DOM attribute / status bar text
```

### Persistence

`data.json` stores `{ settings: NovelCountSettings, cachedCounts: CountsByFile }`. On startup, cached counts display immediately while a background full-vault recount runs. Frontmatter is stripped before persisting to avoid bloat. Save is debounced at 5 minutes; also fires on unload.

Daily stats live separately in `.obsidian/vault-stats.json` (managed by `stats-manager.ts`).

### Key Design Decisions

**Novel char count** (`novelCharCount`): Token-based single-pass state machine in `parser.ts:countNovelTokens()`. Each CJK character = 1, each English word = 1, each number string = 1, each punctuation = 1. Spaces and newlines = 0. This matches Chinese web novel platform counting.

**File Explorer labels**: Uses undocumented Obsidian internals (`fileExplorerView.fileItems`, `drawer.fileCountEl`). These are accessed via `as any` casts and may break on Obsidian updates.

**Three-tier explorer config**: Notes, folders, and vault root each have independent display settings (up to 3 count type slots). The `CountType` enum has ~20 values. `node-label.ts` resolves which config to use based on `CountData.targetNodeType`.

**Section counts** (`section-counts.ts`): CM6 `ViewPlugin` with incremental line-count updates via `iterChanges`. Heading hierarchy built with a stack algorithm. Metric is configurable (novel chars / words / characters).

### i18n

`src/i18n/index.ts` exports `t(key)`. Language detected from `moment.locale()` at init. Default: zh-CN. All user-facing strings use `t()` keys. Translation maps are flat `Record<string, string>` in `zh-cn.ts` / `en.ts`.

`settings.ts` has `getCountTypeDisplayString(ct)` and `getCountTypeDescription(ct)` functions (not static maps) because they call `t()` at runtime.

### Content Exclusion Pipeline

`parser.ts:removeNonCountedContent()` strips in order: code blocks → comments → non-visible link portions → footnotes. Order matters: code blocks first so embedded comment/link syntax inside code isn't double-processed.

## Conventions

- Zero runtime dependencies. UI built with Obsidian's `Setting` API and plain DOM.
- Settings tab in `settings-tab.ts` uses `t()` for all labels. When adding settings, always use i18n keys.
- `CountData` is the universal data shape. Any new metric must be added to: `CountData` interface, `createEmptyCountData()`, `SessionCountData` (if session-trackable), `folder-aggregator.ts` reduce, `parser.ts` result, `file-counter.ts` field assignment.
- `StatsManager` is lazy-loaded (`import()`) only when `collectStats` is enabled.
