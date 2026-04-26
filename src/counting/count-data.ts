import { FrontMatterCache } from "obsidian";

export type CountsByFile = {
	[path: string]: CountData;
};

export interface CountData {
	isCountable: boolean;
	targetNodeType: TargetNode;

	// Core counts
	novelCharCount: number;
	wordCount: number;
	cjkWordCount: number;
	spaceDelimitedWordCount: number;
	characterCount: number;
	nonWhitespaceCharCount: number;
	sentenceCount: number;
	pageCount: number;
	newlineCount: number;
	readingTimeInMinutes: number;

	// Academic / reference counts
	footnoteCount: number;
	citationCount: number;
	linkCount: number;
	embedCount: number;
	noteCount: number;

	// Goals
	wordGoal: number | null;
	wordCountTowardGoal: number;

	// Session
	sessionStart: SessionCountData;

	// Metadata
	createdDate: number;
	modifiedDate: number;
	sizeInBytes: number;
	frontmatter?: FrontMatterCache;
	aliases: string[] | null;
}

export interface SessionCountData {
	novelCharCount: number;
	wordCount: number;
	characterCount: number;
	nonWhitespaceCharCount: number;
	sentenceCount: number;
	pageCount: number;
	newlineCount: number;
	noteCount: number;
}

export enum TargetNode {
	Root = "root",
	Directory = "directory",
	File = "file",
}

export function createEmptyCountData(targetNodeType: TargetNode = TargetNode.File): CountData {
	return {
		isCountable: false,
		targetNodeType,
		novelCharCount: 0,
		wordCount: 0,
		cjkWordCount: 0,
		spaceDelimitedWordCount: 0,
		characterCount: 0,
		nonWhitespaceCharCount: 0,
		sentenceCount: 0,
		pageCount: 0,
		newlineCount: 0,
		readingTimeInMinutes: 0,
		footnoteCount: 0,
		citationCount: 0,
		linkCount: 0,
		embedCount: 0,
		noteCount: 0,
		wordGoal: null,
		wordCountTowardGoal: 0,
		sessionStart: createEmptySessionData(),
		createdDate: 0,
		modifiedDate: 0,
		sizeInBytes: 0,
		aliases: null,
	};
}

export function createEmptySessionData(): SessionCountData {
	return {
		novelCharCount: 0,
		wordCount: 0,
		characterCount: 0,
		nonWhitespaceCharCount: 0,
		sentenceCount: 0,
		pageCount: 0,
		newlineCount: 0,
		noteCount: 0,
	};
}
