/**
 * Works out an element's style from its cascaded values and its parent's style: each property that docx/html reads,
 * with relative lengths, such as `em`, in points, and inherited properties from the parent.
 *
 * A value a property doesn't take is passed over for the next most important one, as a browser leaves out declarations
 * it can't read, so `color: nonsense; color: red` is red.
 *
 * Formatting that comes from nothing in the HTML is left undefined, so that the Word document's styles decide it:
 * only what the HTML says, such as a colour or a font size, is written as direct formatting.
 *
 * @module
 */
import type { CascadedStyle } from "./css-cascade";
import { parseColor, toHex } from "./css-color";
import { isCssWideKeyword, listOf, parseLength, parseNumber, toPoints, unquote, wordsOf } from "./css-values";

/** A side of a box's border */
export type BorderSide = {
    /** The border's CSS style, such as `solid` or `double` */
    readonly style: string;
    /** The border's width, in points */
    readonly width: number;
    /** The border's colour, six hex digits */
    readonly color: string;
};

/** A length that is in points, or a percentage of what the property is relative to */
export type Size = { readonly points: number } | { readonly percent: number };

/** A line of text decoration, such as an underline: its CSS style, such as `wavy`, and its colour, if it has one */
export type Decoration = { readonly style: string; readonly color?: string };

/** The text decorations an element's text has, its own and those of the elements it is in */
export type Decorations = {
    readonly underline?: Decoration;
    readonly lineThrough?: Decoration;
    readonly overline?: Decoration;
};

/** An element's style, as docx/html reads it */
export type ComputedStyle = {
    // Inherited
    readonly color?: string;
    readonly fontFamily?: string;
    /** The font size the HTML gives the element's text, in points */
    readonly fontSize?: number;
    /** The font size relative lengths are relative to: the font size, or the default 12 points (16 pixels) */
    readonly baseFontSize: number;
    /** The root element's font size, which `rem`s are relative to */
    readonly rootFontSize: number;
    readonly fontWeight: number;
    /** True or false when the HTML makes the text bold or not, and undefined when it says nothing */
    readonly bold?: boolean;
    readonly italic?: boolean;
    readonly smallCaps?: boolean;
    readonly textTransform?: "uppercase" | "lowercase" | "capitalize" | "none";
    /** Extra space between letters, in points */
    readonly letterSpacing?: number;
    /**
     * The height of lines: a multiple of the font size, from a number; a number of Word's lines, from a percentage,
     * as Word writes its line spacing in HTML and reads it back; or a length in points
     */
    readonly lineHeight?: { readonly multiple: number } | { readonly lines: number } | { readonly points: number };
    /** How tables in it are aligned, by `align` or `<center>`, which align blocks as well as text, unlike `text-align` */
    readonly blockAlign?: "left" | "center" | "right";
    readonly textAlign?: "left" | "right" | "center" | "justify" | "start" | "end";
    /** The first line's indent, in points */
    readonly textIndent?: number;
    readonly whiteSpaceCollapse: "collapse" | "preserve" | "preserve-breaks" | "break-spaces";
    readonly direction?: "ltr" | "rtl";
    readonly listStyleType?: string;
    /** The side of its table a caption is on */
    readonly captionSide?: "top" | "bottom";
    readonly hidden: boolean;
    /** The text's language, from the `lang` attribute */
    readonly language?: string;
    /** Whether a table's borders are collapsed, so its rows and row groups can have borders */
    readonly bordersCollapse: boolean;
    readonly decorations: Decorations;
    readonly customProperties: ReadonlyMap<string, string>;
    // Not inherited
    readonly display: string;
    /**
     * The flex or grid container whose items the element's children are: its own display, or the container around
     * it when its display is `contents`.
     */
    readonly itemContainer?: "flex" | "grid" | "inline-flex" | "inline-grid";
    /**
     * The direction of the block that the element's children are in: its own, or that of the block around it when it is
     * inline or its display is `contents`.
     */
    readonly blockDirection?: "ltr" | "rtl";
    /**
     * Whether the margins of the blocks in it stay inside it, as in a flex container or with `overflow: hidden`, rather
     * than join its own: https://www.w3.org/TR/CSS2/box.html#collapsing-margins
     */
    readonly containsMargins: boolean;
    /** Its `overflow-x` and `overflow-y`, and its columns, as the elements in it can inherit them */
    readonly overflow: { readonly x: string; readonly y: string };
    readonly columns: Readonly<Record<string, string | undefined>>;
    readonly margin: {
        readonly top?: number | "auto";
        readonly right?: number | "auto";
        readonly bottom?: number | "auto";
        readonly left?: number | "auto";
    };
    readonly padding: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
    /** Whether it is given a left or right padding, even of 0, as a table's cells have Word's own margins there without one */
    readonly hasSidePadding: boolean;
    readonly border: {
        readonly top?: BorderSide;
        readonly right?: BorderSide;
        readonly bottom?: BorderSide;
        readonly left?: BorderSide;
    };
    /** The sides whose border is `hidden`, which takes away the borders it meets in a table whose borders are collapsed */
    readonly hiddenBorders: readonly Side[];
    /** The colours of its borders, even of those it doesn't have, as the elements in it can inherit them */
    readonly borderColor: Readonly<Record<Side, string>>;
    /** The background colour, six hex digits, or undefined when the background is transparent */
    readonly backgroundColor?: string;
    readonly width?: Size;
    readonly height?: Size;
    readonly maxWidth?: Size;
    readonly maxHeight?: Size;
    readonly minWidth?: Size;
    readonly minHeight?: Size;
    readonly verticalAlign?: "super" | "sub" | "top" | "middle" | "bottom" | { readonly raise: number };
    readonly float?: "left" | "right";
    readonly position?: "absolute" | "fixed";
    readonly breakBefore?: "page" | "column";
    readonly breakAfter?: "page" | "column";
    readonly breakInside?: "avoid";
    readonly tableLayout?: "fixed";
    /** The id of the Word style that the `styleMap` option gives the element */
    readonly wordStyle?: string;
};

