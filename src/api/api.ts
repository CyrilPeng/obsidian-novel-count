import { TFile } from "obsidian";
import {
	countMarkdown,
	removeNonCountedContent,
	getNovelCharCount,
	MarkdownParseConfig,
} from "../counting/parser";
import type NovelCountPlugin from "../main";

export class NovelCountApi {
	constructor(private plugin: NovelCountPlugin) {}

	private getConfig(): MarkdownParseConfig {
		return {
			excludeCodeBlocks: this.plugin.settings.excludeCodeBlocks,
			excludeComments: this.plugin.settings.excludeComments,
			excludeNonVisibleLinkPortions: this.plugin.settings.excludeNonVisibleLinkPortions,
			excludeFootnotes: this.plugin.settings.excludeFootnotes,
		};
	}

	getNovelCharCount(text: string): number {
		const cleaned = removeNonCountedContent(text, this.getConfig());
		return getNovelCharCount(cleaned);
	}

	getWordCount(text: string): number {
		const result = countMarkdown(text, this.getConfig());
		return result.cjkWordCount + result.spaceDelimitedWordCount;
	}

	getCharacterCount(text: string): number {
		const result = countMarkdown(text, this.getConfig());
		return result.charCount;
	}

	getSentenceCount(text: string): number {
		const result = countMarkdown(text, this.getConfig());
		return result.sentenceCount;
	}

	getFootnoteCount(text: string): number {
		const result = countMarkdown(text, this.getConfig());
		return result.footnoteCount;
	}

	getCitationCount(text: string): number {
		const result = countMarkdown(text, this.getConfig());
		return result.citationCount;
	}

	async getNovelCharCountForPath(path: string): Promise<number | null> {
		const file = this.plugin.app.vault.getAbstractFileByPath(path);
		if (!(file instanceof TFile)) return null;
		const content = await this.plugin.app.vault.cachedRead(file);
		return this.getNovelCharCount(content);
	}

	async getWordCountForPath(path: string): Promise<number | null> {
		const file = this.plugin.app.vault.getAbstractFileByPath(path);
		if (!(file instanceof TFile)) return null;
		const content = await this.plugin.app.vault.cachedRead(file);
		return this.getWordCount(content);
	}

	getDailyNovelChars(): number | null {
		return this.plugin.statsManager?.getDailyNovelChars() ?? null;
	}

	getDailyWords(): number | null {
		return this.plugin.statsManager?.getDailyWords() ?? null;
	}

	async getTotalNovelChars(): Promise<number | null> {
		return (await this.plugin.statsManager?.getTotalNovelChars()) ?? null;
	}

	async getTotalWords(): Promise<number | null> {
		return (await this.plugin.statsManager?.getTotalWords()) ?? null;
	}
}
