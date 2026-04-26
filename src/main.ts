import { Plugin, TAbstractFile, WorkspaceLeaf, debounce } from "obsidian";
import {
	NovelCountSettings,
	createDefaultSettings,
	ALIGNMENT_TYPES,
} from "./settings/settings";
import { initI18n, t } from "./i18n";
import StatusBar from "./display/status-bar";
import { NodeLabelHelper } from "./display/node-label";
import { pluginField, statusBarEditorPlugin, settingsChanged } from "./editor/editor-plugin";
import { sectionCountEditorPlugin } from "./display/section-counts";
import { FileCounter } from "./counting/file-counter";
import { getCachedDataForPath } from "./counting/folder-aggregator";
import { CountsByFile } from "./counting/count-data";
import { EventHelper } from "./events/event-helper";
import { StatisticsView, STATISTICS_VIEW_TYPE } from "./display/statistics-view";
import { NovelCountSettingsTab } from "./settings/settings-tab";
import { NovelCountApi } from "./api/api";
import { DebugHelper } from "./utils/debug";
import type StatsManager from "./stats/stats-manager";

interface FileItem {
	titleEl?: HTMLElement;
	selfEl: HTMLElement;
}

interface SavedData {
	settings: NovelCountSettings;
	cachedCounts: CountsByFile;
}

export default class NovelCountPlugin extends Plugin {
	settings!: NovelCountSettings;
	statusBar: StatusBar | null = null;
	statsManager: StatsManager | null = null;
	fileCounter!: FileCounter;
	debugHelper!: DebugHelper;
	cachedCounts: CountsByFile = {};
	nodeLabelHelper!: NodeLabelHelper;
	eventHelper!: EventHelper;
	api!: NovelCountApi;

	private saveDataDebounced = debounce(() => this.persistData(), 5 * 60 * 1000, false);

