import { NumberFormatDefault } from "./locale-format";
import { t } from "../i18n";

export class ReadTimeHelper {
	formatReadTime(minutes: number, shouldAbbreviate: boolean): string {
		const final = shouldAbbreviate ? "" : t("readTime.read");

		if (minutes * 60 < 1) {
			return `0${t("readTime.m")}${final}`;
		}

		if (minutes < 1) {
			const seconds = Math.round(minutes * 60);
			return `${seconds}${t("readTime.s")}${final}`;
		}

		if (minutes < 60) {
			return `${Math.round(minutes)}${t("readTime.m")}${final}`;
		}

		const hours = NumberFormatDefault.format(Math.floor(minutes / 60));
		const remainder = Math.floor(minutes) % 60;
		return remainder === 0
			? `${hours}${t("readTime.h")}${final}`
			: `${hours}${t("readTime.h")}${remainder}${t("readTime.m")}${final}`;
	}
}
