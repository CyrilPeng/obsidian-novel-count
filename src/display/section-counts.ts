import {
	EditorState,
	Line,
	RangeSetBuilder,
} from "@codemirror/state";
import {
	ViewUpdate,
	PluginValue,
	EditorView,
	ViewPlugin,
	DecorationSet,
	Decoration,
	WidgetType,
} from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { pluginField, settingsChanged } from "../editor/editor-plugin";
import { getNovelCharCount } from "../counting/parser";
import { SectionCountMetric } from "../settings/settings";

interface SectionCountData {
	line: number;
	level: number;
	self: number;
	total: number;
	pos: number;
}

const cjkRegex =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
const allSymbolsRegex = /[\p{S}\p{P}]/gu;

function getWordCount(text: string): number {
	const cjkMatches = text.match(cjkRegex) || [];
	let wordSeqs = text
		.replace(cjkRegex, " ")
		.replace(allSymbolsRegex, "")
		.trim()
		.split(/\s+/);
	if (wordSeqs.length === 1 && wordSeqs[0] === "") wordSeqs = [];
	return cjkMatches.length + wordSeqs.length;
}

function getLineCount(text: string, metric: SectionCountMetric): number {
	switch (metric) {
		case SectionCountMetric.NovelChar:
			return getNovelCharCount(text);
		case SectionCountMetric.Word:
			return getWordCount(text);
		case SectionCountMetric.Character:
			return text.length;
	}
}

class SectionWidget extends WidgetType {
	constructor(private data: SectionCountData) {
		super();
	}

	eq(widget: this): boolean {
		return (
			this.data.pos === widget.data.pos &&
			this.data.self === widget.data.self &&
			this.data.total === widget.data.total
		);
	}

	toDOM(): HTMLElement {
		const { self, total } = this.data;
		const text = self && self !== total ? `${self} / ${total}` : `${total}`;
		const span = document.createElement("span");
		span.className = "onc-section-count";
		span.textContent = text;
		return span;
	}
}

class SectionCountPlugin implements PluginValue {
	decorations: DecorationSet;
	lineCounts: number[] = [];

	constructor(view: EditorView) {
		const plugin = view.state.field(pluginField);
		if (!plugin?.settings.displaySectionCounts) {
			this.decorations = Decoration.none;
			return;
		}
		this.calculateLineCounts(view.state, plugin.settings.sectionCountMetric);
		this.decorations = this.mkDeco(view);
	}

	calculateLineCounts(state: EditorState, metric: SectionCountMetric) {
		let docStr = state.doc.toString();

		// Strip comments preserving newlines for accurate positioning
		const preserveNl = (match: string, offset: number, str: string) => {
			let output = "";
			for (let i = offset, len = offset + match.length; i < len; i++) {
				if (/[\r\n]/.test(str[i])) output += str[i];
			}
			return output;
		};
		docStr = docStr
			.replace(/(%%.+?%%)/gims, preserveNl)
			.replace(/(<!--.+?-->)/gims, preserveNl);

		const lines = docStr.split(
			state.facet(EditorState.lineSeparator) || /\r\n?|\n/
		);

		this.lineCounts = [];
		for (const line of lines) {
			this.lineCounts.push(getLineCount(line, metric));
		}
	}

