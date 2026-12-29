/**
 * The styles that HTML's presentational attributes stand for, such as `align`, `bgcolor`, a table's `border` and
 * `<font color>`, which editors such as TinyMCE and Word's HTML still write. They are less important than any style
 * of the document's own, as in a browser.
 *
 * @module
 */
// cspell:ignore bgcolor bordercolor
import type { Element } from "domhandler";

import { hasClass, isElement, textOf } from "../dom";
import { parseColor } from "./css-color";
import type { Declaration } from "./css-syntax";

/** A dimension attribute's length, such as `width="200"` (pixels) or `width="50%"`, or undefined if it has none */
const dimensionOf = (value: string | undefined): string | undefined => {
    const match = /^\s*(\d+(?:\.\d+)?)\s*(%?)/.exec(value ?? "");
    return match ? `${match[1]}${match[2] === "%" ? "%" : "px"}` : undefined;
};

/**
 * An attribute's colour, which HTML reads in its own way rather than as CSS does: a colour's name, or hex digits with or
 * without a `#`, such as `bgcolor="eeeeee"`. It reads anything else as hex digits too, with a 0 for each character that
 * isn't one, except `transparent` and an empty value, which are no colour. The system colour `windowtext`, which CSS
 * reads, isn't a colour's name here.
 *
 * @see https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#rules-for-parsing-a-legacy-colour-value
 */
const colorOf = (value: string | undefined): string | undefined => {
    // From the first to the last character that isn't ASCII white space, so a non-breaking space counts as a character
    const text = /[^\t\n\f\r ](?:[^]*[^\t\n\f\r ])?/.exec(value ?? "")?.[0] ?? "";
    if (!value || /^transparent$/i.test(text)) {
        return undefined;
    }
    if (/^#[\da-f]{3}$/i.test(text) || (/^(?!windowtext$)[a-z]+$/i.test(text) && typeof parseColor(text) === "object")) {
        return text;
    }
    const digits = text
        .replace(/[\u{10000}-\u{10ffff}]/gu, "00")
        .slice(0, 128)
        .replace(/^#/, "")
        .replace(/[^\da-f]/gi, "0");
    // Red, green and blue have a third of the digits each, of which the last 8 count, and the first 2 of those after
    // the zeros that all three start with
    const third = Math.max(Math.ceil(digits.length / 3), 1);
    const channels = [0, 1, 2].map((index) =>
        digits
            .padEnd(third * 3, "0")
            .slice(index * third, (index + 1) * third)
            .slice(-8),
    );
    const zeros = Math.min(...channels.map((channel) => channel.search(/[^0]|$/)), Math.max(channels[0].length - 2, 0));
    return `#${channels.map((channel) => channel.slice(zeros, zeros + 2).padStart(2, "0")).join("")}`;
};

// The font sizes of `<font size>`, from 1 to 7
const FONT_SIZES = ["x-small", "small", "medium", "large", "x-large", "xx-large", "xxx-large"];

/** The size of `<font size>`: 1 to 7, or one more or less than 3 with a sign, kept within 1 to 7 */
const fontSizeOf = (value: string): string | undefined => {
    const match = /^\s*([+-]?)(\d+)/.exec(value);
    if (!match) {
        return undefined;
    }
    const amount = Number(match[2]);
    const size = match[1] === "+" ? 3 + amount : match[1] === "-" ? 3 - amount : amount;
    return FONT_SIZES[Math.min(Math.max(size, 1), 7) - 1];
};

// The list types of `<ol type>`, whose letters' cases matter, and of `<ul type>` and `<li type>`
const LIST_TYPES: ReadonlyMap<string, string> = new Map([
    ["1", "decimal"],
    ["a", "lower-alpha"],
    ["A", "upper-alpha"],
    ["i", "lower-roman"],
    ["I", "upper-roman"],
    ["disc", "disc"],
    ["circle", "circle"],
    ["square", "square"],
]);

const ALIGNED: ReadonlySet<string> = new Set([
    "p",
    "div",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "caption",
    "td",
    "th",
    "tr",
    "thead",
    "tbody",
    "tfoot",
    "legend",
]);
const TABLE_PARTS: ReadonlySet<string> = new Set(["table", "thead", "tbody", "tfoot", "tr", "td", "th"]);
const SIZED: ReadonlySet<string> = new Set(["table", "td", "th", "img", "col", "colgroup", "hr", "iframe", "video", "canvas"]);
const HEIGHTS: ReadonlySet<string> = new Set(["table", "tr", "td", "th", "img", "iframe", "video", "canvas"]);

/** The table a cell is in */
const tableOf = (cell: Element): Element | undefined => {
    let ancestor = cell.parent;
    while (ancestor && (ancestor.type !== "tag" || ancestor.name !== "table")) {
        ancestor = ancestor.parent;
    }
    return ancestor ?? undefined;
};

/** Whether a table has a border by its `border` attribute, which is a number of pixels, or 1 if it has no number */
const tableBorderOf = (table: Element): number | undefined => {
    const { border } = table.attribs;
    return border === undefined ? undefined : Number(/^\s*(\d*)/.exec(border)![1] || "1");
};

// The first letter or direction mark of a text, which its direction is that of, and those written from right to left
const STRONG = /[\p{L}\p{Nl}\u061C\u200E\u200F]/u;
const RIGHT_TO_LEFT =
    /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}\p{Script=Hanifi_Rohingya}\u061C\u200F]/u;
