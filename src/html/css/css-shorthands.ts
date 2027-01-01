/**
 * Turns CSS's shorthand properties, such as `margin` and `border`, into the properties they set, such as `margin-top`
 * and `border-left-color`, and its other names for properties, such as `page-break-before`, into the names docx/html
 * reads.
 *
 * @module
 */
import { parseColor } from "./css-color";
import { splitTopLevel } from "./css-syntax";
import { type RelativeTo, isCssWideKeyword, isMathFunction, listOf, parseLength, wordsOf } from "./css-values";

/** A property and its value */
export type PropertyValue = readonly [property: string, value: string];

const SIDES = ["top", "right", "bottom", "left"] as const;

/** The four sides' values from one to four values, as `margin` and `padding` give them */
const sidesOf = (values: readonly string[]): readonly string[] | undefined => {
    switch (values.length) {
        case 1:
            return [values[0], values[0], values[0], values[0]];
        case 2:
            return [values[0], values[1], values[0], values[1]];
        case 3:
            return [values[0], values[1], values[2], values[1]];
        case 4:
            return values;
        default:
            return undefined;
    }
};

const BORDER_STYLES: ReadonlySet<string> = new Set([
    "none",
    "hidden",
    "dotted",
    "dashed",
    "solid",
    "double",
    "groove",
    "ridge",
    "inset",
    "outset",
]);

const BORDER_WIDTHS: ReadonlySet<string> = new Set(["thin", "medium", "thick"]);

// Whether a math function is a length, such as `max(1px, 0.1em)`, doesn't depend on what its lengths are relative to
const ANY_SIZES: RelativeTo = { fontSize: 12, rootFontSize: 12 };

/**
 * Whether a word is a border's width: a keyword, or a length in any unit, such as `1px` or `0.25em`, but not a percentage
 * or a negative length. A `calc()`, or another math function, that comes to a negative length is one, as CSS takes it as
 * zero rather than leaving the border out: https://www.w3.org/TR/css-values-4/#calc-range
 */
const isBorderWidth = (word: string): boolean => {
    const length = parseLength(word, ANY_SIZES);
    return (
        BORDER_WIDTHS.has(word.toLowerCase()) ||
        (length !== undefined && length.unit !== "%" && (length.value >= 0 || isMathFunction(word)))
    );
};

/** A border's width, style and colour, from a `border` value, such as `1px solid red`, in any order */
const borderParts = (value: string): readonly [width: string, style: string, color: string] | undefined => {
    const words = wordsOf(value);
    const width = words.filter(isBorderWidth);
    const style = words.filter((word) => BORDER_STYLES.has(word.toLowerCase()));
    const color = words.filter((word) => !isBorderWidth(word) && !BORDER_STYLES.has(word.toLowerCase()));
    // What a border leaves out is its initial value: medium, none, and the text's colour
    return words.length === 0 || width.length > 1 || style.length > 1 || color.length > 1 || (color.length === 1 && !parseColor(color[0]))
        ? undefined
        : [width[0] ?? "medium", style[0] ?? "none", color[0] ?? "currentcolor"];
};

const border = (sides: readonly string[], value: string): readonly PropertyValue[] | undefined => {
    const parts = borderParts(value);
    return (
        parts &&
        sides.flatMap((side): readonly PropertyValue[] => [
            [`border-${side}-width`, parts[0]],
            [`border-${side}-style`, parts[1]],
            [`border-${side}-color`, parts[2]],
        ])
    );
};

const fourSides = (property: (side: string) => string, value: string): readonly PropertyValue[] | undefined =>
    sidesOf(wordsOf(value))?.map((sideValue, index) => [property(SIDES[index]), sideValue]);

const twoValues = (first: string, second: string, value: string): readonly PropertyValue[] | undefined => {
    const words = wordsOf(value);
    if (words.length === 0 || words.length > 2) {
        return undefined;
    }
    const [start, end = start] = words;
    return [
        [first, start],
        [second, end],
    ];
};

const FONT_STYLES: ReadonlySet<string> = new Set(["italic", "oblique", "normal"]);
const FONT_VARIANTS: ReadonlySet<string> = new Set(["small-caps"]);
const FONT_WEIGHTS: ReadonlySet<string> = new Set(["bold", "bolder", "lighter"]);
const FONT_SIZES: ReadonlySet<string> = new Set([
    "xx-small",
    "x-small",
    "small",
    "medium",
    "large",
    "x-large",
    "xx-large",
    "xxx-large",
    "smaller",
    "larger",
]);

