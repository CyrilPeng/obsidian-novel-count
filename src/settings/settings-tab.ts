import { App, PluginSettingTab, Setting } from "obsidian";
import type NovelCountPlugin from "../main";
import { t } from "../i18n";
import {
	NovelCountSettings,
	MetricCounter,
	MetricType,
	CountType,
	getCountTypeDisplayString,
	COUNT_TYPES,
	AlignmentType,
	ALIGNMENT_TYPES,
	SectionCountMetric,
	PageCountType,
} from "./settings";

function getMetricCounterLabel(mc: MetricCounter): string {
	const map: Record<number, string> = {
		[MetricCounter.novelChars]: "metric.novelChars",
		[MetricCounter.words]: "metric.words",
		[MetricCounter.characters]: "metric.characters",
		[MetricCounter.sentences]: "metric.sentences",
		[MetricCounter.footnotes]: "metric.footnotes",
		[MetricCounter.citations]: "metric.citations",
		[MetricCounter.pages]: "metric.pages",
		[MetricCounter.files]: "metric.files",
	};
	return t(map[mc] ?? "metric.words");
}

function getMetricTypeLabel(mt: MetricType): string {
	const map: Record<number, string> = {
		[MetricType.file]: "metricType.file",
		[MetricType.daily]: "metricType.daily",
		[MetricType.total]: "metricType.total",
		[MetricType.session]: "metricType.session",
	};
	return t(map[mt] ?? "metricType.file");
}

function getAlignmentLabel(a: AlignmentType): string {
	const map: Record<string, string> = {
		[AlignmentType.Inline]: "alignment.inline",
		[AlignmentType.Right]: "alignment.right",
		[AlignmentType.Below]: "alignment.below",
	};
	return t(map[a] ?? a);
}

export class NovelCountSettingsTab extends PluginSettingTab {
	plugin: NovelCountPlugin;

	constructor(app: App, plugin: NovelCountPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		this.renderStatusBarSection(containerEl);
		this.renderExplorerSection(containerEl);
		this.renderSectionCountsSection(containerEl);
		this.renderCountingRulesSection(containerEl);
		this.renderStatisticsSection(containerEl);
		this.renderAdvancedSection(containerEl);
	}

	private renderStatusBarSection(el: HTMLElement): void {
		el.createEl("h2", { text: t("settings.statusBar") });

		el.createEl("h4", { text: t("settings.mainBar") });
		this.renderStatusBarItems(el, "statusBar");

		el.createEl("h4", { text: t("settings.altBar") });
		this.renderStatusBarItems(el, "altBar");
	}

	private renderStatusBarItems(el: HTMLElement, key: "statusBar" | "altBar"): void {
		const items = this.plugin.settings[key];
		const container = el.createDiv();

		const rebuild = () => {
			container.empty();
			items.forEach((item, index) => {
				new Setting(container)
					.setName(`${t("settings.item")} ${index + 1}`)
					.addDropdown((dd) => {
						for (const val of Object.values(MetricCounter).filter(v => typeof v === "number")) {
							dd.addOption(String(val), getMetricCounterLabel(val as MetricCounter));
						}
						dd.setValue(String(item.metric.counter));
						dd.onChange(async (v) => {
							item.metric.counter = Number(v);
							await this.plugin.saveSettings();
						});
					})
					.addDropdown((dd) => {
						for (const val of Object.values(MetricType).filter(v => typeof v === "number")) {
							dd.addOption(String(val), getMetricTypeLabel(val as MetricType));
						}
						dd.setValue(String(item.metric.type));
						dd.onChange(async (v) => {
							item.metric.type = Number(v);
							await this.plugin.saveSettings();
						});
					})
					.addText((tx) => {
						tx.setPlaceholder(t("settings.prefix"))
							.setValue(item.prefix)
							.onChange(async (v) => {
								item.prefix = v;
								await this.plugin.saveSettings();
							});
					})
					.addText((tx) => {
						tx.setPlaceholder(t("settings.suffix"))
							.setValue(item.suffix)
							.onChange(async (v) => {
								item.suffix = v;
								await this.plugin.saveSettings();
							});
					})
					.addExtraButton((btn) => {
						btn.setIcon("trash").setTooltip(t("settings.remove")).onClick(async () => {
							items.splice(index, 1);
							await this.plugin.saveSettings();
							rebuild();
						});
					});
			});

			new Setting(container).addButton((btn) => {
				btn.setButtonText(t("settings.addItem")).onClick(async () => {
					items.push({
						prefix: "",
						suffix: "",
						metric: { type: MetricType.file, counter: MetricCounter.novelChars },
					});
					await this.plugin.saveSettings();
					rebuild();
				});
			});
		};

		rebuild();
	}

