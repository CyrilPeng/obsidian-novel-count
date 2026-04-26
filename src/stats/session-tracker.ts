import { CountData, CountsByFile, SessionCountData } from "../counting/count-data";

export class SessionTracker {
	snapshotSession(counts: CountsByFile): void {
		for (const path in counts) {
			const data = counts[path];
			data.sessionStart = this.takeSnapshot(data);
		}
	}

	getSessionDelta(data: CountData): SessionCountData {
		const ss = data.sessionStart;
		return {
			novelCharCount: data.novelCharCount - ss.novelCharCount,
			wordCount: data.wordCount - ss.wordCount,
			characterCount: data.characterCount - ss.characterCount,
			nonWhitespaceCharCount: data.nonWhitespaceCharCount - ss.nonWhitespaceCharCount,
			sentenceCount: data.sentenceCount - ss.sentenceCount,
			pageCount: data.pageCount - ss.pageCount,
			newlineCount: data.newlineCount - ss.newlineCount,
			noteCount: data.noteCount - ss.noteCount,
		};
	}

	private takeSnapshot(data: CountData): SessionCountData {
		return {
			novelCharCount: data.novelCharCount,
			wordCount: data.wordCount,
			characterCount: data.characterCount,
			nonWhitespaceCharCount: data.nonWhitespaceCharCount,
			sentenceCount: data.sentenceCount,
			pageCount: data.pageCount,
			newlineCount: data.newlineCount,
			noteCount: data.noteCount,
		};
	}
}