/**
 * The properties `font` sets: its style, variant, weight and stretch, in any order, then its size, with a line height
 * after a slash, and its families. A system font, such as `caption`, is left out, as its size and family can't be
 * known.
 */
const font = (value: string): readonly PropertyValue[] | undefined => {
    // A slash in brackets, as in `calc(12pt / 2)`, divides, rather than coming before the line height
    const words = wordsOf(
        splitTopLevel(value, "/")
            .map((part) => part.trim())
            .join("/"),
    );
    const sizeIndex = words.findIndex((word) => {
        const [fontSize] = splitTopLevel(word, "/");
        return FONT_SIZES.has(fontSize.toLowerCase()) || parseLength(fontSize, { ...ANY_SIZES, percentOf: 12 });
    });
    if (sizeIndex === -1 || sizeIndex === words.length - 1) {
        return undefined;
    }
    const before = words.slice(0, sizeIndex).map((word) => word.toLowerCase());
    const [size, lineHeight] = splitTopLevel(words[sizeIndex], "/");
    const style = before.find((word) => FONT_STYLES.has(word) && word !== "normal");
    const variant = before.find((word) => FONT_VARIANTS.has(word));
    const weight = before.find((word) => FONT_WEIGHTS.has(word) || /^\d+$/.test(word));
    return [
        ["font-style", style ?? "normal"],
        ["font-variant-caps", variant ?? "normal"],
        ["font-weight", weight ?? "normal"],
        ["font-size", size],
        ["line-height", lineHeight ?? "normal"],
        ["font-family", words.slice(sizeIndex + 1).join(" ")],
    ];
};

/** The colour of a `background`, which is the only part of it a paragraph, a run or a cell can have */
const background = (value: string): readonly PropertyValue[] => {
    // The colour is its last layer's, after the last comma
    const layers = listOf(value);
    return [["background-color", wordsOf(layers[layers.length - 1]).find((word) => parseColor(word)) ?? "transparent"]];
};

const DECORATION_LINES: ReadonlySet<string> = new Set(["underline", "overline", "line-through", "blink", "none"]);
const DECORATION_STYLES: ReadonlySet<string> = new Set(["solid", "double", "dotted", "dashed", "wavy"]);

