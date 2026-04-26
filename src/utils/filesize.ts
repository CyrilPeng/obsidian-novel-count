import { NumberFormatFileSize } from "./locale-format";

interface FormatThreshold {
	suffix: string;
	suffixLong: string;
	divisor: number;
}

const formatThresholds: FormatThreshold[] = [
	{ suffix: "B", suffixLong: " B", divisor: 1 },
	{ suffix: "kB", suffixLong: " kB", divisor: 1_000 },
	{ suffix: "MB", suffixLong: " MB", divisor: 1_000_000 },
	{ suffix: "GB", suffixLong: " GB", divisor: 1_000_000_000 },
	{ suffix: "TB", suffixLong: " TB", divisor: 1_000_000_000_000 },
];

export class FileSizeHelper {
	formatFileSize(bytes: number, shouldAbbreviate: boolean): string {
		const largestThreshold = formatThresholds[formatThresholds.length - 1];
		for (const ft of formatThresholds) {
			if (bytes < ft.divisor * 1_000 || ft === largestThreshold) {
				const units = bytes / ft.divisor;
				const suffix = shouldAbbreviate ? ft.suffix : ft.suffixLong;
				return `${NumberFormatFileSize.format(units)}${suffix}`;
			}
		}
		return "?B";
	}
}
