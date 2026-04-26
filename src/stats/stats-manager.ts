import { Vault, debounce } from "obsidian";
import { NovelCountSettings } from "../settings/settings";
import {
	countMarkdown,
} from "../counting/parser";

interface CountDiff {
	initial: number;
	current: number;
}

interface FileStat {
	novelChars: CountDiff;
	words: CountDiff;
	characters: CountDiff;
	sentences: CountDiff;
	footnotes: CountDiff;
	citations: CountDiff;
	pages: CountDiff;
}

interface Day {
	novelChars: number;
	words: number;
	characters: number;
	sentences: number;
	footnotes: number;
	citations: number;
	pages: number;
	totalNovelChars: number;
	totalWords: number;
	totalCharacters: number;
	totalSentences: number;
	totalFootnotes: number;
	totalCitations: number;
	totalPages: number;
	files: number;
}

interface VaultStatistics {
	history: Record<string, Day>;
	modifiedFiles: Record<string, FileStat>;
}

function todayStr(): string {
	const d = new Date();
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, "0");
	const day = String(d.getDate()).padStart(2, "0");
	return `${y}-${m}-${day}`;
}

function emptyDay(): Day {
	return {
		novelChars: 0, words: 0, characters: 0, sentences: 0,
		footnotes: 0, citations: 0, pages: 0,
		totalNovelChars: 0, totalWords: 0, totalCharacters: 0,
		totalSentences: 0, totalFootnotes: 0, totalCitations: 0,
		totalPages: 0, files: 0,
	};
}

export default class StatsManager {
	private vault: Vault;
	private getSettings: () => NovelCountSettings;
	private vaultStats: VaultStatistics | null = null;
	private today: string;

	public debounceChange: (filePath: string, text: string) => void;

	constructor(vault: Vault, getSettings: () => NovelCountSettings) {
		this.vault = vault;
		this.getSettings = getSettings;
		this.today = todayStr();
		this.debounceChange = debounce(
			(filePath: string, text: string) => this.change(filePath, text),
			50,
			false
		);
	}

	async init() {
		const settings = this.getSettings();
		try {
			const existing = await this.vault.adapter.read(settings.statsPath);
			this.vaultStats = JSON.parse(existing);
		} catch {
			this.vaultStats = { history: {}, modifiedFiles: {} };
		}
		await this.updateToday();
	}

	private async updateToday() {
		if (!this.vaultStats) return;
		this.today = todayStr();

		if (this.vaultStats.history[this.today]) return;

		const totalNovelChars = await this.calcTotalNovelChars();
		const totalWords = await this.calcTotalWords();
		const totalCharacters = await this.calcTotalCharacters();
		const totalSentences = await this.calcTotalSentences();
		const files = this.vault.getMarkdownFiles().length;

		const day = emptyDay();
		day.totalNovelChars = totalNovelChars;
		day.totalWords = totalWords;
		day.totalCharacters = totalCharacters;
		day.totalSentences = totalSentences;
		day.files = files;

		this.vaultStats.history[this.today] = day;
		this.vaultStats.modifiedFiles = {};
		await this.persist();
	}

	private async change(filePath: string, text: string) {
		if (!this.vaultStats) return;
		if (!filePath) return;

		const currentDay = todayStr();
		if (currentDay !== this.today) {
			await this.updateToday();
		}

		const settings = this.getSettings();
		const config = {
			excludeCodeBlocks: settings.excludeCodeBlocks,
			excludeComments: settings.excludeComments,
			excludeNonVisibleLinkPortions: settings.excludeNonVisibleLinkPortions,
			excludeFootnotes: settings.excludeFootnotes,
		};

		const result = countMarkdown(text, config);
		const currentNovelChars = result.novelCharCount;
		const currentWords = result.cjkWordCount + result.spaceDelimitedWordCount;
		const currentCharacters = result.charCount;
		const currentSentences = result.sentenceCount;
		const currentFootnotes = result.footnoteCount;
		const currentCitations = result.citationCount;
		const wordsPerPage = settings.wordsPerPage || 300;
		const currentPages = parseFloat((currentWords / wordsPerPage).toFixed(1));

		const modFiles = this.vaultStats.modifiedFiles;
		const history = this.vaultStats.history[this.today];

		if (!history) return;

		if (modFiles[filePath]) {
			const f = modFiles[filePath];
			history.totalNovelChars += currentNovelChars - f.novelChars.current;
			history.totalWords += currentWords - f.words.current;
			history.totalCharacters += currentCharacters - f.characters.current;
			history.totalSentences += currentSentences - f.sentences.current;
			history.totalFootnotes += currentFootnotes - f.footnotes.current;
			history.totalCitations += currentCitations - f.citations.current;
			history.totalPages += currentPages - f.pages.current;

			f.novelChars.current = currentNovelChars;
			f.words.current = currentWords;
			f.characters.current = currentCharacters;
			f.sentences.current = currentSentences;
			f.footnotes.current = currentFootnotes;
			f.citations.current = currentCitations;
			f.pages.current = currentPages;
		} else {
			modFiles[filePath] = {
				novelChars: { initial: currentNovelChars, current: currentNovelChars },
				words: { initial: currentWords, current: currentWords },
				characters: { initial: currentCharacters, current: currentCharacters },
				sentences: { initial: currentSentences, current: currentSentences },
				footnotes: { initial: currentFootnotes, current: currentFootnotes },
				citations: { initial: currentCitations, current: currentCitations },
				pages: { initial: currentPages, current: currentPages },
			};
		}

		// Recompute daily totals
		let dailyNovelChars = 0, dailyWords = 0, dailyChars = 0, dailySentences = 0;
		let dailyFootnotes = 0, dailyCitations = 0, dailyPages = 0;
		for (const key in modFiles) {
			const f = modFiles[key];
			dailyNovelChars += Math.max(0, f.novelChars.current - f.novelChars.initial);
			dailyWords += Math.max(0, f.words.current - f.words.initial);
			dailyChars += Math.max(0, f.characters.current - f.characters.initial);
			dailySentences += Math.max(0, f.sentences.current - f.sentences.initial);
			dailyFootnotes += Math.max(0, f.footnotes.current - f.footnotes.initial);
			dailyCitations += Math.max(0, f.citations.current - f.citations.initial);
			dailyPages += Math.max(0, f.pages.current - f.pages.initial);
		}

		history.novelChars = dailyNovelChars;
		history.words = dailyWords;
		history.characters = dailyChars;
		history.sentences = dailySentences;
		history.footnotes = dailyFootnotes;
		history.citations = dailyCitations;
		history.pages = dailyPages;

		await this.persist();
	}

