import { TFile } from "obsidian";
import { DebugHelper } from "./debug";

interface CanvasData {
	nodes: Array<{ text?: string }>;
}

export class CanvasHelper {
	constructor(private debug: DebugHelper) {}

	getCanvasText(file: TFile, content: string): string {
		try {
			const canvas: CanvasData = JSON.parse(content);
			const texts = canvas.nodes
				.map((node) => node.text)
				.filter((text): text is string => !!text);
			return texts.join("\n");
		} catch (ex) {
			this.debug.error(
				`Unable to parse canvas file [${file.name}]: ${ex}`
			);
			return "";
		}
	}
}
