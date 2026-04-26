import {
	TAbstractFile,
	TFolder,
	WorkspaceLeaf,
	debounce,
} from "obsidian";
import type NovelCountPlugin from "../main";
import { CancellationTokenSource } from "../utils/cancellation";

export class EventHelper {
	private cancellationSources: CancellationTokenSource[] = [];

	constructor(private plugin: NovelCountPlugin) {}

	public handleEvents(): void {
		const debouncedFileModified = debounce(
			async (file: TAbstractFile) => {
				const cts = this.registerNewCountToken();
				await this.plugin.fileCounter.updateFileCounts(
					file,
					this.plugin.cachedCounts,
					cts.token
				);
				this.cancelToken(cts);
				this.plugin.updateDisplayedCounts(file);
				this.plugin.scheduleSave();
			},
			500
		);

		this.plugin.registerEvent(
			this.plugin.app.metadataCache.on("changed", (file) => {
				debouncedFileModified(file);
			})
		);

		this.plugin.app.workspace.onLayoutReady(() => {
			this.plugin.registerEvent(
				this.plugin.app.vault.on("create", async (file) => {
					const cts = this.registerNewCountToken();
					await this.plugin.fileCounter.updateFileCounts(
						file,
						this.plugin.cachedCounts,
						cts.token
					);
					this.cancelToken(cts);
					this.plugin.updateDisplayedCounts(file);
					this.plugin.scheduleSave();
				})
			);

			this.plugin.registerEvent(
				this.plugin.app.vault.on("modify", (file) => {
					debouncedFileModified(file);
				})
			);
		});

		this.plugin.registerEvent(
			this.plugin.app.vault.on("delete", (file) => {
				this.plugin.fileCounter.removeFileCounts(
					file.path,
					this.plugin.cachedCounts
				);
				this.plugin.updateDisplayedCounts(file);
				this.plugin.scheduleSave();
			})
		);

		this.plugin.registerEvent(
			this.plugin.app.vault.on("rename", async (file, oldPath) => {
				if (file instanceof TFolder) return;
				this.plugin.fileCounter.removeFileCounts(
					oldPath,
					this.plugin.cachedCounts
				);
				const cts = this.registerNewCountToken();
				await this.plugin.fileCounter.updateFileCounts(
					file,
					this.plugin.cachedCounts,
					cts.token
				);
				this.cancelToken(cts);
				this.plugin.updateDisplayedCounts(file);
				this.plugin.scheduleSave();
			})
		);

		this.plugin.registerEvent(
			this.plugin.app.workspace.on(
				"layout-change",
				debounce(() => {
					const leaf = this.plugin.getFileExplorerLeaf();
					if (!leaf) return;
					const container = leaf.view.containerEl;
					if (container.className.includes("novel-word-count--")) return;
					this.plugin.updateDisplayedCounts();
				}, 1000)
			)
		);
	}

	public async reinitializeAllCounts(): Promise<void> {
		this.cancelAllCountTokens();
		const cts = this.registerNewCountToken();
		this.plugin.cachedCounts =
			await this.plugin.fileCounter.initializeAllFileCounts(cts.token);
		this.cancelToken(cts);
	}

	private registerNewCountToken(): CancellationTokenSource {
		const cts = new CancellationTokenSource();
		this.cancellationSources.push(cts);
		return cts;
	}

	private cancelToken(source: CancellationTokenSource): void {
		source.cancel();
		const idx = this.cancellationSources.indexOf(source);
		if (idx >= 0) this.cancellationSources.splice(idx, 1);
	}

	private cancelAllCountTokens(): void {
		for (const s of this.cancellationSources) s.cancel();
		this.cancellationSources = [];
	}
}
