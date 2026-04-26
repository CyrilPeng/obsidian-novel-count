import { debounce } from "obsidian";
import { MetricCounter, MetricType, StatusBarItem, PageCountType } from "../settings/settings";
import { countMarkdown, MarkdownParseConfig } from "../counting/parser";
import { getCachedDataForPath } from "../counting/folder-aggregator";
import type NovelCountPlugin from "../main";

export default class StatusBar {
	private statusBarEl: HTMLElement;
	private plugin: NovelCountPlugin;
	public debounceStatusBarUpdate: (text: string) => void;

	constructor(statusBarEl: HTMLElement, plugin: NovelCountPlugin) {
		this.statusBarEl = statusBarEl;
		this.plugin = plugin;
		this.debounceStatusBarUpdate = debounce(
			(text: string) => this.updateStatusBar(text),
			20,
			false
		);
	}

	displayText(text: string) {
		this.statusBarEl.setText(text);
	}

	private getParseConfig(): MarkdownParseConfig {
		return {
			excludeCodeBlocks: this.plugin.settings.excludeCodeBlocks,
			excludeComments: this.plugin.settings.excludeComments,
			excludeNonVisibleLinkPortions: this.plugin.settings.excludeNonVisibleLinkPortions,
			excludeFootnotes: this.plugin.settings.excludeFootnotes,
		};
	}

	private getFileMetricValue(counter: MetricCounter, text: string): number {
		const result = countMarkdown(text, this.getParseConfig());

		switch (counter) {
			case MetricCounter.novelChars:
				return result.novelCharCount;
			case MetricCounter.words:
				return result.cjkWordCount + result.spaceDelimitedWordCount;
			case MetricCounter.characters:
				return result.charCount;
			case MetricCounter.sentences:
				return result.sentenceCount;
			case MetricCounter.footnotes:
				return result.footnoteCount;
			case MetricCounter.citations:
				return result.citationCount;
			case MetricCounter.pages: {
				const words = result.cjkWordCount + result.spaceDelimitedWordCount;
				const s = this.plugin.settings;
				let pages: number;
				if (s.pageCountType === PageCountType.ByWords) {
					pages = words / (s.wordsPerPage || 300);
				} else {
					const cpp = s.charsPerPage || 1500;
					pages = s.charsPerPageIncludesWhitespace
						? result.charCount / cpp
						: result.nonWhitespaceCharCount / cpp;
				}
				return parseFloat(pages.toFixed(1));
			}
			case MetricCounter.files:
				return this.plugin.app.vault.getMarkdownFiles().length;
			default:
				return 0;
		}
	}

	private getDailyMetricValue(counter: MetricCounter): number {
		const sm = this.plugin.statsManager;
		if (!this.plugin.settings.collectStats || !sm) return 0;

		switch (counter) {
			case MetricCounter.novelChars: return sm.getDailyNovelChars();
			case MetricCounter.words: return sm.getDailyWords();
			case MetricCounter.characters: return sm.getDailyCharacters();
			case MetricCounter.sentences: return sm.getDailySentences();
			case MetricCounter.footnotes: return sm.getDailyFootnotes();
			case MetricCounter.citations: return sm.getDailyCitations();
			case MetricCounter.pages: return sm.getDailyPages();
			case MetricCounter.files: return this.plugin.app.vault.getMarkdownFiles().length;
			default: return 0;
		}
	}

	private async getTotalMetricValue(counter: MetricCounter): Promise<number> {
		const sm = this.plugin.statsManager;
		if (!this.plugin.settings.collectStats || !sm) return 0;

		switch (counter) {
			case MetricCounter.novelChars: return await sm.getTotalNovelChars();
			case MetricCounter.words: return await sm.getTotalWords();
			case MetricCounter.characters: return await sm.getTotalCharacters();
			case MetricCounter.sentences: return await sm.getTotalSentences();
			case MetricCounter.footnotes: return await sm.getTotalFootnotes();
			case MetricCounter.citations: return await sm.getTotalCitations();
			case MetricCounter.pages: return await sm.getTotalPages();
			case MetricCounter.files: return this.plugin.app.vault.getMarkdownFiles().length;
			default: return 0;
		}
	}

	private getSessionMetricValue(counter: MetricCounter): number {
		const counts = this.plugin.cachedCounts;
		if (!Object.keys(counts).length) return 0;

		const vault = getCachedDataForPath(counts, "/");
		const ss = vault.sessionStart;

		switch (counter) {
			case MetricCounter.novelChars: return vault.novelCharCount - ss.novelCharCount;
			case MetricCounter.words: return vault.wordCount - ss.wordCount;
			case MetricCounter.characters: return vault.characterCount - ss.characterCount;
			case MetricCounter.sentences: return vault.sentenceCount - ss.sentenceCount;
			case MetricCounter.footnotes: return 0;
			case MetricCounter.citations: return 0;
			case MetricCounter.pages: return parseFloat((vault.pageCount - ss.pageCount).toFixed(1));
			case MetricCounter.files: return this.plugin.app.vault.getMarkdownFiles().length;
			default: return 0;
		}
	}

	private async renderBar(items: StatusBarItem[], text: string | null) {
		let display = "";

		for (const item of items) {
			display += item.prefix;

			const { type, counter } = item.metric;
			let value: number;

			switch (type) {
				case MetricType.file:
					value = text !== null ? this.getFileMetricValue(counter, text) : 0;
					break;
				case MetricType.daily:
					value = this.getDailyMetricValue(counter);
					break;
				case MetricType.total:
					value = await this.getTotalMetricValue(counter);
					break;
				case MetricType.session:
					value = this.getSessionMetricValue(counter);
					break;
				default:
					value = 0;
			}

			display += value;
			display += item.suffix;
		}

		this.displayText(display);
	}

	async updateStatusBar(text: string) {
		await this.renderBar(this.plugin.settings.statusBar, text);
	}

	async updateAltBar() {
		await this.renderBar(this.plugin.settings.altBar, null);
	}
}