const DIRECTIONS = /^(?:ltr|rtl|auto)$/i;
const WITHOUT_DIRECTION: ReadonlySet<string> = new Set(["bdi", "script", "style", "textarea"]);

/**
 * The direction of `dir="auto"`, which a `<bdi>` with no `dir` has too: that of the first letter in the element, but for
 * those in elements whose direction is their own
 *
 * @see https://html.spec.whatwg.org/multipage/dom.html#auto-directionality
 */
const autoDirectionOf = (element: Element): string | undefined => {
    const { dir = "" } = element.attribs;
    const isAuto = element.name === "bdi" ? !/^(?:ltr|rtl)$/i.test(dir) : /^auto$/i.test(dir);
    if (!isAuto) {
        return undefined;
    }
    const text = textOf(element, {
        has: (node) => node !== element && isElement(node) && (WITHOUT_DIRECTION.has(node.name) || DIRECTIONS.test(node.attribs.dir ?? "")),
    });
    const strong = STRONG.exec(text);
    return strong && RIGHT_TO_LEFT.test(strong[0]) ? "rtl" : "ltr";
};

/** A declaration if what it stands for is given, or none */
const hint = (property: string, value: string | undefined | false): readonly Declaration[] =>
    value ? [{ property, value, important: false }] : [];

/** A table's or cell's border, from its table's `border` attribute */
const borderHint = (border: number | undefined, width: string): readonly Declaration[] =>
    border === undefined ? [] : hint("border", border === 0 ? "none" : `${width} solid`);

/** The list type of a `type` attribute, whose case matters on an `<ol>`, as `a` and `A` are different */
const listTypeOf = (name: string, type: string | undefined): string | undefined => {
    const trimmed = type?.trim() ?? "";
    return name === "ol" ? LIST_TYPES.get(trimmed) : (LIST_TYPES.get(trimmed) ?? LIST_TYPES.get(trimmed.toLowerCase()));
};

/**
 * The declarations an element's presentational attributes stand for.
 */
export const presentationalHints = (element: Element): readonly Declaration[] => {
    const { name, attribs } = element;
    const align = attribs.align?.trim().toLowerCase();
    // Browsers read `middle` as `center` for text, but not for a table
    const textAlign = align === "middle" ? "center" : align;
    // On these, it aligns the blocks in them as well as their text, which browsers have values of their own for
    const alignsBlocks = textAlign !== "justify" && (name === "div" || name === "p" || TABLE_PARTS.has(name));
    const table = name === "td" || name === "th" ? tableOf(element) : undefined;
    return [
        ...hint(
            "text-align",
            ALIGNED.has(name) &&
                ["left", "right", "center", "justify"].includes(textAlign ?? "") &&
                `${alignsBlocks ? "-webkit-" : ""}${textAlign}`,
        ),
        ...hint("margin-left", name === "table" && align === "center" && "auto"),
        ...hint("margin-right", name === "table" && align === "center" && "auto"),
        ...hint("float", (name === "img" || name === "table") && (align === "left" || align === "right") && align),
        ...hint("vertical-align", TABLE_PARTS.has(name) && attribs.valign),
        ...hint("background-color", (TABLE_PARTS.has(name) || name === "body") && colorOf(attribs.bgcolor)),
        ...hint("width", SIZED.has(name) && dimensionOf(attribs.width)),
        // The height of an image that CKEditor 5 has resized is that of the image before it, which its style sheet leaves out
        ...hint("height", HEIGHTS.has(name) && !(name === "img" && hasClass(element, "image_resized")) && dimensionOf(attribs.height)),
        ...hint("white-space", (name === "td" || name === "th") && attribs.nowrap !== undefined && "nowrap"),
        ...(name === "table" ? borderHint(tableBorderOf(element), `${tableBorderOf(element)}px`) : []),
        ...hint("border-color", name === "table" && colorOf(attribs.bordercolor)),
        ...(table ? borderHint(tableBorderOf(table), "1px") : []),
        // The borders the attribute gives cells are the colour of the table's, which its rows pass on
        ...hint("border-color", table && (tableBorderOf(table) ?? 0) > 0 && "inherit"),
        ...hint("padding", table && dimensionOf(table.attribs.cellpadding)),
        ...hint("color", name === "font" && colorOf(attribs.color)),
        ...hint("font-family", name === "font" && attribs.face),
        ...hint("font-size", name === "font" && attribs.size !== undefined && fontSizeOf(attribs.size)),
        ...hint("list-style-type", (name === "ol" || name === "ul" || name === "li") && listTypeOf(name, attribs.type)),
        ...hint("direction", autoDirectionOf(element)),
    ];
};