/**
 * The property that the `styleMap` option's selectors give the elements they match, with the id of a Word style. It
 * can't be a property of CSS's, or a custom property, which is inherited
 */
export const WORD_STYLE = "-docx-word-style";

/**
 * The `text-align` that the user agent's style sheet gives a `<th>`: the center, unless the text of the row it is in is
 * aligned, which it inherits: https://html.spec.whatwg.org/multipage/rendering.html#tables-2. It can't be a value of CSS's
 */
const UNALIGNED_CENTER = "-docx-center";

/** The default font size, 16 pixels, which is what relative sizes in HTML are relative to unless the HTML says */
export const DEFAULT_FONT_SIZE = 12;

/** The largest font size, 10,000 pixels, as in browsers, so `em`s in elements in each other can't grow without end */
const LARGEST_FONT_SIZE = 7500;

/** The style of the root of a document, which every element's is worked out from */
export const ROOT_STYLE: ComputedStyle = {
    baseFontSize: DEFAULT_FONT_SIZE,
    rootFontSize: DEFAULT_FONT_SIZE,
    fontWeight: 400,
    whiteSpaceCollapse: "collapse",
    hidden: false,
    bordersCollapse: false,
    decorations: {},
    customProperties: new Map(),
    display: "block",
    containsMargins: false,
    overflow: { x: "visible", y: "visible" },
    columns: {},
    margin: {},
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
    hasSidePadding: false,
    borderColor: { top: "currentcolor", right: "currentcolor", bottom: "currentcolor", left: "currentcolor" },
    border: {},
    hiddenBorders: [],
};

// The sizes of the font size keywords, in points
const FONT_SIZE_KEYWORDS: ReadonlyMap<string, number> = new Map([
    ["xx-small", 6.75],
    ["x-small", 7.5],
    ["small", 9.75],
    ["medium", 12],
    ["large", 13.5],
    ["x-large", 18],
    ["xx-large", 24],
    ["xxx-large", 36],
]);

