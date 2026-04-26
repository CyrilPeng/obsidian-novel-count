import {
	CountData,
	TargetNode,
} from "../counting/count-data";
import {
	CountType,
	CountTypeConfiguration,
	CharacterCountType,
	SessionCountType,
	NovelCountSettings,
	COUNT_TYPE_DEFAULT_SHORT_SUFFIXES,
} from "../settings/settings";
import { t } from "../i18n";
import { FileSizeHelper } from "../utils/filesize";
import { ReadTimeHelper } from "../utils/readtime";
import { NumberFormatDecimal, NumberFormatDefault } from "../utils/locale-format";
import { moment } from "obsidian";

interface CountTypeWithOverrides extends CountTypeConfiguration {
	countType: CountType;
}

export class NodeLabelHelper {
	private fileSizeHelper = new FileSizeHelper();
	private readTimeHelper = new ReadTimeHelper();

	constructor(private getSettings: () => NovelCountSettings) {}

	private get settings(): NovelCountSettings {
		return this.getSettings();
	}

	getNodeLabel(counts: CountData): string {
		let countTypes: CountTypeWithOverrides[];
		let abbreviateDescriptions: boolean;
		let separator: string;

		const noteCountTypes = [
			this.buildConfig(this.settings.countType, this.settings.countConfig),
			this.buildConfig(this.settings.countType2, this.settings.countConfig2),
			this.buildConfig(this.settings.countType3, this.settings.countConfig3),
		];
		const noteAbbreviate = this.settings.abbreviateDescriptions;
		const noteSeparator = this.settings.useAdvancedFormatting
			? this.settings.pipeSeparator
			: "|";

		switch (counts.targetNodeType) {
			case TargetNode.Root:
				if (this.settings.showSameCountsOnRoot) {
					countTypes = noteCountTypes;
					abbreviateDescriptions = noteAbbreviate;
					separator = noteSeparator;
					break;
				}
				countTypes = [
					this.buildConfig(this.settings.rootCountType, this.settings.rootCountConfig),
					this.buildConfig(this.settings.rootCountType2, this.settings.rootCountConfig2),
					this.buildConfig(this.settings.rootCountType3, this.settings.rootCountConfig3),
				];
				abbreviateDescriptions = this.settings.rootAbbreviateDescriptions;
				separator = this.settings.useAdvancedFormatting
					? this.settings.rootPipeSeparator
					: noteSeparator;
				break;

			case TargetNode.Directory:
				if (this.settings.showSameCountsOnFolders) {
					countTypes = noteCountTypes;
					abbreviateDescriptions = noteAbbreviate;
					separator = noteSeparator;
					break;
				}
				countTypes = [
					this.buildConfig(this.settings.folderCountType, this.settings.folderCountConfig),
					this.buildConfig(this.settings.folderCountType2, this.settings.folderCountConfig2),
					this.buildConfig(this.settings.folderCountType3, this.settings.folderCountConfig3),
				];
				abbreviateDescriptions = this.settings.folderAbbreviateDescriptions;
				separator = this.settings.useAdvancedFormatting
					? this.settings.folderPipeSeparator
					: noteSeparator;
				break;

			default:
				countTypes = noteCountTypes;
				abbreviateDescriptions = noteAbbreviate;
				separator = noteSeparator;
				break;
		}

		return countTypes
			.filter((ct) => ct.countType !== CountType.None)
			.map((ct) => this.getDataTypeLabel(counts, ct, abbreviateDescriptions))
			.filter((display): display is string => display !== null)
			.join(` ${separator} `);
	}

	private buildConfig(
		countType: CountType,
		config: CountTypeConfiguration
	): CountTypeWithOverrides {
		return {
			countType,
			customSuffix: this.settings.useAdvancedFormatting ? config.customSuffix : undefined,
			frontmatterKey: config.frontmatterKey,
			sessionCountType: config.sessionCountType,
		};
	}

	private getBasicCountString(opts: {
		count: string;
		labelKey: string;
		abbreviatedNoun: string;
		abbreviate: boolean;
		customSuffix?: string;
	}): string {
		if (opts.customSuffix != null) {
			return `${opts.count}${opts.customSuffix}`;
		}
		if (opts.abbreviate) {
			return `${opts.count}${opts.abbreviatedNoun}`;
		}
		return `${opts.count}${t(opts.labelKey)}`;
	}

	private readonly unconditionalCountTypes: CountType[] = [
		CountType.Created,
		CountType.FileSize,
		CountType.Modified,
	];

