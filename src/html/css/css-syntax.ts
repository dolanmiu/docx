/**
 * Reads CSS: the declarations of a `style` attribute, and the rules of a style sheet.
 *
 * It follows CSS's syntax as far as docx/html needs it: comments are left out, strings and brackets are skipped over
 * where they can't end a declaration or a rule, and what it can't read is left out, as a browser leaves it out.
 *
 * @module
 */

/** A declaration, such as `color: red !important` */
export type Declaration = {
    /** The property, lower-cased, except a custom property, such as `--main-color`, which keeps its case */
    readonly property: string;
    /** The value, without `!important` and the space around it */
    readonly value: string;
    readonly important: boolean;
};

/**
 * The cascade layer a rule is in: its name, as written, after those of the layers it is in. One without a name is a
 * symbol of its own
 */
export type LayerPath = readonly (string | symbol)[];

/** A style rule: its selectors, as written, its declarations, and its layer, which is empty when it is in none */
export type StyleRule = {
    readonly layer: LayerPath;
    readonly selectors: string;
    readonly declarations: readonly Declaration[];
    /** The rule it is nested in, if it is in one */
    readonly parent?: StyleRule;
};

/** The closing bracket of each opening one */
export const CLOSING_BRACKETS: ReadonlyMap<string, string> = new Map([
    ["(", ")"],
    ["[", "]"],
    ["{", "}"],
]);

/**
 * The CSS without its comments, each of which is a space, as it separates what is on either side of it. A comment
 * that isn't closed runs to the end. Comments in strings are part of the strings. Each of its new lines is a `\n`, as CSS
 * reads them: https://www.w3.org/TR/css-syntax-3/#input-preprocessing
 */
export const withoutComments = (written: string): string => {
    const css = written.replace(/\r\n?|\f/g, "\n");
    let result = "";
    let index = 0;
    while (index < css.length) {
        const character = css[index];
        if (character === "/" && css[index + 1] === "*") {
            const end = css.indexOf("*/", index + 2);
            result += " ";
            index = end === -1 ? css.length : end + 2;
        } else if (character === '"' || character === "'") {
            const end = endOfString(css, index);
            result += css.slice(index, end);
            index = end;
        } else {
            result += character;
            index++;
        }
    }
    return result;
};

// A character's code in an escape, with the space or the new line that ends it
const ESCAPED_CODE = /^[\da-f]{1,6}[ \t\n]?/i;

/** The index after the string that starts at `start`, after its closing quote, or at the end of a line it doesn't close */
const endOfString = (css: string, start: number): number => {
    const quote = css[start];
    let index = start + 1;
    while (index < css.length && css[index] !== quote && css[index] !== "\n") {
        index += css[index] === "\\" ? 1 + (ESCAPED_CODE.exec(css.slice(index + 1, index + 8))?.[0].length ?? 1) : 1;
    }
    return Math.min(index + 1, css.length);
};

/**
 * The index of the first of the characters given, from `start`, that isn't in a string or in brackets, in CSS without
 * comments, or its length if there is none. A closing bracket without an opening one is skipped over, as is anything
 * after a backslash.
 */
export const indexOfTopLevel = (css: string, start: number, characters: string): number => {
    // The brackets that are open, the innermost last
    const closing: string[] = [];
    let index = start;
    while (index < css.length) {
        const character = css[index];
        if (character === "\\") {
            index += 2;
            continue;
        }
        if (character === '"' || character === "'") {
            index = endOfString(css, index);
            continue;
        }
        const closer = CLOSING_BRACKETS.get(character);
        if (closing.length === 0 && characters.includes(character)) {
            return index;
        }
        if (closer !== undefined) {
            // eslint-disable-next-line functional/immutable-data
            closing.push(closer);
        } else if (character === closing[closing.length - 1]) {
            // eslint-disable-next-line functional/immutable-data
            closing.pop();
        }
        index++;
    }
    return css.length;
};

/**
 * Splits CSS without comments at each of the characters given that isn't in a string or in brackets. A closing
 * bracket without an opening one is skipped over, as is anything after a backslash.
 */
export const splitTopLevel = (css: string, separators: string): readonly string[] => {
    const parts: string[] = [];
    let start = 0;
    let end = indexOfTopLevel(css, start, separators);
    while (end < css.length) {
        // eslint-disable-next-line functional/immutable-data
        parts.push(css.slice(start, end));
        start = end + 1;
        end = indexOfTopLevel(css, start, separators);
    }
    // eslint-disable-next-line functional/immutable-data
    parts.push(css.slice(start));
    return parts;
};

