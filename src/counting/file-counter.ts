import {
	App,
	CachedMetadata,
	TAbstractFile,
	TFile,
	TFolder,
	Vault,
	getAllTags,
	parseFrontMatterAliases,
} from "obsidian";
import { DebugHelper } from "../utils/debug";
import { CanvasHelper } from "../utils/canvas";
import { CancellationToken } from "../utils/cancellation";
import { countMarkdown, MarkdownParseConfig } from "./parser";
import {
	CountData,
	CountsByFile,
	TargetNode,
	createEmptyCountData,
	createEmptySessionData,
} from "./count-data";
import { NovelCountSettings, PageCountType } from "../settings/settings";

export class FileCounter {
	private debugHelper: DebugHelper;
	private canvasHelper: CanvasHelper;
	private pathIncludeMatchers: string[] = [];
	private pathExcludeMatchers: string[] = [];

	constructor(
		private app: App,
		private getSettings: () => NovelCountSettings,
		debugHelper: DebugHelper
	) {
		this.debugHelper = debugHelper;
		this.canvasHelper = new CanvasHelper(debugHelper);
	}

	private get settings(): NovelCountSettings {
		return this.getSettings();
	}

	private get vault(): Vault {
		return this.app.vault;
	}

	public getParseConfig(): MarkdownParseConfig {
		return {
			excludeCodeBlocks: this.settings.excludeCodeBlocks,
			excludeComments: this.settings.excludeComments,
			excludeNonVisibleLinkPortions: this.settings.excludeNonVisibleLinkPortions,
			excludeFootnotes: this.settings.excludeFootnotes,
		};
	}

	public async initializeAllFileCounts(
		cancellationToken: CancellationToken
	): Promise<CountsByFile> {
		const debugEnd = this.debugHelper.debugStart("getAllFileCounts");

		const files: TFile[] = this.vault.getFiles();
		this.initPathMatchers();

		const counts: CountsByFile = {};

		for (const file of files) {
			if (cancellationToken.isCancelled) {
				break;
			}
			await this.setCounts(counts, file, true);
		}

		debugEnd();
		return counts;
	}

	public async updateFileCounts(
		abstractFile: TAbstractFile,
		counts: CountsByFile,
		cancellationToken: CancellationToken
	): Promise<void> {
		if (abstractFile instanceof TFolder) {
			for (const child of abstractFile.children) {
				if (cancellationToken.isCancelled) break;
				await this.updateFileCounts(child, counts, cancellationToken);
			}
			return;
		}

		if (abstractFile instanceof TFile) {
			await this.setCounts(counts, abstractFile, false);
		}
	}

	public removeFileCounts(path: string, counts: CountsByFile): void {
		delete counts[path];
		for (const key of Object.keys(counts)) {
			if (key.startsWith(path + "/")) {
				delete counts[key];
			}
		}
	}

	private initPathMatchers(): void {
		const dirs = this.settings.includeDirectories;
		if (
			typeof dirs !== "string" ||
			dirs.trim() === "*" ||
			dirs.trim() === ""
		) {
			this.pathIncludeMatchers = [];
			this.pathExcludeMatchers = [];
			return;
		}

		const allMatchers = dirs
			.trim()
			.split(",")
			.map((m) => m.trim());
		this.pathIncludeMatchers = allMatchers.filter((m) => !m.startsWith("!"));
		this.pathExcludeMatchers = allMatchers
			.filter((m) => m.startsWith("!"))
			.map((m) => m.slice(1));
	}