// The thickness of a `text-decoration`: a keyword, 0, a length or a percentage in any of CSS's units, such as `1vw`, or a
// function that works one out
const DECORATION_THICKNESS =
    /^(?:auto|from-font|[+-]?(?:0*\.0+|0+)(?:e[+-]?\d+)?|[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?(?:%|r?(?:em|ex|ch|cap|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|px|cm|mm|q|in|pt|pc)|(?:calc|min|max|clamp)\([^]*\))$/i;

/** The line, style and colour of a `text-decoration`, such as `underline wavy 2px red`, in any order, without its thickness */
const textDecoration = (value: string): readonly PropertyValue[] => {
    const words = wordsOf(value);
    const lines = words.filter((word) => DECORATION_LINES.has(word.toLowerCase()));
    const style = words.find((word) => DECORATION_STYLES.has(word.toLowerCase()));
    const colors = words.filter(
        (word) =>
            !DECORATION_LINES.has(word.toLowerCase()) && !DECORATION_STYLES.has(word.toLowerCase()) && !DECORATION_THICKNESS.test(word),
    );
    return [
        ["text-decoration-line", lines.length === 0 ? "none" : lines.join(" ")],
        ["text-decoration-style", style ?? "solid"],
        // What docx/html can't read stays, so that an earlier declaration's colour is used instead
        ["text-decoration-color", colors.length === 0 ? "currentcolor" : colors.join(" ")],
    ];
};

// What `white-space`'s own keywords do with spaces and new lines, as `white-space-collapse` has it
const WHITE_SPACES: ReadonlyMap<string, string> = new Map([
    ["normal", "collapse"],
    ["pre", "preserve"],
    ["pre-wrap", "preserve"],
    ["pre-line", "preserve-breaks"],
]);
const WHITE_SPACE_COLLAPSES: ReadonlySet<string> = new Set(["collapse", "preserve", "preserve-breaks", "break-spaces"]);
const TEXT_WRAP_MODES: ReadonlySet<string> = new Set(["wrap", "nowrap"]);

/**
 * What a `white-space` does with spaces and new lines: one of its own keywords, such as `pre-wrap`, or a
 * `white-space-collapse`, a `text-wrap-mode` or both, in any order, such as `preserve nowrap`. Whether the text wraps is
 * left out, as Word's always does
 */
const whiteSpace = (value: string): readonly PropertyValue[] | undefined => {
    const words = wordsOf(value.toLowerCase());
    const keyword = words.length === 1 ? WHITE_SPACES.get(words[0]) : undefined;
    if (keyword) {
        return [["white-space-collapse", keyword]];
    }
    const collapses = words.filter((word) => WHITE_SPACE_COLLAPSES.has(word));
    const modes = words.filter((word) => TEXT_WRAP_MODES.has(word));
    return collapses.length > 1 || modes.length > 1 || collapses.length + modes.length !== words.length
        ? undefined
        : [["white-space-collapse", collapses[0] ?? "collapse"]];
};

/** The type of a `list-style`, such as `square inside`, whose other parts docx/html leaves out. It is `disc` for one without */
const listStyle = (value: string): readonly PropertyValue[] => {
    const words = wordsOf(value).filter((word) => !/^(?:inside|outside|url\(.*\))$/i.test(word));
    return [["list-style-type", words.find((word) => word.toLowerCase() !== "none") ?? words[0] ?? "disc"]];
};

// The values of the page-break properties, as the break properties have them
const PAGE_BREAKS: Readonly<Record<string, string>> = { always: "page", left: "page", right: "page", avoid: "avoid", auto: "auto" };

/**
 * The properties a shorthand sets, or another name for a property sets, a property as it is, and undefined for a
 * shorthand whose value isn't valid, which is left out, as a browser leaves it out. Logical properties, such as
 * `margin-inline-start`, are the physical ones of left-to-right text. A CSS-wide keyword, such as `inherit`, is the
 * value of each property a shorthand sets.
 */
export const expandShorthand = (property: string, value: string): readonly PropertyValue[] | undefined => {
    if (isCssWideKeyword(value)) {
        // A keyword such as `inherit` is the value of each property the shorthand sets, which a value of it sets too
        const keyword = value.trim();
        const valid = property === "font" ? "medium serif" : property === "white-space" ? "normal" : "medium";
        return expandShorthand(property, valid)!.map(([longhand]) => [longhand, keyword]);
    }
    switch (property) {
        case "margin":
        case "padding":
            return fourSides((side) => `${property}-${side}`, value);
        case "margin-inline":
        case "padding-inline":
            return twoValues(`${property.split("-")[0]}-left`, `${property.split("-")[0]}-right`, value);
        case "margin-block":
        case "padding-block":
            return twoValues(`${property.split("-")[0]}-top`, `${property.split("-")[0]}-bottom`, value);
        case "overflow":
            return twoValues("overflow-x", "overflow-y", value);
        case "border":
            return border(SIDES, value);
        case "border-top":
        case "border-right":
        case "border-bottom":
        case "border-left":
            return border([property.slice("border-".length)], value);
        case "border-inline":
            return border(["left", "right"], value);
        case "border-block":
            return border(["top", "bottom"], value);
        case "border-inline-start":
            return border(["left"], value);
        case "border-inline-end":
            return border(["right"], value);
        case "border-block-start":
            return border(["top"], value);
        case "border-block-end":
            return border(["bottom"], value);
        case "border-width":
        case "border-style":
        case "border-color":
            return fourSides((side) => `border-${side}-${property.slice("border-".length)}`, value);
        case "font":
            return font(value);
        case "font-variant":
            return [["font-variant-caps", wordsOf(value).some((word) => /^(?:all-)?small-caps$/i.test(word)) ? "small-caps" : "normal"]];
        case "background":
            return background(value);
        case "text-decoration":
            return textDecoration(value);
        case "white-space":
            return whiteSpace(value);
        case "list-style":
            return listStyle(value);
        case "page-break-before":
        case "page-break-after":
        case "page-break-inside":
            return [[property.replace("page-", ""), PAGE_BREAKS[value.trim().toLowerCase()] ?? value]];
        default: {
            const logical = /^(margin|padding|border)-(inline|block)-(start|end)(-width|-style|-color)?$/.exec(property);
            if (logical) {
                const [, box, axis, edge, part = ""] = logical;
                return [
                    [
                        `${box}-${axis === "inline" ? (edge === "start" ? "left" : "right") : edge === "start" ? "top" : "bottom"}${part}`,
                        value,
                    ],
                ];
            }
            const borders = /^border-(inline|block)-(width|style|color)$/.exec(property);
            if (borders) {
                const [, axis, part] = borders;
                return twoValues(
                    `border-${axis === "inline" ? "left" : "top"}-${part}`,
                    `border-${axis === "inline" ? "right" : "bottom"}-${part}`,
                    value,
                );
            }
            return [[property, value]];
        }
    }
};