	update(update: ViewUpdate) {
		const plugin = update.view.state.field(pluginField);
		if (!plugin) return;

		const { displaySectionCounts, sectionCountMetric } = plugin.settings;
		let didSettingsChange = false;

		for (const tr of update.transactions) {
			for (const e of tr.effects) {
				if (e.is(settingsChanged)) {
					didSettingsChange = true;
				}
			}
		}

		if (this.lineCounts.length && !displaySectionCounts) {
			this.lineCounts = [];
			this.decorations = Decoration.none;
			return;
		} else if (!this.lineCounts.length && displaySectionCounts) {
			didSettingsChange = true;
			this.calculateLineCounts(update.startState, sectionCountMetric);
		}

		if (update.docChanged) {
			let tempDoc = update.startState.doc;
			let editStartLine = Infinity;
			let editEndLine = -Infinity;

			update.changes.iterChanges((fromA, toA, fromB, _toB, text) => {
				const from = fromB;
				const to = fromB + (toA - fromA);
				const nextTo = from + text.length;

				const fromLine = tempDoc.lineAt(from);
				const toLine = tempDoc.lineAt(to);

				tempDoc = tempDoc.replace(fromB, fromB + (toA - fromA), text);

				const nextFromLine = tempDoc.lineAt(from);
				const nextToLine = tempDoc.lineAt(nextTo);
				const newCounts: number[] = [];

				for (let i = nextFromLine.number; i <= nextToLine.number; i++) {
					newCounts.push(getLineCount(tempDoc.line(i).text, sectionCountMetric));
				}

				const spliceStart = fromLine.number - 1;
				const spliceLen = toLine.number - fromLine.number + 1;

				editStartLine = Math.min(editStartLine, spliceStart);
				editEndLine = Math.max(
					editEndLine,
					spliceStart + (nextToLine.number - nextFromLine.number + 1)
				);

				this.lineCounts.splice(spliceStart, spliceLen, ...newCounts);
			});

			// Re-check comment nodes in edited lines
			const tree = syntaxTree(update.state);
			for (let i = editStartLine; i < editEndLine && i < this.lineCounts.length; i++) {
				const line = update.state.doc.line(i + 1);
				let newLine = "";
				let pos = 0;
				let foundComment = false;

				tree.iterate({
					enter(node) {
						if (node.name && /comment/.test(node.name)) {
							foundComment = true;
							newLine += line.text.substring(pos, node.from - line.from);
							pos = node.to - line.from;
						}
					},
					from: line.from,
					to: line.to,
				});

				if (foundComment) {
					newLine += line.text.substring(pos);
					this.lineCounts[i] = getLineCount(newLine, sectionCountMetric);
				}
			}
		}

		if (update.docChanged || update.viewportChanged || didSettingsChange) {
			this.decorations = this.mkDeco(update.view);
		}
	}

	mkDeco(view: EditorView): DecorationSet {
		const plugin = view.state.field(pluginField);
		const b = new RangeSetBuilder<Decoration>();
		if (!plugin?.settings.displaySectionCounts) return b.finish();

		const tree = syntaxTree(view.state);
		const getHeaderLevel = (line: Line): number | null => {
			const token = tree.resolve(line.from, 1);
			if (/code-?block|math/.test(token?.type?.name)) return null;
			const match = line.text.match(/^(#+)[ \t]/);
			return match ? match[1].length : null;
		};

		if (!view.visibleRanges.length) return b.finish();

		const { from } = view.visibleRanges[0];
		const doc = view.state.doc;
		const lineStart = doc.lineAt(from);
		const lineCount = doc.lines;
		const sectionCounts: SectionCountData[] = [];
		const nested: SectionCountData[] = [];

		for (let i = lineStart.number; i <= lineCount; i++) {
			const line = i === lineStart.number ? lineStart : doc.line(i);
			const level = getHeaderLevel(line);
			const prevHeading = nested.length > 0 ? nested[nested.length - 1] : null;

			if (level) {
				if (!prevHeading || level > prevHeading.level) {
					nested.push({ line: i, level, self: 0, total: 0, pos: line.to });
				} else if (prevHeading.level === level) {
					sectionCounts.push(nested.pop()!);
					nested.push({ line: i, level, self: 0, total: 0, pos: line.to });
				} else {
					for (let j = nested.length - 1; j >= 0; j--) {
						const nh = nested[j];
						if (level < nh.level) {
							sectionCounts.push(nested.pop()!);
							if (j === 0) {
								nested.push({ line: i, level, self: 0, total: 0, pos: line.to });
							}
						} else if (level === nh.level) {
							sectionCounts.push(nested.pop()!);
							nested.push({ line: i, level, self: 0, total: 0, pos: line.to });
							break;
						} else {
							nested.push({ line: i, level, self: 0, total: 0, pos: line.to });
							break;
						}
					}
				}
			} else if (nested.length) {
				const count = this.lineCounts[i - 1] ?? 0;
				const innermost = nested[nested.length - 1];
				for (const heading of nested) {
					if (heading === innermost) heading.self += count;
					heading.total += count;
				}
			}
		}

		if (nested.length) sectionCounts.push(...nested);
		sectionCounts.sort((a, b) => a.line - b.line);

		for (const data of sectionCounts) {
			b.add(
				data.pos,
				data.pos,
				Decoration.widget({
					side: 1,
					widget: new SectionWidget(data),
				})
			);
		}

		return b.finish();
	}
}

export const sectionCountEditorPlugin = ViewPlugin.fromClass(
	SectionCountPlugin,
	{
		decorations: (v) => v.decorations,
	}
);
