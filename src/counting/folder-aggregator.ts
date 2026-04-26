import {
	CountData,
	CountsByFile,
	TargetNode,
	createEmptyCountData,
	createEmptySessionData,
} from "./count-data";

export function getCachedDataForPath(
	counts: CountsByFile,
	path: string
): CountData {
	if (counts.hasOwnProperty(path)) {
		return counts[path];
	}

	const childPaths = getChildPaths(counts, path);
	const isRoot = !path || path === "/";

	const base = createEmptyCountData(
		isRoot ? TargetNode.Root : TargetNode.Directory
	);
	base.sessionStart = createEmptySessionData();

	return childPaths.reduce((total, childPath): CountData => {
		const child = getCachedDataForPath(counts, childPath);
		return {
			isCountable: total.isCountable || child.isCountable,
			targetNodeType: total.targetNodeType,
			noteCount: total.noteCount + child.noteCount,
			novelCharCount: total.novelCharCount + child.novelCharCount,
			wordCount: total.wordCount + child.wordCount,
			cjkWordCount: total.cjkWordCount + child.cjkWordCount,
			spaceDelimitedWordCount: total.spaceDelimitedWordCount + child.spaceDelimitedWordCount,
			characterCount: total.characterCount + child.characterCount,
			nonWhitespaceCharCount: total.nonWhitespaceCharCount + child.nonWhitespaceCharCount,
			sentenceCount: total.sentenceCount + child.sentenceCount,
			footnoteCount: total.footnoteCount + child.footnoteCount,
			citationCount: total.citationCount + child.citationCount,
			pageCount: total.pageCount + child.pageCount,
			newlineCount: total.newlineCount + child.newlineCount,
			readingTimeInMinutes: total.readingTimeInMinutes + child.readingTimeInMinutes,
			linkCount: total.linkCount + child.linkCount,
			embedCount: total.embedCount + child.embedCount,
			wordGoal: (total.wordGoal ?? 0) + (child.wordGoal ?? 0),
			wordCountTowardGoal: total.wordCountTowardGoal + child.wordCountTowardGoal,
			aliases: null,
			createdDate:
				total.createdDate === 0
					? child.createdDate
					: child.createdDate === 0
						? total.createdDate
						: Math.min(total.createdDate, child.createdDate),
			modifiedDate: Math.max(total.modifiedDate, child.modifiedDate),
			sizeInBytes: total.sizeInBytes + child.sizeInBytes,
			sessionStart: {
				novelCharCount: total.sessionStart.novelCharCount + child.sessionStart.novelCharCount,
				wordCount: total.sessionStart.wordCount + child.sessionStart.wordCount,
				characterCount: total.sessionStart.characterCount + child.sessionStart.characterCount,
				nonWhitespaceCharCount: total.sessionStart.nonWhitespaceCharCount + child.sessionStart.nonWhitespaceCharCount,
				sentenceCount: total.sessionStart.sentenceCount + child.sessionStart.sentenceCount,
				pageCount: total.sessionStart.pageCount + child.sessionStart.pageCount,
				newlineCount: total.sessionStart.newlineCount + child.sessionStart.newlineCount,
				noteCount: total.sessionStart.noteCount + child.sessionStart.noteCount,
			},
		};
	}, base);
}

function getChildPaths(counts: CountsByFile, path: string): string[] {
	if (!path || path === "/") {
		return Object.keys(counts);
	}
	const prefix = path + "/";
	return Object.keys(counts).filter((p) => p.startsWith(prefix));
}