	private renderExplorerSection(el: HTMLElement): void {
		el.createEl("h2", { text: t("settings.explorerLabels") });

		el.createEl("h4", { text: t("settings.notes") });
		this.renderCountTypeDropdowns(el, "countType", "countType2", "countType3");

		new Setting(el)
			.setName(t("settings.abbreviate"))
			.addToggle((tg) => {
				tg.setValue(this.plugin.settings.abbreviateDescriptions);
				tg.onChange(async (v) => {
					this.plugin.settings.abbreviateDescriptions = v;
					await this.plugin.saveSettings();
					this.plugin.updateDisplayedCounts();
				});
			});

		new Setting(el)
			.setName(t("settings.alignment"))
			.addDropdown((dd) => {
				for (const a of ALIGNMENT_TYPES) dd.addOption(a, getAlignmentLabel(a));
				dd.setValue(this.plugin.settings.alignment);
				dd.onChange(async (v) => {
					this.plugin.settings.alignment = v as AlignmentType;
					await this.plugin.saveSettings();
					this.plugin.updateDisplayedCounts();
				});
			});

		el.createEl("h4", { text: t("settings.folders") });
		new Setting(el)
			.setName(t("settings.sameAsNotes"))
			.addToggle((tg) => {
				tg.setValue(this.plugin.settings.showSameCountsOnFolders);
				tg.onChange(async (v) => {
					this.plugin.settings.showSameCountsOnFolders = v;
					await this.plugin.saveSettings();
					this.display();
				});
			});

		if (!this.plugin.settings.showSameCountsOnFolders) {
			this.renderCountTypeDropdowns(el, "folderCountType", "folderCountType2", "folderCountType3");
			new Setting(el)
				.setName(t("settings.folderAlignment"))
				.addDropdown((dd) => {
					for (const a of ALIGNMENT_TYPES) dd.addOption(a, getAlignmentLabel(a));
					dd.setValue(this.plugin.settings.folderAlignment);
					dd.onChange(async (v) => {
						this.plugin.settings.folderAlignment = v as AlignmentType;
						await this.plugin.saveSettings();
						this.plugin.updateDisplayedCounts();
					});
				});
		}

		el.createEl("h4", { text: t("settings.vaultRoot") });
		new Setting(el)
			.setName(t("settings.sameAsNotes"))
			.addToggle((tg) => {
				tg.setValue(this.plugin.settings.showSameCountsOnRoot);
				tg.onChange(async (v) => {
					this.plugin.settings.showSameCountsOnRoot = v;
					await this.plugin.saveSettings();
					this.display();
				});
			});

		if (!this.plugin.settings.showSameCountsOnRoot) {
			this.renderCountTypeDropdowns(el, "rootCountType", "rootCountType2", "rootCountType3");
		}
	}

	private renderCountTypeDropdowns(el: HTMLElement, ...keys: (keyof NovelCountSettings)[]): void {
		keys.forEach((key, i) => {
			new Setting(el)
				.setName(`${t("settings.dataType")} ${i + 1}`)
				.addDropdown((dd) => {
					for (const ct of COUNT_TYPES) {
						dd.addOption(ct, getCountTypeDisplayString(ct));
					}
					dd.setValue(this.plugin.settings[key] as string);
					dd.onChange(async (v) => {
						(this.plugin.settings as any)[key] = v as CountType;
						await this.plugin.saveSettings();
						this.plugin.updateDisplayedCounts();
					});
				});
		});
	}

	private renderSectionCountsSection(el: HTMLElement): void {
		el.createEl("h2", { text: t("settings.sectionCounts") });

		new Setting(el)
			.setName(t("settings.displaySectionCounts"))
			.addToggle((tg) => {
				tg.setValue(this.plugin.settings.displaySectionCounts);
				tg.onChange(async (v) => {
					this.plugin.settings.displaySectionCounts = v;
					await this.plugin.saveSettings();
					this.plugin.onDisplaySectionCountsChange();
				});
			});

		new Setting(el)
			.setName(t("settings.sectionCountMetric"))
			.addDropdown((dd) => {
				dd.addOption(SectionCountMetric.NovelChar, t("metric.novelChars"));
				dd.addOption(SectionCountMetric.Word, t("metric.words"));
				dd.addOption(SectionCountMetric.Character, t("metric.characters"));
				dd.setValue(this.plugin.settings.sectionCountMetric);
				dd.onChange(async (v) => {
					this.plugin.settings.sectionCountMetric = v as SectionCountMetric;
					await this.plugin.saveSettings();
					this.plugin.onDisplaySectionCountsChange();
				});
			});
	}

