/**
 * Reads the colors of a document's theme, so that theme colors in patches are written with the hex color they come to
 * in the document's own theme.
 *
 * @module
 */
import { type ThemeColorValues, themeColorValues } from "@file/theme/color-scheme";
import { mainPartPathOf, readThemeColorValues, themePathOf } from "@file/theme/read-theme";
import { isSamePart } from "@util/package-paths";

import { decodeUtf8, isUtf16 } from "./util";

/**
 * Reads the colors of the document's theme. Colors it doesn't give, or gives in a way that isn't read, are Office's.
 *
 * @returns The theme's colors, or `undefined` if the document has no theme that can be read
 */
export const readThemeColors = (files: ReadonlyMap<string, Uint8Array>): ThemeColorValues | undefined => {
    const path = themePathOf(files, mainPartPathOf(files) ?? "word/document.xml");
    const theme = path === undefined ? undefined : [...files].find(([name]) => isSamePart(name, path))?.[1];
    // The patcher leaves a theme in UTF-16 as it is, so it isn't read here either
    return theme === undefined || isUtf16(theme) ? undefined : themeColorValues(readThemeColorValues(decodeUtf8(theme)));
};