// Fonts for CSS's generic families, which every computer with Word has. Families that are a system's own, such as
// system-ui, have none, and the next family is used
const GENERIC_FAMILIES: ReadonlyMap<string, string | undefined> = new Map([
    ["serif", "Times New Roman"],
    ["sans-serif", "Arial"],
    ["monospace", "Courier New"],
    ["ui-monospace", "Courier New"],
    ["cursive", "Comic Sans MS"],
    ["fantasy", "Impact"],
    ["system-ui", undefined],
    ["ui-serif", undefined],
    ["ui-sans-serif", undefined],
    ["ui-rounded", undefined],
    ["math", undefined],
    ["emoji", undefined],
    ["fangsong", undefined],
    ["-apple-system", undefined],
    ["blinkmacsystemfont", undefined],
]);

// Border widths' keywords, in points
const BORDER_WIDTHS: Readonly<Record<string, number>> = { thin: 0.75, medium: 2.25, thick: 3.75 };

// `oblique` and its angle, such as `oblique 14deg`
const OBLIQUE_ANGLE = /^oblique\s+([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)$/i;
const DEGREES: Readonly<Record<string, number>> = { deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 };

/** The values of `display` whose elements' margins can join those of the blocks in them */
const JOINS_MARGINS: ReadonlySet<string> = new Set(["block", "list-item", "inline", "contents"]);

/** Whether an element is a block in a line of text */
export const isInlineBlock = (display: string): boolean => /^inline-(?:block|flex|grid|table)$/.test(display);

/** A side of a box */
const SIDES = ["top", "right", "bottom", "left"] as const;
type Side = (typeof SIDES)[number];

/** The value a property has in its first cascaded value that `read` reads, `inherit` for the parent's, or the default */
const valueOf = <T>(
    cascaded: CascadedStyle,
    property: string,
    read: (value: string) => T | undefined,
    { inherited, initial, inherits }: { readonly inherited: T; readonly initial: T; readonly inherits: boolean },
): T => {
    for (const value of cascaded.values.get(property) ?? []) {
        if (isCssWideKeyword(value)) {
            const keyword = value.trim().toLowerCase();
            return keyword === "inherit" || (keyword === "unset" && inherits) ? inherited : initial;
        }
        const parsed = read(value);
        if (parsed !== undefined) {
            return parsed;
        }
    }
    return inherits ? inherited : initial;
};

const keywordOf =
    <T extends string>(...keywords: readonly T[]): ((value: string) => T | undefined) =>
    (value: string): T | undefined => {
        const keyword = value.trim().toLowerCase();
        return keywords.find((candidate) => candidate === keyword);
    };

const TEXT_ALIGN = keywordOf("left", "right", "center", "justify", "start", "end");

/** A border's style, or undefined for what isn't one */
export const borderStyleOf = keywordOf("none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset");

/** The lines of a `text-decoration-line`, or undefined for a value that isn't one */
const decorationLinesOf = (value: string): readonly string[] | undefined => {
    const words = wordsOf(value.toLowerCase());
    const isValid =
        words.every((word) => ["underline", "line-through", "overline", "none", "blink"].includes(word)) &&
        new Set(words).size === words.length &&
        (words.length === 1 || !words.includes("none"));
    return isValid ? words : undefined;
};

/**
 * Whether CSS takes off the underline that a browser gives a link, by a `text-decoration` without one, such as `none` or
 * another line, or by `initial`, `unset` or `inherit`, but not by `revert`, which is the browser's own style
 */
export const removesUnderline = ({ values }: CascadedStyle, parent: ComputedStyle): boolean => {
    const line = values.get("text-decoration-line")?.find((value) => isCssWideKeyword(value) || decorationLinesOf(value) !== undefined);
    const keepsUnderline =
        line === undefined ||
        /\b(?:underline|revert)\b/i.test(line) ||
        (/\binherit\b/i.test(line) && parent.decorations.underline !== undefined);
    return !keepsUnderline;
};

/**
 * A `font-style`. `oblique` can have an angle after it, from -90 to 90 degrees, which Word's italics can't: text at any
 * angle but 0 is italic
 */
const fontStyleOf = (value: string): "italic" | "oblique" | "normal" | undefined => {
    const angle = OBLIQUE_ANGLE.exec(value.trim());
    if (!angle) {
        return keywordOf("italic", "oblique", "normal")(value);
    }
    const degrees = Number(angle[1]) * DEGREES[angle[2].toLowerCase()];
    return Math.abs(degrees) > 90 ? undefined : degrees === 0 ? "normal" : "oblique";
};

/**
 * A colour's hex digits, blended over white when it is partly transparent, "transparent" when it is all transparent,
 * and the text's colour for `currentcolor`, or what's given instead for that keyword on its own
 */
const colorOf = (value: string, currentColor: string | undefined, keyword = currentColor): string | undefined => {
    const color = parseColor(value, currentColor);
    return color === "currentcolor" ? keyword : color && (toHex(color) ?? "transparent");
};

/** The first family of a `font-family` that Word can have, or a font for its generic family */
const fontFamilyOf = (value: string): string | undefined => {
    for (const family of listOf(value)) {
        const isString = /^["']/.test(family);
        const text = unquote(family);
        // The words of a name without quotes have one space between them: https://www.w3.org/TR/css-fonts-4/#family-name-syntax
        const name = isString ? text : text.replace(/[ \t\r\n\f]+/g, " ");
        const generic = isString ? "" : name.toLowerCase();
        if (GENERIC_FAMILIES.has(generic)) {
            const font = GENERIC_FAMILIES.get(generic);
            if (font) {
                return font;
            }
        } else if (name !== "") {
            return name;
        }
    }
    return undefined;
};

/** A font weight from 1 to 1000, of a number or keyword, with `bolder` and `lighter` relative to the parent's */
const fontWeightOf = (value: string, parent: number): number | undefined => {
    const keyword = value.trim().toLowerCase();
    switch (keyword) {
        case "normal":
            return 400;
        case "bold":
            return 700;
        case "bolder":
            return parent < 350 ? 400 : parent < 550 ? 700 : 900;
        case "lighter":
            return parent < 550 ? 100 : parent < 750 ? 400 : 700;
        default: {
            const weight = parseNumber(keyword);
            return weight !== undefined && weight >= 1 && weight <= 1000 ? weight : undefined;
        }
    }
};

/** A length, with `em`s of the font size, in points, or undefined for a percentage, which has nothing to be of */
const pointsOf = (value: string, fontSize: number, rootFontSize: number): number | undefined => {
    const length = parseLength(value, { fontSize, rootFontSize });
    return length && toPoints(length, fontSize, rootFontSize);
};

const sizeOf =
    (fontSize: number, rootFontSize: number, keywords: readonly string[]): ((value: string) => Size | "none" | undefined) =>
    (value: string): Size | "none" | undefined => {
        if (keywords.includes(value.trim().toLowerCase())) {
            return "none";
        }
        const length = parseLength(value, { fontSize, rootFontSize });
        if (length === undefined || length.value < 0) {
            return undefined;
        }
        return length.unit === "%" ? { percent: length.value } : { points: toPoints(length, fontSize, rootFontSize)! };
    };

/** Whether a property's own value turns something on, or off where it was on, and undefined if it says nothing */
const turnedOnOrOff = (on: boolean | undefined, parent: boolean | undefined): boolean | undefined =>
    on === true ? true : on === false && parent !== undefined ? false : parent;

/**
 * Works out an element's style.
 *
 * @param cascaded - The element's cascaded values
 * @param parent - Its parent's style
 * @param language - Its `lang` attribute, if it has one
 */
export const computeStyle = (cascaded: CascadedStyle, parent: ComputedStyle, language?: string): ComputedStyle => {
    const inheritedFrom = <T>(property: string, read: (value: string) => T | undefined, inherited: T, initial?: T): T =>
        valueOf(cascaded, property, read, { inherited, initial: initial as T, inherits: true });
    const direction = inheritedFrom("direction", keywordOf("ltr", "rtl"), parent.direction);
    const directed = direction === "rtl" ? { ...cascaded, values: cascaded.rightToLeftValues } : cascaded;
    const own = <T>(property: string, read: (value: string) => T | undefined, inherited: T): T | undefined =>
        valueOf<T | undefined>(directed, property, read, { inherited, initial: undefined, inherits: false });

    const fontSize = inheritedFrom(
        "font-size",
        (value) => {
            const keyword = value.trim().toLowerCase();
            if (keyword === "smaller" || keyword === "larger") {
                return keyword === "smaller" ? parent.baseFontSize / 1.2 : parent.baseFontSize * 1.2;
            }
            const keywordSize = FONT_SIZE_KEYWORDS.get(keyword);
            if (keywordSize !== undefined) {
                return keywordSize;
            }
            const length = parseLength(value, {
                fontSize: parent.baseFontSize,
                rootFontSize: parent.rootFontSize,
                percentOf: parent.baseFontSize,
            });
            return length && length.value >= 0
                ? toPoints(length, parent.baseFontSize, parent.rootFontSize, parent.baseFontSize)
                : undefined;
        },
        parent.fontSize,
    );
    const baseFontSize = Math.min(fontSize ?? parent.baseFontSize, LARGEST_FONT_SIZE);
    // The root's own `rem`s are of its font size too, except in its `font-size`, where they are of the default one
    const rootFontSize = parent === ROOT_STYLE ? baseFontSize : parent.rootFontSize;
    const color = inheritedFrom("color", (value) => colorOf(value, parent.color), parent.color);
    const currentColor = color === "transparent" ? undefined : color;
    const fontWeight = inheritedFrom("font-weight", (value) => fontWeightOf(value, parent.fontWeight), parent.fontWeight, 400);
    const ownWeight = cascaded.values.has("font-weight") ? fontWeight >= 600 : undefined;
    const italic = inheritedFrom("font-style", fontStyleOf, undefined, "normal");
    const smallCaps = inheritedFrom("font-variant-caps", keywordOf("small-caps", "all-small-caps", "normal"), undefined, "normal");

    const borderColorOf = (side: Side): string =>
        own(`border-${side}-color`, (value) => colorOf(value, currentColor, "currentcolor"), parent.borderColor[side]) ?? "currentcolor";
    const borderColor = {
        top: borderColorOf("top"),
        right: borderColorOf("right"),
        bottom: borderColorOf("bottom"),
        left: borderColorOf("left"),
    };
    const styleOfBorder = (side: Side): string | undefined =>
        own<string | undefined>(
            `border-${side}-style`,
            borderStyleOf,
            parent.hiddenBorders.includes(side) ? "hidden" : parent.border[side]?.style,
        );
    /** A border's style and width, whatever its colour */
    const borderLineOf = (side: Side): Omit<BorderSide, "color"> | undefined => {
        const style = styleOfBorder(side);
        if (style === undefined || style === "none" || style === "hidden") {
            return undefined;
        }
        const width =
            own(
                `border-${side}-width`,
                (value) => BORDER_WIDTHS[value.trim().toLowerCase()] ?? pointsOf(value, baseFontSize, rootFontSize),
                parent.border[side]?.width,
            ) ?? BORDER_WIDTHS.medium;
        return width <= 0 ? undefined : { style, width };
    };
    const borderOf = (side: Side): BorderSide | undefined => {
        const line = borderLineOf(side);
        const sideColor = borderColor[side];
        return line === undefined || sideColor === "transparent"
            ? undefined
            : { ...line, color: sideColor === "currentcolor" ? (currentColor ?? "000000") : sideColor };
    };

    const lengthWithAuto = (property: string, inherited: number | "auto" | undefined): number | "auto" | undefined =>
        own(property, (value) => (value.trim().toLowerCase() === "auto" ? "auto" : pointsOf(value, baseFontSize, rootFontSize)), inherited);
    const paddingOf = (side: Side): number | undefined =>
        own(`padding-${side}`, (value) => nonNegative(pointsOf(value, baseFontSize, rootFontSize)), parent.padding[side]);
    const paddingLeft = paddingOf("left");
    const paddingRight = paddingOf("right");
    const size = (property: keyof ComputedStyle & string, cssProperty: string, keywords: readonly string[]): Size | undefined => {
        const value = own(cssProperty, sizeOf(baseFontSize, rootFontSize, keywords), parent[property] as Size | undefined);
        return value === "none" ? undefined : value;
    };

    const decorationLines = own("text-decoration-line", decorationLinesOf, undefined);
    const decorationStyle = own("text-decoration-style", keywordOf("solid", "double", "dotted", "dashed", "wavy"), undefined) ?? "solid";
    const decorationColor = own("text-decoration-color", (value) => colorOf(value, currentColor), undefined);
    const decoration: Decoration = {
        style: decorationStyle,
        ...(decorationColor && decorationColor !== "transparent" ? { color: decorationColor } : {}),
    };
    const display = own("display", (value) => wordsOf(value.toLowerCase())[0], parent.display) ?? "inline";
    const itemContainer =
        display === "flex" || display === "grid" || display === "inline-flex" || display === "inline-grid"
            ? display
            : display === "contents"
              ? parent.itemContainer
              : undefined;
    const decorations: Decorations = {
        // Lines aren't drawn on the inline blocks in an element, unless the inline block is an item of a flex or
        // grid container, which makes it a block: https://www.w3.org/TR/css-text-decor-3/#line-decoration
        ...(isInlineBlock(display) && !parent.itemContainer ? {} : parent.decorations),
        ...(decorationLines?.includes("underline") ? { underline: decoration } : {}),
        ...(decorationLines?.includes("line-through") ? { lineThrough: decoration } : {}),
        ...(decorationLines?.includes("overline") ? { overline: decoration } : {}),
    };

    const breakOf = (value: string): "page" | "column" | "auto" | undefined => {
        const keyword = value.trim().toLowerCase();
        if (["page", "left", "right", "recto", "verso", "always", "all"].includes(keyword)) {
            return "page";
        }
        return keyword === "column" ? "column" : ["auto", "avoid", "avoid-page", "avoid-column"].includes(keyword) ? "auto" : undefined;
    };
    const breakBefore = own("break-before", breakOf, parent.breakBefore);
    const breakAfter = own("break-after", breakOf, parent.breakAfter);
    // The start and end that an element floats to are those of the block it is in
    const [startSide, endSide] = parent.blockDirection === "rtl" ? (["right", "left"] as const) : (["left", "right"] as const);
    const float = own("float", keywordOf("left", "right", "none", "inline-start", "inline-end"), parent.float);
    const position = own("position", keywordOf("static", "relative", "absolute", "fixed", "sticky"), parent.position);
    const isInFlow = !parent.itemContainer && (float === undefined || float === "none") && position !== "absolute" && position !== "fixed";
    // An inline element that floats or is positioned, or is an item of a flex or grid container, is a block:
    // https://www.w3.org/TR/css-display-3/#blockify
    const isInline = display === "inline" && isInFlow;
    const blockDirection = isInline || display === "contents" ? parent.blockDirection : direction;
    const overflowOf = (axis: "x" | "y"): string =>
        own<string>(`overflow-${axis}`, keywordOf("visible", "clip", "hidden", "auto", "scroll"), parent.overflow[axis]) ?? "visible";
    const overflow = { x: overflowOf("x"), y: overflowOf("y") };
    const scrolls = [overflow.x, overflow.y].some((value) => value !== "visible" && value !== "clip");
    // A transparent border isn't in `border`, but margins don't join across it
    const hasTransparentBorder = (["top", "bottom"] as const).some((side) => borderColor[side] === "transparent" && borderLineOf(side));
    // A number of columns or a width for them, rather than `auto`
    const columns = Object.fromEntries(
        ["columns", "column-count", "column-width"].map((property) => [
            property,
            own<string | undefined>(property, (value) => value, parent.columns[property]),
        ]),
    );
    const hasColumns = Object.values(columns).some((value) => /\d/.test(value ?? ""));
    const containsMargins = !isInFlow || !JOINS_MARGINS.has(display) || scrolls || hasTransparentBorder || hasColumns;
    const verticalAlign = own(
        "vertical-align",
        (value): ComputedStyle["verticalAlign"] | "baseline" | undefined => {
            const keyword = keywordOf("super", "sub", "top", "middle", "bottom", "baseline", "text-top", "text-bottom")(value);
            if (keyword) {
                return keyword === "text-top" ? "top" : keyword === "text-bottom" ? "bottom" : keyword;
            }
            const length = parseLength(value, { fontSize: baseFontSize, rootFontSize, percentOf: baseFontSize });
            return length && { raise: toPoints(length, baseFontSize, rootFontSize, baseFontSize)! };
        },
        parent.verticalAlign,
    );
    const lineHeight = inheritedFrom(
        "line-height",
        (value): ComputedStyle["lineHeight"] | "normal" | undefined => {
            if (value.trim().toLowerCase() === "normal") {
                return "normal";
            }
            const multiple = parseNumber(value);
            if (multiple !== undefined) {
                return multiple >= 0 ? { multiple } : undefined;
            }
            const length = parseLength(value, { fontSize: baseFontSize, rootFontSize, percentOf: baseFontSize });
            if (length === undefined || length.value < 0) {
                return undefined;
            }
            return length.unit === "%" ? { lines: length.value / 100 } : { points: toPoints(length, baseFontSize, rootFontSize)! };
        },
        parent.lineHeight,
    );
    const textAlign = inheritedFrom(
        "text-align",
        (value) => {
            const keyword = value
                .trim()
                .toLowerCase()
                .replace(/^-(?:webkit|moz)-/, "");
            if (keyword === UNALIGNED_CENTER) {
                return parent.textAlign === undefined || parent.textAlign === "start" ? "center" : parent.textAlign;
            }
            return keyword === "match-parent" ? parent.textAlign : TEXT_ALIGN(keyword);
        },
        parent.textAlign,
    );
    // Browsers have values of their own for `align`, such as `-webkit-center`, as CSS's align only text
    const blockAlign = inheritedFrom(
        "text-align",
        (value): ComputedStyle["blockAlign"] | "none" => {
            const prefixed = /^\s*-(?:webkit|moz)-(left|center|right)\s*$/i.exec(value);
            if (prefixed) {
                return keywordOf("left", "center", "right")(prefixed[1]);
            }
            // CSS's own values align only text, and ones that aren't valid are left out
            return keywordOf("match-parent", UNALIGNED_CENTER)(value) ? (parent.blockAlign ?? "none") : TEXT_ALIGN(value) && "none";
        },
        parent.blockAlign,
    );
    const backgroundColor = own("background-color", (value) => colorOf(value, currentColor ?? "000000"), parent.backgroundColor);

    return {
        color: currentColor,
        fontFamily: inheritedFrom("font-family", fontFamilyOf, parent.fontFamily),
        fontSize: fontSize === undefined ? undefined : Math.min(Math.max(fontSize, 1), 1638),
        baseFontSize,
        rootFontSize,
        fontWeight,
        bold: turnedOnOrOff(ownWeight, parent.bold),
        italic: turnedOnOrOff(italic === undefined ? undefined : italic !== "normal", parent.italic),
        smallCaps: turnedOnOrOff(smallCaps === undefined ? undefined : smallCaps !== "normal", parent.smallCaps),
        textTransform: inheritedFrom("text-transform", keywordOf("uppercase", "lowercase", "capitalize", "none"), parent.textTransform),
        letterSpacing: inheritedFrom(
            "letter-spacing",
            (value) => (value.trim().toLowerCase() === "normal" ? 0 : pointsOf(value, baseFontSize, rootFontSize)),
            parent.letterSpacing,
        ),
        lineHeight: lineHeight === "normal" ? undefined : lineHeight,
        textAlign,
        blockAlign: blockAlign === "none" ? undefined : blockAlign,
        textIndent: inheritedFrom(
            "text-indent",
            // Its first word: `hanging` and `each-line`, after it, aren't Word's
            (value) => pointsOf(wordsOf(value)[0], baseFontSize, rootFontSize),
            parent.textIndent,
        ),
        whiteSpaceCollapse: inheritedFrom(
            "white-space-collapse",
            keywordOf("collapse", "preserve", "preserve-breaks", "break-spaces"),
            parent.whiteSpaceCollapse,
            "collapse",
        ),
        direction,
        captionSide: inheritedFrom("caption-side", keywordOf("top", "bottom"), parent.captionSide),
        listStyleType: inheritedFrom(
            "list-style-type",
            (value) =>
                /^["']/.test(value.trim()) ? value.trim() : /^[a-z-]+$/i.test(value.trim()) ? value.trim().toLowerCase() : undefined,
            parent.listStyleType,
        ),
        hidden: inheritedFrom(
            "visibility",
            (value) => {
                const keyword = keywordOf("visible", "hidden", "collapse")(value);
                return keyword && keyword !== "visible";
            },
            parent.hidden,
            false,
        ),
        language: language ?? parent.language,
        bordersCollapse: inheritedFrom(
            "border-collapse",
            (value) => {
                const keyword = keywordOf("collapse", "separate")(value);
                return keyword && keyword === "collapse";
            },
            parent.bordersCollapse,
            false,
        ),
        decorations,
        customProperties: cascaded.customProperties,
        display,
        ...(itemContainer ? { itemContainer } : {}),
        ...(blockDirection ? { blockDirection } : {}),
        containsMargins,
        overflow,
        columns,
        margin: {
            top: lengthWithAuto("margin-top", parent.margin.top),
            right: lengthWithAuto("margin-right", parent.margin.right),
            bottom: lengthWithAuto("margin-bottom", parent.margin.bottom),
            left: lengthWithAuto("margin-left", parent.margin.left),
        },
        padding: {
            top: paddingOf("top") ?? 0,
            right: paddingRight ?? 0,
            bottom: paddingOf("bottom") ?? 0,
            left: paddingLeft ?? 0,
        },
        hasSidePadding: paddingRight !== undefined || paddingLeft !== undefined,
        borderColor,
        border: { top: borderOf("top"), right: borderOf("right"), bottom: borderOf("bottom"), left: borderOf("left") },
        hiddenBorders: SIDES.filter((side) => styleOfBorder(side) === "hidden"),
        backgroundColor: backgroundColor === "transparent" ? undefined : backgroundColor,
        width: size("width", "width", ["auto"]),
        height: size("height", "height", ["auto"]),
        maxWidth: size("maxWidth", "max-width", ["none"]),
        maxHeight: size("maxHeight", "max-height", ["none"]),
        minWidth: size("minWidth", "min-width", ["auto"]),
        minHeight: size("minHeight", "min-height", ["auto"]),
        verticalAlign: verticalAlign === "baseline" ? undefined : verticalAlign,
        float: float === "none" ? undefined : float === "inline-start" ? startSide : float === "inline-end" ? endSide : float,
        position: position === "absolute" || position === "fixed" ? position : undefined,
        breakBefore: breakBefore === "auto" ? undefined : breakBefore,
        breakAfter: breakAfter === "auto" ? undefined : breakAfter,
        breakInside: own("break-inside", keywordOf("avoid", "avoid-page", "auto", "avoid-column"), parent.breakInside)?.startsWith("avoid")
            ? "avoid"
            : undefined,
        tableLayout: own("table-layout", keywordOf("fixed", "auto"), parent.tableLayout) === "fixed" ? "fixed" : undefined,
        wordStyle: cascaded.values.get(WORD_STYLE)?.map(unquote)[0],
    };
};

const nonNegative = (points: number | undefined): number | undefined => (points !== undefined && points >= 0 ? points : undefined);
