import {
	StateField,
	StateEffect,
	Transaction,
} from "@codemirror/state";
import {
	ViewUpdate,
	PluginValue,
	ViewPlugin,
} from "@codemirror/view";
import type NovelCountPlugin from "../main";

export const pluginField = StateField.define<NovelCountPlugin | null>({
	create() {
		return null;
	},
	update(state) {
		return state;
	},
});

class StatusBarEditorPlugin implements PluginValue {
	constructor(private view: import("@codemirror/view").EditorView) {}

	update(update: ViewUpdate): void {
		const tr = update.transactions[0];
		if (!tr) return;

		const plugin = update.view.state.field(pluginField);
		if (!plugin) return;

		const userEventTypeUndefined =
			tr.annotation(Transaction.userEvent) === undefined;

		if (
			(tr.isUserEvent("select") || userEventTypeUndefined) &&
			tr.newSelection.ranges[0].from !== tr.newSelection.ranges[0].to
		) {
			let text = "";
			const selection = tr.newSelection.main;
			const textIter = tr.newDoc.iterRange(selection.from, selection.to);
			while (!textIter.done) {
				text += textIter.next().value;
			}
			plugin.statusBar?.debounceStatusBarUpdate(text);
		} else if (
			tr.isUserEvent("input") ||
			tr.isUserEvent("delete") ||
			tr.isUserEvent("move") ||
			tr.isUserEvent("undo") ||
			tr.isUserEvent("redo") ||
			tr.isUserEvent("select")
		) {
			const textIter = tr.newDoc.iter();
			let text = "";
			while (!textIter.done) {
				text += textIter.next().value;
			}
			if (tr.docChanged && plugin.statsManager) {
				const activeFile = plugin.app.workspace.getActiveFile();
				if (activeFile) {
					plugin.statsManager.debounceChange(activeFile.path, text);
				}
			}
			plugin.statusBar?.debounceStatusBarUpdate(text);
		}
	}

	destroy() {}
}

export const statusBarEditorPlugin = ViewPlugin.fromClass(
	StatusBarEditorPlugin
);

export const settingsChanged = StateEffect.define<void>();
