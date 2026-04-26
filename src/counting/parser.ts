export interface MarkdownParseConfig {
	excludeComments: boolean;
	excludeCodeBlocks: boolean;
	excludeNonVisibleLinkPortions: boolean;
	excludeFootnotes: boolean;
}

export interface MarkdownParseResult {
	novelCharCount: number;
	charCount: number;
	nonWhitespaceCharCount: number;
	spaceDelimitedWordCount: number;
	cjkWordCount: number;
	newlineCount: number;
	sentenceCount: number;
	footnoteCount: number;
	citationCount: number;
}

const cjkRegex =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
const allSymbolsRegex = /[\p{S}\p{P}]/gu;
const whitespaceRegex = /\s/g;

const sentenceRegex =
	/[^.!?\s][^.!?]*(?:[.!?](?!['"]?\s|$)[^.!?]*)*[.!?]?['"]?(?=\s|$)/gm;

const regularFootnoteRegex = /\[\^\S+](?!:)/g;
const inlineFootnoteRegex = /\^\[[^^].+?]/g;
const citationRegex = /@[A-Za-z0-9-]+[,;\]](?!\()/gi;

function countNovelTokens(text: string): number {
	// Remove newlines and spaces — they are not counted
	const stripped = text.replace(/[\r\n\t  　]/g, "");

	let count = 0;
	// Work on the original text (with spaces) for English/number word boundaries,
	// but only count the 4 token types, not spaces/newlines.

	// We scan the original text (minus newlines) and classify each character.
	// Strategy: use a single pass with a state machine for efficiency.
	const src = text.replace(/[\r\n]/g, "");
	let i = 0;
	const len = src.length;

	while (i < len) {
		const ch = src[i];
		const cp = src.codePointAt(i)!;
		const charLen = cp > 0xffff ? 2 : 1;

		// Skip spaces and tabs
		if (ch === " " || ch === "\t" || ch === " " || ch === "　") {
			i += charLen;
			continue;
		}

		// CJK character: each = 1 token
		if (isCjk(cp)) {
			count++;
			i += charLen;
			continue;
		}

		// English letter: consume entire word = 1 token
		if (isLetter(cp)) {
			count++;
			i += charLen;
			while (i < len && isLetter(src.codePointAt(i)!)) {
				i += src.codePointAt(i)! > 0xffff ? 2 : 1;
			}
			continue;
		}

		// Digit: consume entire number string = 1 token
		if (isDigit(cp)) {
			count++;
			i += charLen;
			while (i < len) {
				const ncp = src.codePointAt(i)!;
				if (isDigit(ncp)) {
					i += ncp > 0xffff ? 2 : 1;
				} else if ((src[i] === "." || src[i] === ",") && i + 1 < len && isDigit(src.codePointAt(i + 1)!)) {
					// decimal/thousand separator followed by digit
					i++; // skip the separator
				} else {
					break;
				}
			}
			continue;
		}

		// Punctuation/symbol: each character = 1 token
		if (isPunct(cp)) {
			count++;
			i += charLen;
			continue;
		}

		// Any other character (unclassified): skip
		i += charLen;
	}

	return count;
}

function isCjk(cp: number): boolean {
	// CJK Unified Ideographs
	if (cp >= 0x4E00 && cp <= 0x9FFF) return true;
	// CJK Extension A
	if (cp >= 0x3400 && cp <= 0x4DBF) return true;
	// CJK Extension B+
	if (cp >= 0x20000 && cp <= 0x2A6DF) return true;
	// CJK Compatibility Ideographs
	if (cp >= 0xF900 && cp <= 0xFAFF) return true;
	// Hiragana
	if (cp >= 0x3040 && cp <= 0x309F) return true;
	// Katakana
	if (cp >= 0x30A0 && cp <= 0x30FF) return true;
	// Hangul Syllables
	if (cp >= 0xAC00 && cp <= 0xD7AF) return true;
	// Hangul Jamo
	if (cp >= 0x1100 && cp <= 0x11FF) return true;
	return false;
}

function isLetter(cp: number): boolean {
	return (cp >= 0x41 && cp <= 0x5A) || (cp >= 0x61 && cp <= 0x7A);
}

function isDigit(cp: number): boolean {
	return cp >= 0x30 && cp <= 0x39;
}

function isPunct(cp: number): boolean {
	// Common ASCII punctuation
	if (cp >= 0x21 && cp <= 0x2F) return true;  // ! " # $ % & ' ( ) * + , - . /
	if (cp >= 0x3A && cp <= 0x40) return true;  // : ; < = > ? @
	if (cp >= 0x5B && cp <= 0x60) return true;  // [ \ ] ^ _ `
	if (cp >= 0x7B && cp <= 0x7E) return true;  // { | } ~
	// CJK punctuation & symbols
	if (cp >= 0x3000 && cp <= 0x303F) return true;  // ideographic space excluded above, but 。、「」etc
	// Fullwidth punctuation
	if (cp >= 0xFF01 && cp <= 0xFF0F) return true;
	if (cp >= 0xFF1A && cp <= 0xFF20) return true;
	if (cp >= 0xFF3B && cp <= 0xFF40) return true;
	if (cp >= 0xFF5B && cp <= 0xFF65) return true;
	// General punctuation block
	if (cp >= 0x2000 && cp <= 0x206F) return true;
	// CJK Symbols and Punctuation extras
	if (cp >= 0xFE30 && cp <= 0xFE4F) return true;  // CJK Compatibility Forms
	if (cp >= 0xFE50 && cp <= 0xFE6F) return true;  // Small Form Variants
	// Additional common symbols: —–…·
	if (cp === 0x00B7) return true;  // middle dot
	return false;
}

export function countMarkdown(
	content: string,
	config: MarkdownParseConfig
): MarkdownParseResult {
	content = removeNonCountedContent(content, config);

	// Novel char count: token-based counting
	const novelCharCount = countNovelTokens(content);

	// CJK word count (each CJK character = 1 word)
	const cjkMatches = content.match(cjkRegex) || [];
	const cjkWordCount = cjkMatches.length;

	// Space-delimited word count
	let wordSequences = content
		.replace(cjkRegex, " ")
		.replace(allSymbolsRegex, "")
		.trim()
		.split(/\s+/);

	if (wordSequences.length === 1 && wordSequences[0] === "") {
		wordSequences = [];
	}

	// Line count
	let lineSequences = content.split("\n");
	if (lineSequences.length === 1 && lineSequences[0] === "") {
		lineSequences = [];
	}

	// Sentence count
	const sentenceMatches = content.match(sentenceRegex) || [];

	// Footnote count
	const regularFn = content.match(regularFootnoteRegex);
	const inlineFn = content.match(inlineFootnoteRegex);
	let footnoteCount = 0;
	if (regularFn) footnoteCount += regularFn.length;
	if (inlineFn) footnoteCount += inlineFn.length;

	// Citation count (unique)
	const pandocCitations = content.match(citationRegex);
	const citationCount = pandocCitations
		? new Set(pandocCitations).size
		: 0;

	return {
		novelCharCount,
		charCount: content.length,
		nonWhitespaceCharCount: content.replace(whitespaceRegex, "").length,
		spaceDelimitedWordCount: wordSequences.length,
		cjkWordCount,
		newlineCount: lineSequences.length,
		sentenceCount: sentenceMatches.length,
		footnoteCount,
		citationCount,
	};
}

export function removeNonCountedContent(
	content: string,
	config: MarkdownParseConfig
): string {
	if (config.excludeCodeBlocks) {
		content = content.replace(/(```.+?```)/gims, "");
	}

	if (config.excludeComments) {
		content = content.replace(/(%%.+?%%|<!--.+?-->)/gims, "");
	}

	if (config.excludeNonVisibleLinkPortions) {
		content = content.replace(/\[([^\]]*?)\]\([^\)]*?\)/gim, "$1");
		content = content.replace(/\[\[(.*?)\]\]/gim, (_, $1) => {
			return !$1
				? ""
				: $1.includes("|")
					? $1.slice($1.indexOf("|") + 1)
					: $1;
		});
	}

	if (config.excludeFootnotes) {
		content = content.replace(/\[\^.+?\]: .*/gim, "");
		content = content.replace(/\[\^.+?\]/gim, "");
	}

	return content;
}

export function getNovelCharCount(text: string): number {
	return countNovelTokens(text);
}