	private async setCounts(
		counts: CountsByFile,
		file: TFile,
		startNewSession: boolean
	): Promise<void> {
		const metadata = this.app.metadataCache.getFileCache(file) as CachedMetadata | null;
		const shouldCount = this.shouldCountFile(file, metadata);

		const existingSession = counts[file.path]?.sessionStart;
		counts[file.path] = createEmptyCountData(TargetNode.File);
		counts[file.path].isCountable = shouldCount;
		counts[file.path].createdDate = file.stat.ctime;
		counts[file.path].modifiedDate = file.stat.mtime;
		counts[file.path].sizeInBytes = file.stat.size;
		counts[file.path].sessionStart =
			startNewSession || !existingSession
				? createEmptySessionData()
				: existingSession;

		if (!shouldCount) {
			return;
		}

		let content = await this.vault.cachedRead(file);

		if (file.extension.toLowerCase() === "canvas") {
			content = this.canvasHelper.getCanvasText(file, content);
		} else {
			content = this.trimFrontmatter(content, metadata);
		}

		const result = countMarkdown(content, this.getParseConfig());

		const combinedWordCount = result.cjkWordCount + result.spaceDelimitedWordCount;
		const wordGoal = this.getWordGoal(metadata);

		const cjkReadingTime = result.cjkWordCount / (this.settings.charsPerMinute || 500);
		const spaceDelimitedReadingTime = result.spaceDelimitedWordCount / (this.settings.wordsPerMinute || 265);
		const readingTimeInMinutes = cjkReadingTime + spaceDelimitedReadingTime;

		let pageCount = 0;
		if (this.settings.pageCountType === PageCountType.ByWords) {
			const wpp = Number(this.settings.wordsPerPage);
			pageCount = combinedWordCount / ((!isNaN(wpp) && wpp > 0) ? wpp : 300);
		} else {
			const cpp = Number(this.settings.charsPerPage);
			const validCpp = (!isNaN(cpp) && cpp > 0) ? cpp : 1500;
			pageCount = this.settings.charsPerPageIncludesWhitespace
				? result.charCount / validCpp
				: result.nonWhitespaceCharCount / validCpp;
		}

		const data = counts[file.path];
		data.noteCount = 1;
		data.novelCharCount = result.novelCharCount;
		data.wordCount = combinedWordCount;
		data.cjkWordCount = result.cjkWordCount;
		data.spaceDelimitedWordCount = result.spaceDelimitedWordCount;
		data.characterCount = result.charCount;
		data.nonWhitespaceCharCount = result.nonWhitespaceCharCount;
		data.sentenceCount = result.sentenceCount;
		data.footnoteCount = result.footnoteCount;
		data.citationCount = result.citationCount;
		data.pageCount = pageCount;
		data.newlineCount = result.newlineCount;
		data.readingTimeInMinutes = readingTimeInMinutes;
		data.wordGoal = wordGoal;
		data.wordCountTowardGoal = wordGoal !== null ? combinedWordCount : 0;
		data.linkCount = metadata?.links?.length ?? 0;
		data.embedCount = metadata?.embeds?.length ?? 0;
		data.aliases = parseFrontMatterAliases(metadata?.frontmatter) ?? null;
		data.frontmatter = metadata?.frontmatter;

		if (startNewSession) {
			data.sessionStart = {
				novelCharCount: result.novelCharCount,
				wordCount: combinedWordCount,
				characterCount: result.charCount,
				nonWhitespaceCharCount: result.nonWhitespaceCharCount,
				sentenceCount: result.sentenceCount,
				pageCount,
				newlineCount: result.newlineCount,
				noteCount: 1,
			};
		}
	}

	private getWordGoal(metadata?: CachedMetadata | null): number | null {
		const goal = metadata?.frontmatter?.["word-goal"];
		if (!goal || isNaN(Number(goal))) {
			return null;
		}
		return Number(goal);
	}

	private trimFrontmatter(content: string, metadata?: CachedMetadata | null): string {
		if (!metadata?.frontmatter) {
			return content;
		}

		const pos = (metadata as any).frontmatterPosition || metadata.frontmatter.position;
		if (pos?.start && pos?.end) {
			return content.slice(0, pos.start.offset) + content.slice(pos.end.offset);
		}
		return content;
	}

	private readonly FILE_TYPE_ALLOWLIST = new Set([
		"",
		"markdown", "md", "mdml", "mdown", "mdtext", "mdtxt", "mdwn", "mkd", "mkdn",
		"canvas",
		"txt", "text", "rtf",
		"qmd", "rmd",
		"fountain",
		"tex",
	]);

	private shouldCountFile(file: TFile, metadata?: CachedMetadata | null): boolean {
		if (
			this.pathIncludeMatchers.length > 0 &&
			!this.pathIncludeMatchers.some((m) => file.path.includes(m))
		) {
			return false;
		}

		if (
			this.pathExcludeMatchers.length > 0 &&
			this.pathExcludeMatchers.some((m) => file.path.includes(m))
		) {
			return false;
		}

		if (!this.FILE_TYPE_ALLOWLIST.has(file.extension.toLowerCase())) {
			return false;
		}

		if (!metadata) {
			return true;
		}

		if (
			metadata.frontmatter &&
			metadata.frontmatter.hasOwnProperty("wordcount") &&
			(metadata.frontmatter.wordcount === null ||
				metadata.frontmatter.wordcount === false ||
				metadata.frontmatter.wordcount === "false")
		) {
			return false;
		}

		const tags = (getAllTags(metadata) ?? []).map((tag) => tag.toLowerCase());
		if (
			tags.length &&
			(tags.includes("#excalidraw") ||
				tags
					.filter((tag) => tag.startsWith("#exclude"))
					.map((tag) => tag.replace(/[-_]/g, ""))
					.includes("#excludefromwordcount"))
		) {
			return false;
		}

		return true;
	}
}