const PROPERTY = /^(?:--[^\s:]+|-?[a-z_][a-z0-9_-]*)$/i;
const IMPORTANT = /!\s*important\s*$/i;

/**
 * Reads the declarations of a `style` attribute, or of a rule's block. A declaration without a property, a colon or
 * a value is left out, as is one with a block in it, such as a nested rule.
 */
export const parseDeclarations = (css: string): readonly Declaration[] =>
    splitTopLevel(withoutComments(css), ";").flatMap((text): readonly Declaration[] => {
        const colon = splitTopLevel(text, ":")[0].length;
        const property = text.slice(0, colon).trim();
        const written = text.slice(colon + 1).trim();
        const important = IMPORTANT.test(written);
        const value = important ? written.replace(IMPORTANT, "").trim() : written;
        if (colon === text.length || !PROPERTY.test(property) || value === "" || indexOfTopLevel(value, 0, "{") !== value.length) {
            return [];
        }
        return [{ property: property.startsWith("--") ? property : property.toLowerCase(), value, important }];
    });

/**
 * Whether a media query list, such as that of `@media` or of a `<style media>`, is for print: a list is when one of
 * its queries is for print, or for all media without conditions, as docx/html writes a document to be printed. A
 * query that only holds on screens of some width can't be known, and isn't.
 */
export const isForPrint = (media: string): boolean => {
    const uncommented = withoutComments(media);
    return (
        uncommented.trim() === "" ||
        splitTopLevel(uncommented.toLowerCase(), ",").some((query) => {
            // Print is neither screen nor speech, even without knowing the document's size or other media
            // features, and a query negating either still matches print whatever conditions follow the type.
            // Only CSS's whitespace separates the negation from the media type.
            if (/^[ \t\r\n\f]*not[ \t\r\n\f]+(?:screen|speech)(?:[ \t\r\n\f]+and[ \t\r\n\f]+[^ \t\r\n\f][^]*)?[ \t\r\n\f]*$/.test(query)) {
                return true;
            }
            const words = query
                .trim()
                .replace(/^only\s+/, "")
                .split(/\s+/);
            return words[0] === "print" || (words.length === 1 && words[0] === "all");
        })
    );
};

// The rules in these at-rules' blocks are used: @media's when it is for print (see isForPrint), and @supports' and
// @layer's, as the features docx/html reads are supported
const GROUPING_RULES: ReadonlySet<string> = new Set(["media", "supports", "layer"]);

/**
 * Reads the style rules of a style sheet, in order, with those in `@media` blocks for print, and in `@supports` and
 * `@layer` blocks. Other at-rules, such as `@import`, `@font-face` and `@page`, are left out, as are rules whose
 * selectors are empty and the HTML comment marks a style sheet in a `<style>` can have.
 *
 * A rule with nested rules gives one for each part of its own declarations: those before, between and after them.
 *
 * Where a layer is named first decides its importance, even without rules in it, so each `@layer` also gives a rule
 * without selectors for each of its layers.
 */
export const parseStyleSheet = (css: string): readonly StyleRule[] => rulesOf(withoutComments(css), []);

/** CSS's keywords that every property takes, and that can't be names */
export const CSS_WIDE_KEYWORD = /^(?:inherit|initial|unset|revert|revert-layer)$/i;

// An escape: a character's code in hex, with a space that ends it, a new line, which a string goes on after, or a character
export const ESCAPE = /\\(?:([0-9a-f]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|[\r\n\f])|([^]))/gi;

/**
 * Text with its CSS escapes read, such as `\5B8B\4F53` for the font 宋体 and `Segoe\ UI`. The code of no character is
 * U+FFFD: https://www.w3.org/TR/css-syntax-3/#consume-escaped-code-point
 */
export const readAllEscapes = (text: string): string =>
    text.replace(ESCAPE, (_, hex: string | undefined, newLine: string | undefined, character: string) => {
        if (hex === undefined) {
            return newLine === undefined ? character : "";
        }
        const code = Number.parseInt(hex, 16);
        return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? "\uFFFD" : String.fromCodePoint(code);
    });