	private getDataTypeLabel(
		counts: CountData,
		config: CountTypeWithOverrides,
		abbreviate: boolean
	): string | null {
		if (!counts || typeof counts.wordCount !== "number") return null;

		if (
			!counts.isCountable &&
			!this.unconditionalCountTypes.includes(config.countType)
		) {
			return null;
		}

		switch (config.countType) {
			case CountType.None:
				return null;

			case CountType.NovelChar:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.novelCharCount),
					labelKey: "label.novelChar",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.NovelChar],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Word:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(Math.ceil(counts.wordCount)),
					labelKey: "label.word",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Word],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Page:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(Math.ceil(counts.pageCount)),
					labelKey: "label.page",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Page],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.PageDecimal:
				return this.getBasicCountString({
					count: NumberFormatDecimal.format(counts.pageCount),
					labelKey: "label.page",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.PageDecimal],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Linebreak:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.newlineCount),
					labelKey: "label.line",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Linebreak],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.PercentGoal: {
				if (!counts.wordGoal || counts.wordGoal <= 0) return null;
				const fraction = counts.wordCountTowardGoal / counts.wordGoal;
				const percent = NumberFormatDefault.format(Math.round(fraction * 100));
				const defaultSuffix = abbreviate
					? "%"
					: `${t("label.percentOf")}${NumberFormatDefault.format(counts.wordGoal)}`;
				return `${percent}${config.customSuffix ?? defaultSuffix}`;
			}

			case CountType.Note:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.noteCount),
					labelKey: "label.note",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Note],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Character: {
				const charCount =
					this.settings.characterCountType === CharacterCountType.ExcludeWhitespace
						? counts.nonWhitespaceCharCount
						: counts.characterCount;
				return this.getBasicCountString({
					count: NumberFormatDefault.format(charCount),
					labelKey: "label.character",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Character],
					abbreviate,
					customSuffix: config.customSuffix,
				});
			}

			case CountType.Sentence:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.sentenceCount),
					labelKey: "label.sentence",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Sentence],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Footnote:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.footnoteCount),
					labelKey: "label.footnote",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Footnote],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Citation:
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.citationCount),
					labelKey: "label.citation",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Citation],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.ReadTime:
				return this.readTimeHelper.formatReadTime(
					counts.readingTimeInMinutes,
					abbreviate
				);

			case CountType.Link:
				if (counts.linkCount === 0) return null;
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.linkCount),
					labelKey: "label.link",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Link],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Embed:
				if (counts.embedCount === 0) return null;
				return this.getBasicCountString({
					count: NumberFormatDefault.format(counts.embedCount),
					labelKey: "label.embed",
					abbreviatedNoun: COUNT_TYPE_DEFAULT_SHORT_SUFFIXES[CountType.Embed],
					abbreviate,
					customSuffix: config.customSuffix,
				});

			case CountType.Alias:
				if (!counts.aliases?.length) return null;
				return abbreviate
					? counts.aliases[0]
					: `${t("label.alias")}${counts.aliases[0]}${counts.aliases.length > 1 ? ` +${counts.aliases.length - 1}` : ""}`;

			case CountType.Created: {
				if (counts.createdDate === 0) return null;
				const fmt = this.settings.momentDateFormat || "YYYY/MM/DD";
				const d = moment(counts.createdDate).format(fmt);
				if (config.customSuffix != null) return `${d}${config.customSuffix}`;
				return abbreviate ? `${d}/c` : `${t("label.created")}${d}`;
			}

			case CountType.Modified: {
				if (counts.modifiedDate === 0) return null;
				const fmt = this.settings.momentDateFormat || "YYYY/MM/DD";
				const d = moment(counts.modifiedDate).format(fmt);
				if (config.customSuffix != null) return `${d}${config.customSuffix}`;
				return abbreviate ? `${d}/u` : `${t("label.updated")}${d}`;
			}

			case CountType.FileSize:
				return this.fileSizeHelper.formatFileSize(
					counts.sizeInBytes,
					abbreviate
				);

			case CountType.FrontmatterKey: {
				if (!config.frontmatterKey) return null;
				const val = counts.frontmatter?.[config.frontmatterKey];
				if (val === undefined || val === null) return null;
				return config.customSuffix != null ? `${val}${config.customSuffix}` : `${val}`;
			}

			case CountType.TrackSession: {
				if (!config.sessionCountType) return null;
				const qty = this.getSessionQuantity(counts, config.sessionCountType);
				if (config.customSuffix != null) return `${qty}${config.customSuffix}`;
				return abbreviate ? `${qty}/s` : `${t("label.session")}${qty}`;
			}
		}

		return null;
	}

	private getSessionQuantity(counts: CountData, ct: SessionCountType): string {
		const ss = counts.sessionStart;
		switch (ct) {
			case CountType.NovelChar:
				return NumberFormatDefault.format(counts.novelCharCount - ss.novelCharCount);
			case CountType.Word:
				return NumberFormatDefault.format(Math.ceil(counts.wordCount - ss.wordCount));
			case CountType.Page:
				return NumberFormatDefault.format(Math.ceil(counts.pageCount - ss.pageCount));
			case CountType.PageDecimal:
				return NumberFormatDecimal.format(counts.pageCount - ss.pageCount);
			case CountType.Linebreak:
				return NumberFormatDefault.format(counts.newlineCount - ss.newlineCount);
			case CountType.Note:
				return NumberFormatDefault.format(counts.noteCount - ss.noteCount);
			case CountType.Character: {
				const cur = this.settings.characterCountType === CharacterCountType.ExcludeWhitespace
					? counts.nonWhitespaceCharCount
					: counts.characterCount;
				const start = this.settings.characterCountType === CharacterCountType.ExcludeWhitespace
					? ss.nonWhitespaceCharCount
					: ss.characterCount;
				return NumberFormatDefault.format(cur - start);
			}
			case CountType.Sentence:
				return NumberFormatDefault.format(counts.sentenceCount - ss.sentenceCount);
		}
		return "0";
	}
}
