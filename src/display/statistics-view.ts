import { ItemView, WorkspaceLeaf } from "obsidian";
import type NovelCountPlugin from "../main";
import { getCachedDataForPath } from "../counting/folder-aggregator";
import { NumberFormatDefault } from "../utils/locale-format";
import { t } from "../i18n";

export const STATISTICS_VIEW_TYPE = "novel-count-statistics";

export class StatisticsView extends ItemView {
	private plugin: NovelCountPlugin;

	constructor(leaf: WorkspaceLeaf, plugin: NovelCountPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return STATISTICS_VIEW_TYPE;
	}

	getDisplayText(): string {
		return t("stats.writingStatistics");
	}

	getIcon(): string {
		return "bar-chart-2";
	}

	async onOpen(): Promise<void> {
		this.render();
	}

	async onClose(): Promise<void> {
		this.contentEl.empty();
	}

	public render(): void {
		const container = this.contentEl;
		container.empty();
		container.addClass("onc-statistics-view");

		this.renderDailySection(container);
		this.renderSessionSection(container);
		this.renderCurrentDocSection(container);
		this.renderProjectOverview(container);
		this.renderDailyChart(container);
	}

	private renderDailySection(container: HTMLElement): void {
		const section = container.createDiv({ cls: "onc-stat-section" });
		section.createEl("h4", { text: t("stats.today") });

		const sm = this.plugin.statsManager;
		if (!sm || !this.plugin.settings.collectStats) {
			section.createEl("p", { text: t("stats.enableHint"), cls: "onc-stat-label" });
			return;
		}

		this.addStatRow(section, t("stats.novelCharsWritten"), NumberFormatDefault.format(sm.getDailyNovelChars()));
		this.addStatRow(section, t("stats.wordsWritten"), NumberFormatDefault.format(sm.getDailyWords()));
		this.addStatRow(section, t("stats.charsWritten"), NumberFormatDefault.format(sm.getDailyCharacters()));
	}

	private renderSessionSection(container: HTMLElement): void {
		const section = container.createDiv({ cls: "onc-stat-section" });
		section.createEl("h4", { text: t("stats.thisSession") });

		const vaultData = getCachedDataForPath(this.plugin.cachedCounts, "/");
		const ss = vaultData.sessionStart;
		const deltaNovelChars = vaultData.novelCharCount - ss.novelCharCount;
		const deltaWords = vaultData.wordCount - ss.wordCount;

		this.addStatRow(section, t("stats.novelChars"), NumberFormatDefault.format(deltaNovelChars));
		this.addStatRow(section, t("stats.words"), NumberFormatDefault.format(deltaWords));
	}

	private renderCurrentDocSection(container: HTMLElement): void {
		const section = container.createDiv({ cls: "onc-stat-section" });
		section.createEl("h4", { text: t("stats.currentDocument") });

		const activeFile = this.app.workspace.getActiveFile();
		if (!activeFile) {
			section.createEl("p", { text: t("stats.noFile"), cls: "onc-stat-label" });
			return;
		}

		const data = this.plugin.cachedCounts[activeFile.path];
		if (!data) {
			section.createEl("p", { text: t("stats.noData"), cls: "onc-stat-label" });
			return;
		}

		this.addStatRow(section, t("stats.novelChars"), NumberFormatDefault.format(data.novelCharCount));
		this.addStatRow(section, t("stats.words"), NumberFormatDefault.format(data.wordCount));
		this.addStatRow(section, t("stats.characters"), NumberFormatDefault.format(data.characterCount));
		this.addStatRow(section, t("stats.sentences"), NumberFormatDefault.format(data.sentenceCount));
		this.addStatRow(section, t("stats.pages"), NumberFormatDefault.format(Math.ceil(data.pageCount)));

		const minutes = data.readingTimeInMinutes;
		const readTime = minutes < 1
			? `${Math.round(minutes * 60)}${t("readTime.s")}`
			: minutes < 60
				? `${Math.round(minutes)}${t("readTime.m")}`
				: `${Math.floor(minutes / 60)}${t("readTime.h")}${Math.floor(minutes) % 60}${t("readTime.m")}`;
		this.addStatRow(section, t("stats.readingTime"), readTime);
	}

	private renderProjectOverview(container: HTMLElement): void {
		const section = container.createDiv({ cls: "onc-stat-section" });
		section.createEl("h4", { text: t("stats.projects") });

		const folders = new Set<string>();
		for (const path in this.plugin.cachedCounts) {
			const parts = path.split("/");
			if (parts.length > 1) {
				folders.add(parts[0]);
			}
		}

		if (folders.size === 0) {
			section.createEl("p", { text: t("stats.noFolders"), cls: "onc-stat-label" });
			return;
		}

		const sortedFolders = Array.from(folders).sort();
		for (const folder of sortedFolders) {
			const data = getCachedDataForPath(this.plugin.cachedCounts, folder);
			this.addStatRow(
				section,
				folder,
				`${NumberFormatDefault.format(data.novelCharCount)} ${t("stats.charUnit")} | ${NumberFormatDefault.format(data.noteCount)} ${t("stats.noteUnit")}`
			);
		}
	}

	private renderDailyChart(container: HTMLElement): void {
		const sm = this.plugin.statsManager;
		if (!sm || !this.plugin.settings.collectStats) return;

		const section = container.createDiv({ cls: "onc-stat-section" });
		section.createEl("h4", { text: t("stats.dailyTrend") });

		const history = sm.getHistory();
		const dates = Object.keys(history).sort().slice(-30);

		if (dates.length === 0) {
			section.createEl("p", { text: t("stats.noHistory"), cls: "onc-stat-label" });
			return;
		}

		const values = dates.map((d) => history[d]?.novelChars ?? 0);
		const maxVal = Math.max(...values, 1);

		const canvas = section.createEl("canvas");
		const dpr = window.devicePixelRatio || 1;
		canvas.width = 400 * dpr;
		canvas.height = 150 * dpr;
		canvas.style.width = "100%";
		canvas.style.height = "150px";

		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		ctx.scale(dpr, dpr);

		const w = 400;
		const h = 150;
		const barWidth = Math.max(2, (w - 20) / dates.length - 2);
		const padding = 10;

		ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--interactive-accent") || "#7c3aed";

		for (let i = 0; i < values.length; i++) {
			const barHeight = (values[i] / maxVal) * (h - padding * 2);
			const x = padding + i * ((w - padding * 2) / values.length);
			const y = h - padding - barHeight;
			ctx.fillRect(x, y, barWidth, barHeight);
		}
	}

	private addStatRow(container: HTMLElement, label: string, value: string): void {
		const row = container.createDiv({ cls: "onc-stat-row" });
		row.createSpan({ cls: "onc-stat-label", text: label });
		row.createSpan({ cls: "onc-stat-value", text: value });
	}
}
