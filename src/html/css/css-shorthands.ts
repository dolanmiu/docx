/**
 * Turns CSS's shorthand properties, such as `margin` and `border`, into the properties they set, such as `margin-top`
 * and `border-left-color`, and its other names for properties, such as `page-break-before`, into the names docx/html
 * reads.
 *
 * @module
 */
import { parseColor } from "./css-color";
import { ESCAPE, splitTopLevel } from "./css-syntax";
import {
    type RelativeTo,
    isCssWideKeyword,
    isMathFunction,
    listOf,
    listStyleTypeOf,
    parseLength,
    parseNumber,
    wordsOf,
} from "./css-values";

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

// A length or a percentage in any of CSS's units, 0, or a function. A browser takes each of them, also those that docx/html
// can't read, such as `1vw` or `round(1.5px, 1px)`, but no function that only another browser had, such as `-moz-calc()`
const LENGTH_PERCENTAGE =
    /^(?:[+-]?(?:0*\.0+|0+)(?:e[+-]?\d+)?|[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?(?:%|r?(?:em|ex|ch|cap|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|px|cm|mm|q|in|pt|pc)|(?!-(?:moz|ms|o)-)[a-z-]+\([^]*\))$/i;

// The colours that docx/html can't read, but a browser takes: some of CSS's functions, and the colours of the system
const OTHER_COLOR =
    /^(?:(?:rgba?|hsla?|hwb|(?:ok)?(?:lab|lch)|color|color-mix|light-dark|contrast-color)\([^]*\)|accentcolor(?:text)?|(?:active|visited|link|canvas|field|gray|highlight|mark|selecteditem|button|menu|info|(?:inactive)?caption)text|canvas|field|highlight|mark|selecteditem|button(?:border|face|highlight|shadow)|(?:in)?active(?:border|caption)|appworkspace|background|infobackground|menu|scrollbar|threed(?:face|highlight|(?:dark|light)?shadow)|window(?:frame)?)$/i;

/** Whether a word is a colour, which docx/html can read or not */
const isColor = (word: string): boolean => parseColor(word) !== undefined || OTHER_COLOR.test(word);

/**
 * The word of each kind, such as a colour, in any order, or undefined when a word is of no kind, or more than one is of
 * the same kind
 */
const oneOfEach = (
    words: readonly string[],
    kinds: readonly ((word: string) => boolean)[],
): readonly (string | undefined)[] | undefined => {
    const found = words.map((word) => kinds.findIndex((isOfKind) => isOfKind(word)));
    return found.includes(-1) || new Set(found).size < found.length
        ? undefined
        : kinds.map((_, kind) => words.find((_word, index) => found[index] === kind));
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

/** Whether a word is a value that the property of a side, such as `margin-top` or `border-left-color`, can have */
const isSideValue = ([property, word]: PropertyValue): boolean => {
    const keyword = word.toLowerCase();
    if (property.startsWith("margin")) {
        return keyword === "auto" || LENGTH_PERCENTAGE.test(word);
    }
    if (property.endsWith("-style")) {
        return BORDER_STYLES.has(keyword);
    }
    if (property.endsWith("-color")) {
        return isColor(word);
    }
    // Neither a padding nor a border's width can be negative
    const isLength = LENGTH_PERCENTAGE.test(word) && !(parseFloat(word) < 0);
    return property.startsWith("padding") ? isLength : BORDER_WIDTHS.has(keyword) || (isLength && !word.endsWith("%"));
};

const fourSides = (property: (side: string) => string, value: string): readonly PropertyValue[] | undefined => {
    const sides = sidesOf(wordsOf(value))?.map((sideValue, index): PropertyValue => [property(SIDES[index]), sideValue]);
    return sides?.every(isSideValue) ? sides : undefined;
};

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

const twoSides = (first: string, second: string, value: string): readonly PropertyValue[] | undefined => {
    const sides = twoValues(first, second, value);
    return sides?.every(isSideValue) ? sides : undefined;
};

const FONT_STYLES: ReadonlySet<string> = new Set(["italic", "oblique", "normal"]);
const FONT_VARIANTS: ReadonlySet<string> = new Set(["small-caps"]);
const FONT_WEIGHTS: ReadonlySet<string> = new Set(["bold", "bolder", "lighter"]);
const FONT_STRETCH = /^(?:(?:ultra|extra|semi)-)?(?:condensed|expanded)$/;
const ANGLE = /^[+-]?[\d.]+(?:e[+-]?\d+)?(?:deg|grad|rad|turn)$/i;
const ANGLE_IN_FUNCTION = /\d(?:deg|g?rad|turn)\b|\ba(?:cos|sin|tan2?)\(/i;
// A name in a font's family, which doesn't start with a digit
const FONT_NAME = /^-*[a-z_\u0080-\uffff][\w\u0080-\uffff-]*$/i;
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

/** Whether a word is a font's weight: a keyword, or a number from 1 to 1000 */
const isFontWeight = (word: string): boolean => {
    const weight = parseNumber(word) ?? 0;
    return FONT_WEIGHTS.has(word) || (weight >= 1 && weight <= 1000);
};

/** Whether a word is an angle: a number of one of its units, or a function of angles, such as `calc(5deg + 5deg)` */
const isAngle = (word: string): boolean => ANGLE.test(word) || (LENGTH_PERCENTAGE.test(word) && ANGLE_IN_FUNCTION.test(word));

/** Whether a value is a font's family: a string, or one or more names */
const isFontFamily = (value: string): boolean => {
    // An escape is a letter of its name, with the space that can end it, as in `\31 23`, which is `123`
    const words = wordsOf(value.replace(ESCAPE, "x"));
    const isString = words.length === 1 && /^["']/.test(value);
    return isString || (words.length > 0 && !isCssWideKeyword(value) && words.every((word) => FONT_NAME.test(word)));
};

/** Whether a word is a line height: `normal`, or a number, a length or a percentage that isn't negative */
const isLineHeight = (word: string): boolean =>
    word.toLowerCase() === "normal" || ((parseNumber(word) !== undefined || LENGTH_PERCENTAGE.test(word)) && !(parseFloat(word) < 0));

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
    // An `oblique` can have an angle after it, which is a word of its own, and can be a function, as a size can
    const isObliqueAngle = (word: string, index: number): boolean =>
        index > 0 && words[index - 1].toLowerCase() === "oblique" && isAngle(word);
    const sizeIndex = words.findIndex((word, index) => {
        const [fontSize] = splitTopLevel(word, "/");
        // A number, such as `calc(300 + 400)`, is a weight, except 0
        return (
            FONT_SIZES.has(fontSize.toLowerCase()) ||
            (LENGTH_PERCENTAGE.test(fontSize) && !parseNumber(fontSize) && !isObliqueAngle(word, index))
        );
    });
    if (sizeIndex === -1 || sizeIndex === words.length - 1) {
        return undefined;
    }
    const before = words
        .slice(0, sizeIndex)
        .filter((word, index) => !isObliqueAngle(word, index))
        .map((word) => word.toLowerCase());
    const [size, lineHeight = "normal"] = splitTopLevel(words[sizeIndex], "/");
    const family = words.slice(sizeIndex + 1).join(" ");
    // Each of the four can also be `normal`
    const parts = oneOfEach(
        before.filter((word) => word !== "normal"),
        [(word) => FONT_STYLES.has(word), (word) => FONT_VARIANTS.has(word), isFontWeight, (word) => FONT_STRETCH.test(word)],
    );
    if (!parts || parseFloat(size) < 0 || !isLineHeight(lineHeight) || !listOf(family).every(isFontFamily)) {
        return undefined;
    }
    const [style = "normal", variant = "normal", weight = "normal"] = parts;
    return [
        ["font-style", style],
        ["font-variant-caps", variant],
        ["font-weight", weight],
        ["font-size", size],
        ["line-height", lineHeight],
        ["font-family", family],
    ];
};

// What a `background` can have besides an image, a colour and lengths: its position, size, repeats, attachment and boxes
const BACKGROUND_KEYWORD =
    /^(?:none|left|right|top|bottom|center|auto|cover|contain|(?:no-)?repeat|repeat-[xy]|space|round|scroll|fixed|local|(?:border|padding|content)-box|text)$/i;

/**
 * The colour of a `background`, which is the only part of it a paragraph, a run or a cell can have. It is transparent for
 * one without a colour, and undefined for one that isn't valid
 */
const background = (value: string): readonly PropertyValue[] | undefined => {
    const colors = listOf(value).map((layer) =>
        wordsOf(layer)
            // A size comes after a position and a slash, such as `center/cover`
            .flatMap((word) => splitTopLevel(word, "/"))
            .filter((word) => word !== "" && (isColor(word) || !(BACKGROUND_KEYWORD.test(word) || LENGTH_PERCENTAGE.test(word)))),
    );
    // Only the last layer, after the last comma, can have a colour
    const last = colors[colors.length - 1];
    const [color = "transparent"] = last;
    return last.length > 1 || colors.flat().length > last.length || !isColor(color) ? undefined : [["background-color", color]];
};

const DECORATION_LINES: ReadonlySet<string> = new Set(["underline", "overline", "line-through", "blink", "none"]);
const DECORATION_STYLES: ReadonlySet<string> = new Set(["solid", "double", "dotted", "dashed", "wavy"]);

/** The lines of a `text-decoration-line`, or undefined for a value that isn't one */
export const decorationLinesOf = (value: string): readonly string[] | undefined => {
    const words = wordsOf(value.toLowerCase());
    const isValid =
        words.every((word) => DECORATION_LINES.has(word)) &&
        new Set(words).size === words.length &&
        (words.length <= 1 || !words.includes("none"));
    return isValid ? words : undefined;
};

/** The line, style and colour of a `text-decoration`, such as `underline wavy 2px red`, in any order, without its thickness */
const textDecoration = (value: string): readonly PropertyValue[] | undefined => {
    const words = wordsOf(value);
    const isLine = (word: string): boolean => DECORATION_LINES.has(word.toLowerCase());
    const lines = words.filter(isLine).join(" ");
    const others = oneOfEach(
        words.filter((word) => !isLine(word)),
        [
            (word) => DECORATION_STYLES.has(word.toLowerCase()),
            isColor,
            (word) => /^(?:auto|from-font)$/i.test(word) || LENGTH_PERCENTAGE.test(word),
        ],
    );
    if (!others || !decorationLinesOf(lines)) {
        return undefined;
    }
    const [style = "solid", color = "currentcolor"] = others;
    return [
        ["text-decoration-line", lines || "none"],
        ["text-decoration-style", style],
        // What docx/html can't read stays, so that an earlier declaration's colour is used instead
        ["text-decoration-color", color],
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
const listStyle = (value: string): readonly PropertyValue[] | undefined => {
    const words = wordsOf(value).filter((word) => !/^(?:inside|outside|url\(.*\))$/i.test(word));
    const types = words.filter((word) => word.toLowerCase() !== "none");
    // `none` can stand for the image, but two marker types make the shorthand invalid.
    return types.filter((word) => listStyleTypeOf(word) !== undefined).length > 1
        ? undefined
        : [["list-style-type", types[0] ?? words[0] ?? "disc"]];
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
        const valid = ["0", "none", "currentcolor", "normal", "medium serif"].map((text) => expandShorthand(property, text));
        return valid.find((expanded) => expanded !== undefined)!.map(([longhand]) => [longhand, keyword]);
    }
    switch (property) {
        case "margin":
        case "padding":
            return fourSides((side) => `${property}-${side}`, value);
        case "margin-inline":
        case "padding-inline":
            return twoSides(`${property.split("-")[0]}-left`, `${property.split("-")[0]}-right`, value);
        case "margin-block":
        case "padding-block":
            return twoSides(`${property.split("-")[0]}-top`, `${property.split("-")[0]}-bottom`, value);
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
                return twoSides(
                    `border-${axis === "inline" ? "left" : "top"}-${part}`,
                    `border-${axis === "inline" ? "right" : "bottom"}-${part}`,
                    value,
                );
            }
            return [[property, value]];
        }
    }
};