/** Whether a layer's name is an identifier other than CSS's keywords. An escape in it stands for a character of it */
const isLayerName = (name: string): boolean =>
    /^(?:--|-?[a-z_\u0080-\uffff])[\w\u0080-\uffff-]*$/i.test(name.replace(/\\(?:[0-9a-f]{1,6}(?:\r\n|[ \t\r\n\f])?|[^\r\n\f])/gi, "x")) &&
    !CSS_WIDE_KEYWORD.test(readAllEscapes(name));

/** Text without CSS's white space around it, but with a space at its end that a backslash escapes */
const trimUnescaped = (text: string): string => {
    const started = text.replace(/^[ \t\r\n\f]+/, "");
    const trimmed = started.replace(/(?<![ \t\r\n\f])[ \t\r\n\f]+$/, "");
    const isEscaped = /(?<!\\)(?:\\\\)*\\$/.test(trimmed);
    return isEscaped ? started.slice(0, trimmed.length + 1) : trimmed;
};

/**
 * The layers an `@layer` names, such as `base, components.buttons`, in the layer it is in. There are none when it
 * isn't valid: one with a block has one name at most, and one without a block has at least one
 */
const layersOf = (names: string, parent: LayerPath, hasBlock: boolean): readonly LayerPath[] => {
    if (hasBlock && names === "") {
        return [[...parent, Symbol("layer")]];
    }
    const paths = splitTopLevel(names, ",").map((path) => splitTopLevel(trimUnescaped(path), "."));
    return paths.flat().every(isLayerName) && !(hasBlock && paths.length > 1) ? paths.map((path) => [...parent, ...path]) : [];
};

// How many blocks can be in each other, so a long chain of them can't run out of stack. Deeper ones are left out
const DEEPEST_BLOCK = 32;

/** The rules of a style sheet, or of the block of an at-rule or of a rule. The block of a rule has its own declarations */
const rulesOf = (css: string, layer: LayerPath, rule?: StyleRule, depth: number = 0): readonly StyleRule[] => {
    if (depth > DEEPEST_BLOCK) {
        return [];
    }
    const rules: StyleRule[] = [];
    // One at a time, as a call can't take the rules of a very long style sheet as its arguments
    const addRules = (added: readonly StyleRule[]): void => {
        for (const each of added) {
            // eslint-disable-next-line functional/immutable-data
            rules.push(each);
        }
    };
    let index = 0;
    let declarationsStart = 0;
    const addDeclarations = (end: number): void => {
        const declarations = rule ? parseDeclarations(css.slice(declarationsStart, end)) : [];
        if (rule && declarations.length > 0) {
            addRules([{ ...rule, layer, declarations }]);
        }
    };
    while (index < css.length) {
        const blockStart = indexOfTopLevel(css, index, "{;");
        // CSS's CDO and CDC tokens, which a style sheet in an old <style> has around it, separate what is either side
        const prelude = trimUnescaped(css.slice(index, blockStart).split("<!--").join(" ").split("-->").join(" "));
        const atRule = /^@([a-z-]+)(?![\w\u0080-\uffff\\-])[ \t\r\n\f]*([^]*)$/i.exec(prelude);
        const isLayer = atRule?.[1].toLowerCase() === "layer";
        const layers = isLayer ? layersOf(atRule[2], layer, css[blockStart] === "{") : [];
        for (const named of layers) {
            // eslint-disable-next-line functional/immutable-data
            rules.push({ layer: named, selectors: "", declarations: [] });
        }
        if (css[blockStart] !== "{" || (rule && /^--[^\s:]*\s*:/.test(prelude))) {
            // A declaration, a custom property's having a block in it or not, a statement at-rule, such as @import, or
            // what is left at the end
            index = indexOfTopLevel(css, blockStart, ";") + 1;
            continue;
        }
        const blockEnd = indexOfTopLevel(css, blockStart + 1, "}");
        const block = css.slice(blockStart + 1, blockEnd);
        addDeclarations(index);
        index = blockEnd + 1;
        declarationsStart = index;

        if (atRule) {
            const [, name, condition] = atRule;
            const isUsed = isLayer ? layers.length > 0 : name.toLowerCase() !== "media" || isForPrint(condition);
            if (GROUPING_RULES.has(name.toLowerCase()) && isUsed) {
                addRules(rulesOf(block, layers[0] ?? layer, rule, depth + 1));
            }
        } else if (prelude !== "") {
            addRules(rulesOf(block, layer, { layer, selectors: prelude, declarations: [], parent: rule }, depth + 1));
        }
    }
    addDeclarations(css.length);
    return rules;
};