	private async persist() {
		if (!this.vaultStats) return;
		const settings = this.getSettings();
		await this.vault.adapter.write(
			settings.statsPath,
			JSON.stringify(this.vaultStats, null, 2)
		);
	}

	// Getters for daily
	getDailyNovelChars(): number {
		return this.vaultStats?.history[this.today]?.novelChars ?? 0;
	}
	getDailyWords(): number {
		return this.vaultStats?.history[this.today]?.words ?? 0;
	}
	getDailyCharacters(): number {
		return this.vaultStats?.history[this.today]?.characters ?? 0;
	}
	getDailySentences(): number {
		return this.vaultStats?.history[this.today]?.sentences ?? 0;
	}
	getDailyFootnotes(): number {
		return this.vaultStats?.history[this.today]?.footnotes ?? 0;
	}
	getDailyCitations(): number {
		return this.vaultStats?.history[this.today]?.citations ?? 0;
	}
	getDailyPages(): number {
		return this.vaultStats?.history[this.today]?.pages ?? 0;
	}

	// Getters for total
	async getTotalNovelChars(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalNovelChars ?? await this.calcTotalNovelChars();
	}
	async getTotalWords(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalWords ?? await this.calcTotalWords();
	}
	async getTotalCharacters(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalCharacters ?? await this.calcTotalCharacters();
	}
	async getTotalSentences(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalSentences ?? await this.calcTotalSentences();
	}
	async getTotalFootnotes(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalFootnotes ?? 0;
	}
	async getTotalCitations(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalCitations ?? 0;
	}
	async getTotalPages(): Promise<number> {
		return this.vaultStats?.history[this.today]?.totalPages ?? 0;
	}
	getTotalFiles(): number {
		return this.vault.getMarkdownFiles().length;
	}

	// Calc helpers
	private async calcTotalNovelChars(): Promise<number> {
		let total = 0;
		const config = this.getParseConfig();
		for (const file of this.vault.getMarkdownFiles()) {
			const content = await this.vault.cachedRead(file);
			const result = countMarkdown(content, config);
			total += result.novelCharCount;
		}
		return total;
	}

	private async calcTotalWords(): Promise<number> {
		let total = 0;
		const config = this.getParseConfig();
		for (const file of this.vault.getMarkdownFiles()) {
			const content = await this.vault.cachedRead(file);
			const result = countMarkdown(content, config);
			total += result.cjkWordCount + result.spaceDelimitedWordCount;
		}
		return total;
	}

	private async calcTotalCharacters(): Promise<number> {
		let total = 0;
		const config = this.getParseConfig();
		for (const file of this.vault.getMarkdownFiles()) {
			const content = await this.vault.cachedRead(file);
			const result = countMarkdown(content, config);
			total += result.charCount;
		}
		return total;
	}

	private async calcTotalSentences(): Promise<number> {
		let total = 0;
		const config = this.getParseConfig();
		for (const file of this.vault.getMarkdownFiles()) {
			const content = await this.vault.cachedRead(file);
			const result = countMarkdown(content, config);
			total += result.sentenceCount;
		}
		return total;
	}

	private getParseConfig() {
		const s = this.getSettings();
		return {
			excludeCodeBlocks: s.excludeCodeBlocks,
			excludeComments: s.excludeComments,
			excludeNonVisibleLinkPortions: s.excludeNonVisibleLinkPortions,
			excludeFootnotes: s.excludeFootnotes,
		};
	}

	getHistory(): Record<string, Day> {
		return this.vaultStats?.history ?? {};
	}
}
