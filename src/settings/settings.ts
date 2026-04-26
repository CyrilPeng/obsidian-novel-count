import { t } from "../i18n";

// ==================== Enums ====================

export enum MetricCounter {
	novelChars = 0,
	words = 1,
	characters = 2,
	sentences = 3,
	footnotes = 4,
	citations = 5,
	pages = 6,
	files = 7,
}

export enum MetricType {
	file = 0,
	daily = 1,
	total = 2,
	session = 3,
}

export interface Metric {
	type: MetricType;
	counter: MetricCounter;
}

export interface StatusBarItem {
	prefix: string;
	suffix: string;
	metric: Metric;
}

export enum CountType {
	None = "none",
	NovelChar = "novelchar",
	Word = "word",
	Page = "page",
	PageDecimal = "pagedecimal",
	Linebreak = "linebreak",
	ReadTime = "readtime",
	PercentGoal = "percentgoal",
	Note = "note",
	Character = "character",
	Link = "link",
	Embed = "embed",
	Alias = "alias",
	Created = "created",
	Modified = "modified",
	FileSize = "filesize",
	FrontmatterKey = "frontmatterKey",
	TrackSession = "tracksession",
	Sentence = "sentence",
	Footnote = "footnote",
	Citation = "citation",
}

export const COUNT_TYPES: CountType[] = Object.values(CountType);

export type SessionCountType = Extract<
	CountType,
	| CountType.NovelChar
	| CountType.Word
	| CountType.Page
	| CountType.PageDecimal
	| CountType.Linebreak
	| CountType.Note
	| CountType.Character
	| CountType.Sentence
>;

export const SESSION_COUNT_TYPES: SessionCountType[] = [
	CountType.NovelChar,
	CountType.Word,
	CountType.Page,
	CountType.PageDecimal,
	CountType.Linebreak,
	CountType.Note,
	CountType.Character,
	CountType.Sentence,
];

export type CountTypeConfiguration = Partial<{
	customSuffix: string;
	frontmatterKey: string;
	sessionCountType: SessionCountType;
}>;

export function getCountTypeDisplayString(ct: string): string {
	const map: Record<string, string> = {
		[CountType.None]: "countType.none",
		[CountType.NovelChar]: "countType.novelChar",
		[CountType.Word]: "countType.word",
		[CountType.Page]: "countType.page",
		[CountType.PageDecimal]: "countType.pageDecimal",
		[CountType.Linebreak]: "countType.linebreak",
		[CountType.ReadTime]: "countType.readTime",
		[CountType.PercentGoal]: "countType.percentGoal",
		[CountType.Note]: "countType.note",
		[CountType.Character]: "countType.character",
		[CountType.Sentence]: "countType.sentence",
		[CountType.Footnote]: "countType.footnote",
		[CountType.Citation]: "countType.citation",
		[CountType.Link]: "countType.link",
		[CountType.Embed]: "countType.embed",
		[CountType.Alias]: "countType.alias",
		[CountType.Created]: "countType.created",
		[CountType.Modified]: "countType.modified",
		[CountType.FileSize]: "countType.fileSize",
		[CountType.FrontmatterKey]: "countType.frontmatterKey",
		[CountType.TrackSession]: "countType.trackSession",
	};
	return t(map[ct] ?? ct);
}

export function getCountTypeDescription(ct: string): string {
	const map: Record<string, string> = {
		[CountType.None]: "countDesc.none",
		[CountType.NovelChar]: "countDesc.novelChar",
		[CountType.Word]: "countDesc.word",
		[CountType.Page]: "countDesc.page",
		[CountType.PageDecimal]: "countDesc.pageDecimal",
		[CountType.Linebreak]: "countDesc.linebreak",
		[CountType.ReadTime]: "countDesc.readTime",
		[CountType.PercentGoal]: "countDesc.percentGoal",
		[CountType.Note]: "countDesc.note",
		[CountType.Character]: "countDesc.character",
		[CountType.Sentence]: "countDesc.sentence",
		[CountType.Footnote]: "countDesc.footnote",
		[CountType.Citation]: "countDesc.citation",
		[CountType.Link]: "countDesc.link",
		[CountType.Embed]: "countDesc.embed",
		[CountType.Alias]: "countDesc.alias",
		[CountType.Created]: "countDesc.created",
		[CountType.Modified]: "countDesc.modified",
		[CountType.FileSize]: "countDesc.fileSize",
		[CountType.FrontmatterKey]: "countDesc.frontmatterKey",
		[CountType.TrackSession]: "countDesc.trackSession",
	};
	return t(map[ct] ?? ct);
}