	async onload() {
		await this.loadSavedData();
		initI18n();

		this.debugHelper = new DebugHelper();
		this.debugHelper.setDebugMode(this.settings.debugMode);

		this.fileCounter = new FileCounter(
			this.app,
			() => this.settings,
			this.debugHelper
		);

		this.nodeLabelHelper = new NodeLabelHelper(() => this.settings);
		this.eventHelper = new EventHelper(this);
		this.api = new NovelCountApi(this);

		this.addSettingTab(new NovelCountSettingsTab(this.app, this));

		const statusBarEl = this.addStatusBarItem();
		this.statusBar = new StatusBar(statusBarEl, this);

		this.registerEditorExtension([
			pluginField.init(() => this),
			statusBarEditorPlugin,
			sectionCountEditorPlugin,
		]);

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", (leaf: WorkspaceLeaf | null) => {
				if (!leaf) return;
				if (leaf.view?.getViewType() !== "markdown") {
					this.statusBar?.updateAltBar();
				}
			})
		);

		if (this.settings.collectStats) {
			await this.initStatsManager();
		}

		this.addCommand({
			id: "recount-vault",
			name: t("command.recount"),
			callback: async () => {
				await this.eventHelper.reinitializeAllCounts();
				this.updateDisplayedCounts();
				await this.persistData();
			},
		});

		this.addCommand({
			id: "open-statistics",
			name: t("command.openStats"),
			callback: async () => {
				const existing = this.app.workspace.getLeavesOfType(STATISTICS_VIEW_TYPE);
				if (existing.length) {
					this.app.workspace.revealLeaf(existing[0]);
					return;
				}
				await this.app.workspace.getRightLeaf(false)?.setViewState({
					type: STATISTICS_VIEW_TYPE,
					active: true,
				});
			},
		});

		this.registerView(STATISTICS_VIEW_TYPE, (leaf) => new StatisticsView(leaf, this));

		this.eventHelper.handleEvents();

		this.app.workspace.onLayoutReady(async () => {
			if (Object.keys(this.cachedCounts).length > 0) {
				this.updateDisplayedCounts();
			}
			await this.eventHelper.reinitializeAllCounts();
			this.updateDisplayedCounts();
			await this.persistData();
		});
	}

	onunload() {
		this.persistData();
		this.statusBar = null;
		this.statsManager = null;
	}

	async loadSavedData() {
		const defaults = createDefaultSettings();
		const raw = await this.loadData();
		if (raw && raw.settings) {
			this.settings = Object.assign({}, defaults, raw.settings);
			this.cachedCounts = raw.cachedCounts ?? {};
		} else {
			this.settings = Object.assign({}, defaults, raw ?? {});
			this.cachedCounts = {};
		}
	}

	async saveSettings() {
		await this.persistData();
	}

	scheduleSave() {
		this.saveDataDebounced();
	}

	async persistData() {
		const strippedCounts: CountsByFile = {};
		for (const path in this.cachedCounts) {
			const { frontmatter, ...rest } = this.cachedCounts[path];
			strippedCounts[path] = rest as any;
		}
		const data: SavedData = {
			settings: this.settings,
			cachedCounts: strippedCounts,
		};
		await this.saveData(data);
	}

	async initStatsManager() {
		const { default: StatsManagerClass } = await import("./stats/stats-manager");
		this.statsManager = new StatsManagerClass(
			this.app.vault,
			() => this.settings
		);
		await this.statsManager.init();
	}

	getFileExplorerLeaf(): WorkspaceLeaf | null {
		let found: WorkspaceLeaf | null = null;
		this.app.workspace.getLeavesOfType("file-explorer").forEach((leaf) => {
			if (found) return;
			const view = leaf.view as any;
			if (view?.fileItems) {
				found = leaf;
			}
		});
		return found;
	}

	updateDisplayedCounts(file: TAbstractFile | null = null): void {
		if (!Object.keys(this.cachedCounts).length) return;

		const leaf = this.getFileExplorerLeaf();
		if (!leaf) return;

		const vaultCount = getCachedDataForPath(this.cachedCounts, "/");

		document.documentElement.style.setProperty(
			"--novel-word-count-opacity",
			`${this.settings.labelOpacity}`
		);

		const drawers = [
			this.app.workspace.leftSplit as any,
			this.app.workspace.rightSplit as any,
		];
		let hasMobileDrawer = false;
		for (const drawer of drawers) {
			if (!drawer?.containerEl) continue;
			this.setContainerClass(drawer.containerEl);
			if (drawer.fileCountEl) {
				drawer.fileCountEl.setAttribute(
					"data-novel-word-count-plugin",
					this.nodeLabelHelper.getNodeLabel(vaultCount)
				);
				hasMobileDrawer = true;
			}
		}

		const fileExplorerView = leaf.view as any;
		const fileItems: Record<string, FileItem> = fileExplorerView.fileItems;

		if (!hasMobileDrawer && fileExplorerView?.headerDom?.navButtonsEl) {
			fileExplorerView.headerDom.navButtonsEl.setAttribute(
				"data-novel-word-count-plugin",
				this.nodeLabelHelper.getNodeLabel(vaultCount)
			);
		}

		for (const drawer of drawers) {
			if (drawer?.containerEl) {
				this.setContainerClass(drawer.containerEl);
			}
		}

		for (const path in fileItems) {
			if (file && (!file.path.includes(path) || file.path === "/")) {
				continue;
			}
			const counts = getCachedDataForPath(this.cachedCounts, path);
			const item = fileItems[path];
			(item.titleEl ?? item.selfEl).setAttribute(
				"data-novel-word-count-plugin",
				this.nodeLabelHelper.getNodeLabel(counts)
			);
		}
	}

	private setContainerClass(container: HTMLElement): void {
		if (!container) return;

		container.toggleClass("novel-word-count--active", true);

		const notePrefix = "novel-word-count--note-";
		const folderPrefix = "novel-word-count--folder-";
		const allClasses = ALIGNMENT_TYPES
			.map((at) => notePrefix + at)
			.concat(ALIGNMENT_TYPES.map((at) => folderPrefix + at));

		for (const c of allClasses) {
			container.toggleClass(c, false);
		}

		container.toggleClass(notePrefix + this.settings.alignment, true);

		const folderAlignment = this.settings.showSameCountsOnFolders
			? this.settings.alignment
			: this.settings.folderAlignment;
		container.toggleClass(folderPrefix + folderAlignment, true);
	}

	onDisplaySectionCountsChange() {
		this.app.workspace.iterateAllLeaves((leaf) => {
			if (leaf.view?.getViewType() === "markdown") {
				const editor = (leaf.view as any).editor;
				if (editor?.cm) {
					editor.cm.dispatch({
						effects: settingsChanged.of(undefined),
					});
				}
			}
		});
	}
}