	private renderCountingRulesSection(el: HTMLElement): void {
		el.createEl("h2", { text: t("settings.countingRules") });

		new Setting(el).setName(t("settings.excludeComments")).setDesc(t("settings.excludeComments.desc"))
			.addToggle((tg) => { tg.setValue(this.plugin.settings.excludeComments); tg.onChange(async (v) => { this.plugin.settings.excludeComments = v; await this.plugin.saveSettings(); }); });

		new Setting(el).setName(t("settings.excludeCodeBlocks")).setDesc(t("settings.excludeCodeBlocks.desc"))
			.addToggle((tg) => { tg.setValue(this.plugin.settings.excludeCodeBlocks); tg.onChange(async (v) => { this.plugin.settings.excludeCodeBlocks = v; await this.plugin.saveSettings(); }); });

		new Setting(el).setName(t("settings.excludeLinks")).setDesc(t("settings.excludeLinks.desc"))
			.addToggle((tg) => { tg.setValue(this.plugin.settings.excludeNonVisibleLinkPortions); tg.onChange(async (v) => { this.plugin.settings.excludeNonVisibleLinkPortions = v; await this.plugin.saveSettings(); }); });

		new Setting(el).setName(t("settings.excludeFootnotes"))
			.addToggle((tg) => { tg.setValue(this.plugin.settings.excludeFootnotes); tg.onChange(async (v) => { this.plugin.settings.excludeFootnotes = v; await this.plugin.saveSettings(); }); });

		new Setting(el).setName(t("settings.pageCountMethod"))
			.addDropdown((dd) => {
				dd.addOption(PageCountType.ByWords, t("settings.byWords"));
				dd.addOption(PageCountType.ByChars, t("settings.byChars"));
				dd.setValue(this.plugin.settings.pageCountType);
				dd.onChange(async (v) => { this.plugin.settings.pageCountType = v as PageCountType; await this.plugin.saveSettings(); this.display(); });
			});

		if (this.plugin.settings.pageCountType === PageCountType.ByWords) {
			new Setting(el).setName(t("settings.wordsPerPage")).addText((tx) => { tx.setValue(String(this.plugin.settings.wordsPerPage)); tx.onChange(async (v) => { const n = Number(v); if (!isNaN(n) && n > 0) { this.plugin.settings.wordsPerPage = n; await this.plugin.saveSettings(); } }); });
		} else {
			new Setting(el).setName(t("settings.charsPerPage")).addText((tx) => { tx.setValue(String(this.plugin.settings.charsPerPage)); tx.onChange(async (v) => { const n = Number(v); if (!isNaN(n) && n > 0) { this.plugin.settings.charsPerPage = n; await this.plugin.saveSettings(); } }); });
		}

		new Setting(el).setName(t("settings.readingSpeed")).addText((tx) => { tx.setValue(String(this.plugin.settings.wordsPerMinute)); tx.onChange(async (v) => { const n = Number(v); if (!isNaN(n) && n > 0) { this.plugin.settings.wordsPerMinute = n; await this.plugin.saveSettings(); } }); });
		new Setting(el).setName(t("settings.cjkReadingSpeed")).addText((tx) => { tx.setValue(String(this.plugin.settings.charsPerMinute)); tx.onChange(async (v) => { const n = Number(v); if (!isNaN(n) && n > 0) { this.plugin.settings.charsPerMinute = n; await this.plugin.saveSettings(); } }); });
	}

	private renderStatisticsSection(el: HTMLElement): void {
		el.createEl("h2", { text: t("settings.statistics") });

		new Setting(el).setName(t("settings.enableStats")).setDesc(t("settings.enableStats.desc"))
			.addToggle((tg) => { tg.setValue(this.plugin.settings.collectStats); tg.onChange(async (v) => { this.plugin.settings.collectStats = v; await this.plugin.saveSettings(); if (v && !this.plugin.statsManager) { await this.plugin.initStatsManager(); } }); });

		new Setting(el).setName(t("settings.statsPath")).addText((tx) => { tx.setValue(this.plugin.settings.statsPath); tx.onChange(async (v) => { this.plugin.settings.statsPath = v; await this.plugin.saveSettings(); }); });
	}

	private renderAdvancedSection(el: HTMLElement): void {
		el.createEl("h2", { text: t("settings.advanced") });

		new Setting(el).setName(t("settings.labelOpacity")).setDesc(t("settings.labelOpacity.desc"))
			.addSlider((s) => { s.setLimits(0, 1, 0.05); s.setValue(this.plugin.settings.labelOpacity); s.setDynamicTooltip(); s.onChange(async (v) => { this.plugin.settings.labelOpacity = v; await this.plugin.saveSettings(); this.plugin.updateDisplayedCounts(); }); });

		new Setting(el).setName(t("settings.includeDirectories")).setDesc(t("settings.includeDirectories.desc"))
			.addText((tx) => { tx.setPlaceholder(t("settings.includeDirectories.placeholder")); tx.setValue(this.plugin.settings.includeDirectories); tx.onChange(async (v) => { this.plugin.settings.includeDirectories = v; await this.plugin.saveSettings(); }); });

		new Setting(el).setName(t("settings.dateFormat")).setDesc(t("settings.dateFormat.desc"))
			.addText((tx) => { tx.setPlaceholder("YYYY/MM/DD"); tx.setValue(this.plugin.settings.momentDateFormat); tx.onChange(async (v) => { this.plugin.settings.momentDateFormat = v; await this.plugin.saveSettings(); }); });

		new Setting(el).setName(t("settings.debugMode"))
			.addToggle((tg) => { tg.setValue(this.plugin.settings.debugMode); tg.onChange(async (v) => { this.plugin.settings.debugMode = v; this.plugin.debugHelper.setDebugMode(v); await this.plugin.saveSettings(); }); });

		new Setting(el).addButton((btn) => { btn.setButtonText(t("settings.recountAll")).onClick(async () => { await this.plugin.eventHelper.reinitializeAllCounts(); this.plugin.updateDisplayedCounts(); }); });
	}
}