export const COUNT_TYPE_DEFAULT_SHORT_SUFFIXES: Record<string, string> = {
	[CountType.NovelChar]: "字",
	[CountType.Word]: "w",
	[CountType.Page]: "p",
	[CountType.PageDecimal]: "p",
	[CountType.Linebreak]: "¶",
	[CountType.PercentGoal]: "%",
	[CountType.Note]: "n",
	[CountType.Character]: "ch",
	[CountType.Sentence]: "s",
	[CountType.Footnote]: "fn",
	[CountType.Citation]: "ct",
	[CountType.Link]: "x",
	[CountType.Embed]: "em",
	[CountType.Created]: "/c",
	[CountType.Modified]: "/u",
	[CountType.FrontmatterKey]: "",
	[CountType.TrackSession]: "/s",
};

export const UNFORMATTABLE_COUNT_TYPES = [
	CountType.None,
	CountType.Alias,
	CountType.FileSize,
	CountType.ReadTime,
];

export enum AlignmentType {
	Inline = "inline",
	Right = "right",
	Below = "below",
}

export const ALIGNMENT_TYPES = [
	AlignmentType.Inline,
	AlignmentType.Right,
	AlignmentType.Below,
];

export enum CharacterCountType {
	StringLength = "AllCharacters",
	ExcludeWhitespace = "ExcludeWhitespace",
}

export enum PageCountType {
	ByWords = "ByWords",
	ByChars = "ByChars",
}

export enum SectionCountMetric {
	NovelChar = "novelChar",
	Word = "word",
	Character = "character",
}

// ==================== Settings Interface ====================

export interface NovelCountSettings {
	// STATUS BAR
	statusBar: StatusBarItem[];
	altBar: StatusBarItem[];

	// FILE EXPLORER - Notes
	countType: CountType;
	countConfig: CountTypeConfiguration;
	countType2: CountType;
	countConfig2: CountTypeConfiguration;
	countType3: CountType;
	countConfig3: CountTypeConfiguration;
	pipeSeparator: string;
	abbreviateDescriptions: boolean;
	alignment: AlignmentType;
	useAdvancedFormatting: boolean;

	// FILE EXPLORER - Folders
	showSameCountsOnFolders: boolean;
	folderCountType: CountType;
	folderCountConfig: CountTypeConfiguration;
	folderCountType2: CountType;
	folderCountConfig2: CountTypeConfiguration;
	folderCountType3: CountType;
	folderCountConfig3: CountTypeConfiguration;
	folderPipeSeparator: string;
	folderAbbreviateDescriptions: boolean;
	folderAlignment: AlignmentType;

	// FILE EXPLORER - Root
	showSameCountsOnRoot: boolean;
	rootCountType: CountType;
	rootCountConfig: CountTypeConfiguration;
	rootCountType2: CountType;
	rootCountConfig2: CountTypeConfiguration;
	rootCountType3: CountType;
	rootCountConfig3: CountTypeConfiguration;
	rootPipeSeparator: string;
	rootAbbreviateDescriptions: boolean;

	// SECTION COUNTS
	displaySectionCounts: boolean;
	sectionCountMetric: SectionCountMetric;

	// COUNTING RULES
	excludeComments: boolean;
	excludeCodeBlocks: boolean;
	excludeNonVisibleLinkPortions: boolean;
	excludeFootnotes: boolean;
	pageCountType: PageCountType;
	wordsPerPage: number;
	charsPerPage: number;
	charsPerPageIncludesWhitespace: boolean;
	characterCountType: CharacterCountType;
	wordsPerMinute: number;
	charsPerMinute: number;

