import { moment } from "obsidian";
import { zhCN } from "./zh-cn";
import { en } from "./en";

type TranslationMap = Record<string, string>;

let currentLocale: TranslationMap = zhCN;

export function initI18n(): void {
	const locale = moment.locale();
	if (locale && !locale.startsWith("zh")) {
		currentLocale = en;
	} else {
		currentLocale = zhCN;
	}
}

export function t(key: string): string {
	return currentLocale[key] ?? en[key] ?? key;
}