	// STATISTICS
	collectStats: boolean;
	statsPath: string;

	// ADVANCED
	showAdvanced: boolean;
	labelOpacity: number;
	includeDirectories: string;
	momentDateFormat: string;
	debugMode: boolean;
}

// ==================== Defaults ====================

export function createDefaultSettings(): NovelCountSettings {
	const isZh = typeof navigator !== "undefined"
		&& navigator.languages?.some(l => l.startsWith("zh"));
	const charSuffix = isZh ? " 字" : " chars";
	const wordSuffix = isZh ? " 词" : " words";
	const vaultPrefix = isZh ? "全库 " : "Vault ";
	const shortSuffix = isZh ? "字" : "ch";

	return {
		// STATUS BAR
		statusBar: [
			{
				prefix: "",
				suffix: charSuffix,
				metric: { type: MetricType.file, counter: MetricCounter.novelChars },
			},
			{
				prefix: " | ",
				suffix: wordSuffix,
				metric: { type: MetricType.file, counter: MetricCounter.words },
			},
		],
		altBar: [
			{
				prefix: vaultPrefix,
				suffix: charSuffix,
				metric: { type: MetricType.total, counter: MetricCounter.novelChars },
			},
		],

		// FILE EXPLORER - Notes
		countType: CountType.NovelChar,
		countConfig: {
			customSuffix: shortSuffix,
			sessionCountType: CountType.NovelChar,
		},
		countType2: CountType.None,
		countConfig2: { sessionCountType: CountType.NovelChar },
		countType3: CountType.None,
		countConfig3: { sessionCountType: CountType.NovelChar },
		pipeSeparator: "|",
		abbreviateDescriptions: true,
		alignment: AlignmentType.Inline,
		useAdvancedFormatting: false,

		// FILE EXPLORER - Folders
		showSameCountsOnFolders: false,
		folderCountType: CountType.NovelChar,
		folderCountConfig: {
			customSuffix: shortSuffix,
			sessionCountType: CountType.NovelChar,
		},
		folderCountType2: CountType.Note,
		folderCountConfig2: { sessionCountType: CountType.NovelChar },
		folderCountType3: CountType.None,
		folderCountConfig3: { sessionCountType: CountType.NovelChar },
		folderPipeSeparator: "|",
		folderAbbreviateDescriptions: true,
		folderAlignment: AlignmentType.Inline,

		// FILE EXPLORER - Root
		showSameCountsOnRoot: false,
		rootCountType: CountType.NovelChar,
		rootCountConfig: {
			customSuffix: shortSuffix,
			sessionCountType: CountType.NovelChar,
		},
	rootCountType2: CountType.None,
	rootCountConfig2: { sessionCountType: CountType.NovelChar },
	rootCountType3: CountType.None,
	rootCountConfig3: { sessionCountType: CountType.NovelChar },
	rootPipeSeparator: "|",
	rootAbbreviateDescriptions: true,

	// SECTION COUNTS
	displaySectionCounts: false,
	sectionCountMetric: SectionCountMetric.NovelChar,

	// COUNTING RULES
	excludeComments: false,
	excludeCodeBlocks: false,
	excludeNonVisibleLinkPortions: false,
	excludeFootnotes: false,
	pageCountType: PageCountType.ByWords,
	wordsPerPage: 300,
	charsPerPage: 1500,
	charsPerPageIncludesWhitespace: false,
	characterCountType: CharacterCountType.StringLength,
	wordsPerMinute: 265,
	charsPerMinute: 500,

	// STATISTICS
	collectStats: false,
	statsPath: ".obsidian/vault-stats.json",

	// ADVANCED
	showAdvanced: false,
	labelOpacity: 0.75,
	includeDirectories: "",
	momentDateFormat: "",
	debugMode: false,
	};
}
