/**
 * Reads HTML into blocks: paragraphs with their content, tables and lists, from its elements and their styles.
 *
 * Elements are blocks or inline as their `display` says, as in a browser. A block's text, and its inline elements',
 * is a paragraph, and text next to blocks in an element is a paragraph of its own. Formatting comes from each
 * element's style, and paragraphs' indents, backgrounds and borders from the blocks they are in.
 *
 * @module
 */
// cspell:ignore Msoand lfo
import type { ChildNode, Element } from "domhandler";

import {
    AlignmentType,
    BorderStyle,
    CheckBox,
    HeadingLevel,
    HeightRule,
    type IBorderOptions,
    LevelFormat,
    LineRuleType,
    Math as MathElement,
    type ParagraphChild,
    RubyRun,
    ShadingType,
    TableLayoutType,
    VerticalAlignTable,
    WidthType,
} from "docx";
import { latexToMath } from "docx/math";

import {
    type Block,
    type BookmarkInline,
    type BreakBlock,
    type CellBlock,
    type Content,
    type EmptyBlock,
    type Inline,
    type Link,
    type ListItem,
    type ParagraphBlock,
    type ParagraphFormat,
    type Revision,
    type RowBlock,
    type TableBlock,
    isBlock,
} from "./content";
import {
    type BorderSide,
    type ComputedStyle,
    ROOT_STYLE,
    type Size,
    WORD_STYLE,
    borderStyleOf,
    computeStyle,
    isInlineBlock,
    removesUnderline,
} from "./css/computed-style";
import { type CascadedStyle, compileUserAgentStyleSheet, createCascade } from "./css/css-cascade";
import { isForPrint } from "./css/css-syntax";
import { isCssWideKeyword } from "./css/css-values";
import { presentationalHints } from "./css/presentational-hints";
import { USER_AGENT_STYLES } from "./css/user-agent-styles";
import { decodeFragment, descendantsOf, elementsOf, hasClass, hrefOf, isElement, parseHtml, textOf, withoutInvalidCharacters } from "./dom";
import { type Flow, type InlineFormat, borderOf, indentsOf, paragraphFormatOf, runFormatOf, twips } from "./formats";
import { DEFAULT_MAX_IMAGE_WIDTH, type Room, imageOf, resolveUrl, roomIn, svgImageOf } from "./images";
import { DEEPEST_LEVEL, HANGING, LIST_INDENT, listLevelOf } from "./lists";
import { editorLatexOf, isMathRendering, mathOf } from "./math";
import { type Notes, notesOf } from "./notes";
import type { HtmlOptions, HtmlWarning } from "./options";
import { withBreakBefore } from "./write-blocks";
import { sameFormat } from "./write-inline";

/** How deep in elements content is read with its formatting. Deeper content's text is kept, as a browser stops nesting too */
export const DEEPEST_ELEMENT = 512;

// A browser's own style sheet, compiled once
const USER_AGENT_STYLE_SHEET = compileUserAgentStyleSheet(USER_AGENT_STYLES);

/** What reading HTML needs throughout */
type Conversion = {
    readonly options: HtmlOptions;
    /** The bookmark names of the ids and anchor names that links in the HTML go to */
    readonly bookmarks: ReadonlyMap<string, string>;
    /** The HTML's notes, which are Word's footnotes or endnotes */
    readonly notes: Notes;
    /**
     * The lists of the paragraphs that Word's HTML puts in lists, by their list and level, and also by their instance, with
     * the level that each list's last item says
     */
    readonly wordLists: Map<string, { level?: ListItem["level"] }>;
} & {
    readonly warn: (warning: HtmlWarning) => void;
    readonly cascade: (element: Element, inherited: ReadonlyMap<string, string>) => CascadedStyle;
};

/** What an element's content gets from the elements it is in */
type State = {
    /** The style of the element it is in */
    readonly style: ComputedStyle;
    /** The formatting of its text, from the style and the inline elements it is in */
    readonly format: ReturnType<typeof runFormatOf>;
    readonly inline: InlineFormat & { readonly link?: Link; readonly revision?: Revision };
    readonly flow: Flow;
    /** The room there is for its images */
    readonly room: Room;
    /** How many `<q>` it is in */
    readonly quotes: number;
    /** How many elements it is in */
    readonly depth: number;
    /** How many of those, from the innermost out, have `display: contents`, and so no box of their own */
    readonly wrappers: number;
};

const HEADINGS: Readonly<Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]>> = {
    h1: HeadingLevel.HEADING_1,
    h2: HeadingLevel.HEADING_2,
    h3: HeadingLevel.HEADING_3,
    h4: HeadingLevel.HEADING_4,
    h5: HeadingLevel.HEADING_5,
    h6: HeadingLevel.HEADING_6,
};

// The values of `display` whose elements are inline; the others' are blocks, such as flex and grid containers
const INLINE_DISPLAYS: ReadonlySet<string> = new Set([
    "inline",
    "inline-block",
    "inline-flex",
    "inline-grid",
    "inline-table",
    "contents",
    "ruby",
    "ruby-base",
    "ruby-text",
]);

// The block containers whose children are items. Inline ones, such as badges in a line of text, are read as one line
const ITEM_CONTAINERS: ReadonlySet<string> = new Set(["flex", "grid"]);

// Elements that are a paragraph, an empty one if they have no content, as editors write empty lines
const PARAGRAPHS: ReadonlySet<string> = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "dt", "dd"]);

// Elements whose content a document can't have, which are left out
const UNSUPPORTED: ReadonlySet<string> = new Set([
    "iframe",
    "video",
    "audio",
    "canvas",
    "object",
    "embed",
    "applet",
    "frame",
    "frameset",
    "portal",
    "fencedframe",
]);

// Elements that are shown without text of their own, which `visibility: hidden` leaves out as it does text
const SHOWN_WITHOUT_TEXT: ReadonlySet<string> = new Set(["img", "svg", "math", "input", "hr"]);

/** Whether an element that `visibility: hidden` hides is left out whole: math, and an image with nothing visible in it */
const isHiddenWhole = (element: Element): boolean =>
    element.name === "svg"
        ? !descendantsOf(element).some(
              ({ attribs }) => attribs.visibility === "visible" || /visibility\s*:\s*visible/i.test(attribs.style ?? ""),
          )
        : SHOWN_WITHOUT_TEXT.has(element.name) || editorLatexOf(element) !== undefined;

const LISTS: ReadonlySet<string> = new Set(["ul", "ol", "menu", "dir"]);

// Links to addresses of these schemes could run code, so they are left out
const UNSAFE_LINK = /^(?:javascript|vbscript|data|livescript):/i;

const QUOTES = [
    ["\u201C", "\u201D"],
    ["\u2018", "\u2019"],
];

/** A bookmark name that Word allows: letters, digits and underscores, starting with a letter, and at most 40 characters */
const bookmarkNameOf = (id: string, taken: ReadonlySet<string>): string => {
    const name = id.replace(/[^\p{L}\p{N}_]/gu, "_");
    const valid = (/^\p{L}/u.test(name) ? name : `_${name}`).slice(0, 40);
    let unique = valid;
    for (let suffix = 2; taken.has(unique.toLowerCase()); suffix++) {
        unique = `${valid.slice(0, 40 - `_${suffix}`.length)}_${suffix}`;
    }
    return unique;
};

/**
 * The ids that links in the document go to, and their bookmark names
 *
 * @param skipped - Links that aren't written as links: notes' references, and their notes' links back to them
 */
const bookmarksOf = (body: Element, skipped: ReadonlySet<Element>): ReadonlyMap<string, string> => {
    const elements = descendantsOf(body);
    const ids = new Set(elements.flatMap((element) => [element.attribs.id, ...(element.name === "a" ? [element.attribs.name] : [])]));
    const targets = new Map<string, string>();
    const taken = new Set<string>();
    for (const element of elements) {
        const href = element.name === "a" && !skipped.has(element) ? hrefOf(element) : undefined;
        const id = href?.startsWith("#") ? decodeFragment(href.slice(1)) : undefined;
        if (id === undefined || targets.has(id)) {
            continue;
        }
        // `#` and `#top` go to the top of the page, as Word's own `_top` bookmark does, unless an element is called top
        const name = id === "" || (id.toLowerCase() === "top" && !ids.has(id)) ? "_top" : bookmarkNameOf(id, taken);
        // eslint-disable-next-line functional/immutable-data
        targets.set(id, name);
        // eslint-disable-next-line functional/immutable-data
        taken.add(name.toLowerCase());
    }
    return targets;
};

const isBlockDisplay = (display: string): boolean => !INLINE_DISPLAYS.has(display);

/** Whether inline content has anything to show, rather than only spaces that are collapsed away and bookmarks */
const hasContent = (content: readonly Inline[]): boolean =>
    content.some(
        (item) =>
            item.type === "atom" ||
            item.type === "break" ||
            item.type === "note" ||
            (item.type === "text" && (/[^ \t\n\r\f]/.test(item.text) || (item.whiteSpaceCollapse !== "collapse" && item.text !== ""))),
    );

/**
 * Groups content into blocks: blocks as they are, and the inline content between them in paragraphs of the format
 * given. Bookmarks in inline content with nothing else go in the next paragraph, or the last if there is none after.
 *
 * @returns The blocks, and the bookmarks after them if there is no paragraph for them to go in
 */
const toBlocks = (contents: readonly Content[], format: ParagraphFormat): readonly (Block | BookmarkInline)[] => {
    const blocks: Block[] = [];
    let inline: Inline[] = [];
    let bookmarks: readonly BookmarkInline[] = [];
    const flush = (): void => {
        if (hasContent(inline)) {
            // eslint-disable-next-line functional/immutable-data
            blocks.push({ type: "paragraph", format, content: [...bookmarks, ...inline] });
            bookmarks = [];
        } else {
            bookmarks = [...bookmarks, ...inline.filter((item) => item.type === "bookmark")];
        }
        inline = [];
    };
    for (const content of contents) {
        if (!isBlock(content)) {
            // eslint-disable-next-line functional/immutable-data
            inline.push(content);
            continue;
        }
        flush();
        if (content.type === "empty-block") {
            continue;
        }
        if (content.type === "paragraph" && bookmarks.length > 0) {
            // eslint-disable-next-line functional/immutable-data
            blocks.push({ ...content, content: [...bookmarks, ...content.content] });
            bookmarks = [];
        } else {
            // eslint-disable-next-line functional/immutable-data
            blocks.push(content);
        }
    }
    flush();
    if (bookmarks.length > 0) {
        const last = blocks.map((block) => block.type).lastIndexOf("paragraph");
        if (last !== -1) {
            const paragraph = blocks[last] as ParagraphBlock;
            // eslint-disable-next-line functional/immutable-data
            blocks[last] = { ...paragraph, content: [...paragraph.content, ...bookmarks] };
            bookmarks = [];
        }
    }
    return [...blocks, ...bookmarks];
};

/** Blocks, and the bookmarks after them that have no paragraph to go in, apart */
const withoutBookmarks = (
    contents: readonly (Block | BookmarkInline)[],
): { readonly blocks: readonly Block[]; readonly bookmarks: readonly BookmarkInline[] } => ({
    blocks: contents.filter((content) => content.type !== "bookmark"),
    bookmarks: contents.filter((content) => content.type === "bookmark"),
});

/** The bookmarks in a block, which are kept where the block itself is left out */
const bookmarksIn = (block: Block | EmptyBlock): readonly BookmarkInline[] =>
    block.type === "paragraph"
        ? block.content.filter((item) => item.type === "bookmark")
        : block.type === "table"
          ? block.rows.flatMap(({ cells }) => cells.flatMap(({ content }) => content.flatMap(bookmarksIn)))
          : [];

/** The indent of a list's text at a depth in lists, in twips, or nothing out of lists */
const listIndentOf = (flow: Flow): number => (flow.listDepth === undefined ? 0 : LIST_INDENT * (flow.listDepth + 1));

const points = (value: number | "auto" | undefined): number => (typeof value === "number" ? value : 0);

/** A table's or cell's width as Word has it: in twips, or a percentage */
const widthOf = (size: Size): { readonly size: number | `${number}%`; readonly type: (typeof WidthType)[keyof typeof WidthType] } =>
    "points" in size
        ? { size: twips(size.points), type: WidthType.DXA }
        : { size: `${Math.round(size.percent * 100) / 100}%`, type: WidthType.PERCENTAGE };

const VERTICAL_ALIGNMENTS = { top: VerticalAlignTable.TOP, middle: VerticalAlignTable.CENTER, bottom: VerticalAlignTable.BOTTOM } as const;

const SIDES = ["top", "right", "bottom", "left"] as const;

/** Reads the content of an element, or a text, comment or other node */
const readNodes = (nodes: readonly ChildNode[], state: State, conversion: Conversion): readonly Content[] =>
    nodes.flatMap((node) => readNode(node, state, conversion));

const readNode = (node: ChildNode, state: State, conversion: Conversion): readonly Content[] => {
    if (node.type === "text") {
        return state.style.hidden ? [] : [textItem(node.data, state)];
    }
    if (node.type === "comment") {
        // TinyMCE's page breaks
        return /^\s*pagebreak\s*$/i.test(node.data) ? [{ type: "block-break", kind: "page" }] : [];
    }
    // The rest are elements, or a <template>'s content, which is a document that a browser doesn't show even if CSS shows
    // the template: the parser puts no doctypes or processing instructions in the body
    return isElement(node) ? readElement(node, state, conversion) : [];
};

const textItem = (text: string, state: State): Inline => ({
    type: "text",
    text,
    format: state.format,
    whiteSpaceCollapse: state.style.whiteSpaceCollapse,
    ...(state.style.textTransform === "lowercase" || state.style.textTransform === "capitalize"
        ? { transform: state.style.textTransform }
        : {}),
    ...(state.inline.link ? { link: state.inline.link } : {}),
    ...(state.inline.revision ? { revision: state.inline.revision } : {}),
});

const atom = (child: ParagraphChild, state: State): Inline => ({
    type: "atom",
    child,
    ...(state.inline.link ? { link: state.inline.link } : {}),
});

/** The state of an element's content: its style, and its inline formatting */
const stateIn = (style: ComputedStyle, state: State, inline: State["inline"], flow = state.flow): State => ({
    ...state,
    style,
    inline,
    flow,
    room: roomIn(style, state.style, state.room),
    format: runFormatOf(style, inline),
    depth: state.depth + 1,
    wrappers: style.display === "contents" ? state.wrappers + 1 : 0,
});

/** Whether an element is in an `<svg>`, such as in a `<foreignObject>` of one */
const isInSvg = (element: Element): boolean => {
    let { parent } = element;
    while (parent && !(isElement(parent) && parent.name === "svg")) {
        ({ parent } = parent);
    }
    return parent !== null;
};

/** Whether a node has text, an input's value included, other than in an `<svg>`, whose text is part of its picture */
const hasText = (node: ChildNode): boolean => {
    const elements = isElement(node) ? descendantsOf(node) : [];
    return (
        textOf(node, new Set(elements.filter(({ name }) => name === "svg"))).trim() !== "" ||
        elements.some(
            (element) =>
                element.name === "input" &&
                !/^(?:checkbox|radio|hidden)$/i.test(element.attribs.type ?? "") &&
                (element.attribs.value ?? "").trim() !== "" &&
                !isInSvg(element),
        )
    );
};

/** Whether a node is an icon, a picture, a checkbox or a radio button, or an element with only those in it */
const isIcon = (node: ChildNode): boolean =>
    isElement(node) &&
    !hasText(node) &&
    descendantsOf(node).some(
        ({ name, attribs }) => name === "img" || name === "svg" || (name === "input" && /^(?:checkbox|radio)$/i.test(attribs.type ?? "")),
    );

/**
 * Whether what is before or after an element is an icon, as next to a label, but for white space and empty elements. What is
 * next to the elements with `display: contents` it is at the edge of, `wrappers` of them, is next to it too
 */
const isNextToIcon = (element: Element, wrappers: number): boolean =>
    (["prev", "next"] as const).some((side) => {
        let sibling = element[side];
        let edge = element;
        let left = wrappers;
        while (sibling ? !isIcon(sibling) && !hasText(sibling) : left > 0) {
            if (sibling) {
                sibling = sibling[side];
            } else {
                edge = edge.parent as Element;
                sibling = edge[side];
                left--;
            }
        }
        return sibling !== null && isIcon(sibling);
    });

/**
 * An element's cascaded values, with those of a link, which has a colour of its own in a browser: the Hyperlink style's
 * here, rather than the colour of the text around it. One that is left out is text as any other, so it has none
 */
const cascadedOf = (element: Element, { style }: State, conversion: Conversion): CascadedStyle => {
    const cascaded = conversion.cascade(element, style.customProperties);
    // Its warning is given when it is written, as it may not be shown
    return element.name === "a" && linkOf(element, { ...conversion, warn: () => undefined })
        ? { ...cascaded, values: new Map([...cascaded.values, ["color", [...(cascaded.values.get("color") ?? []), "initial"]]]) }
        : cascaded;
};

const readElement = (element: Element, parentState: State, conversion: Conversion): readonly Content[] => {
    // Links back from notes to their references, and what goes with them
    if (conversion.notes.hidden.has(element)) {
        return [];
    }
    if (parentState.depth >= DEEPEST_ELEMENT) {
        conversion.warn({
            code: "too-deep",
            message: `Content in more than ${DEEPEST_ELEMENT} elements in each other keeps its text, without its formatting`,
        });
        return [textItem(textOf(element), parentState)];
    }
    const cascaded = cascadedOf(element, parentState, conversion);
    const computed = computeStyle(cascaded, parentState.style, element.attribs.lang);
    // Word shows tracked changes as its own, without a browser's underline and line through
    const tracked = conversion.options.trackChanges !== undefined && (element.name === "ins" || element.name === "del");
    // CSS makes the items of a flex or grid container blocks: https://www.w3.org/TR/css-flexbox-1/#flex-items
    // Ones with no text, such as icons, stay in line with the text next to them, and so do the labels next to those
    const isItem =
        ITEM_CONTAINERS.has(parentState.style.itemContainer ?? "") &&
        INLINE_DISPLAYS.has(computed.display) &&
        computed.display !== "contents" &&
        hasText(element) &&
        !isNextToIcon(element, parentState.wrappers);
    // The lines of a container are drawn on its items, as they are blocks, unlike inline blocks. That includes the items read
    // as inline here, which are those next to icons and those of inline containers, such as a link with an icon
    const isInContainer = parentState.style.itemContainer !== undefined;
    // One that is an inline container is a flex or grid container as an item, so its own items are blocks too
    const itemDisplay = !isItem
        ? undefined
        : computed.display === "inline-flex"
          ? "flex"
          : computed.display === "inline-grid"
            ? "grid"
            : "block";
    const itemContainer: ComputedStyle["itemContainer"] = itemDisplay === "flex" || itemDisplay === "grid" ? itemDisplay : undefined;
    const style = {
        ...computed,
        decorations: {
            ...(isInContainer || !isInlineBlock(computed.display) ? parentState.style.decorations : {}),
            ...(tracked ? {} : computed.decorations),
        },
        ...(itemDisplay ? { display: itemDisplay } : {}),
        ...(itemContainer ? { itemContainer } : {}),
        // Browsers set the alignment of `align` and `<center>`, which aligns blocks, back to the start on a table: it places the
        // table, but its cells don't inherit it, unlike CSS's `text-align`
        ...(element.name === "table" && computed.blockAlign ? { textAlign: undefined, blockAlign: undefined } : {}),
    };
    if (style.hidden && isHiddenWhole(element)) {
        // It keeps its place, so one that is a block, such as an <hr>, still ends the line, or the page, unless it is beside the text
        const breaks = isBlockDisplay(style.display) && !isBeside(style, parentState) ? withBreaks(style, []) : [];
        return style.display === "none" ? [] : endingLine(breaks, style, parentState);
    }
    const scriptType = element.name === "script" ? (element.attribs.type ?? "") : "";
    if (/^math\/tex\b/i.test(scriptType)) {
        // A script has no display of its own, so its type says whether the formula is a block, as in MathJax 2
        const display = /[;\s]mode\s*=\s*display(?:[;\s]|$)/i.test(scriptType) ? "block" : "inline";
        return mathContent(element, { ...style, display }, parentState, conversion, () => latexToMath(textOf(element)), textOf(element));
    }
    if (style.display === "none" || /mso-list:\s*ignore/i.test(element.attribs.style ?? "") || isMathRendering(element)) {
        return [];
    }

    if (readNote(element, style, parentState, conversion)) {
        return [];
    }
    if (conversion.notes.containers.has(element)) {
        // A list of notes, or another element with only notes, is read for its notes, and left out
        readNodes(element.children, stateIn(style, parentState, {}), conversion);
        return [];
    }
    const note = conversion.notes.references.get(element);
    if (note) {
        // A note's reference, which is written as it is in the HTML if the note isn't read, such as when it's hidden
        const inLink = stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded));
        const fallback = readNodes(element.children, inLink, conversion).flatMap((item): readonly Inline[] =>
            isBlock(item) ? bookmarksIn(item) : [item],
        );
        return [{ type: "note", note, fallback }];
    }
    return withBookmark(element, readShown(element, style, parentState, conversion, cascaded), conversion);
};

/** Reads an element that is shown where it is, without its bookmark */
const readShown = (
    element: Element,
    style: ComputedStyle,
    parentState: State,
    conversion: Conversion,
    cascaded: CascadedStyle,
): readonly Content[] => {
    const { name } = element;
    const state: State = { ...parentState, style };

    const latex = editorLatexOf(element);
    if (latex !== undefined) {
        return mathContent(element, style, parentState, conversion, () => latexToMath(latex), latex);
    }
    if (UNSUPPORTED.has(name)) {
        conversion.warn({ code: "unsupported-element", message: `A document can't have an <${name}>, so it is left out` });
        return [];
    }
    switch (name) {
        case "br":
            return style.breakBefore === "page" || style.breakAfter === "page"
                ? [{ type: "block-break", kind: "page" }]
                : [{ type: "break", format: parentState.format, ...(parentState.inline.link ? { link: parentState.inline.link } : {}) }];
        case "wbr":
            return [textItem("\u200B", parentState)];
        case "img": {
            const image = imageOf(element, style, { ...conversion, room: parentState.room });
            return image === undefined ? [] : placed(atom(image, parentState), style, parentState);
        }
        case "svg":
            return placed(atom(svgImageOf(element, style, parentState.room), parentState), style, parentState);
        case "math":
            return mathContent(element, style, parentState, conversion, () => mathOf(element), textOf(element));
        case "input":
            return inputOf(element, parentState);
        case "select": {
            const options = elementsOf(element).flatMap((child) => (child.name === "optgroup" ? elementsOf(child) : [child]));
            const selected = options.find((option) => option.attribs.selected !== undefined) ?? options[0];
            return selected ? [textItem(textOf(selected), stateIn(style, parentState, parentState.inline))] : [];
        }
        case "hr":
            return withBreaks(style, withMargins(style, { type: "paragraph", format: horizontalRuleOf(style, parentState), content: [] }));
        case "table":
            return endingLine(readTable(element, style, parentState, conversion), style, parentState);
        case "q": {
            const [open, close] = QUOTES[parentState.quotes % 2];
            const insideQuote = {
                ...stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded)),
                quotes: parentState.quotes + 1,
            };
            const content = readInline(element, style, parentState, insideQuote, conversion);
            return [textItem(open, insideQuote), ...content, textItem(close, insideQuote)];
        }
        case "rt": {
            const insideRuby = stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded));
            const content = readInline(element, style, parentState, insideRuby, conversion);
            return hasRp(element.parent as Element) ? content : [textItem("(", insideRuby), ...content, textItem(")", insideRuby)];
        }
        default:
            break;
    }
    if (LISTS.has(name)) {
        return endingLine(readList(element, style, state, conversion), style, parentState);
    }
    if (name === "li" || /mso-list:\s*l\d+\s+level\d+/i.test(element.attribs.style ?? "")) {
        return readStrayItem(element, style, state, conversion);
    }
    if (isBlockDisplay(style.display)) {
        // A link or a tracked change that is a block itself is still one. Its Word style is its paragraphs', not its text's
        const inline = inlineOf(element, { ...style, wordStyle: undefined }, parentState, conversion, cascaded);
        return endingLine(readBlock(element, style, { ...parentState, inline }, conversion), style, parentState);
    }
    const inner = stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded));
    return readInline(element, style, parentState, inner, conversion);
};

/**
 * Whether an element is a box that can be beside the text around it: one that floats or is positioned, an item of a flex
 * or grid container, or an inline block, such as a button. With nothing to write, neither it nor a block in it ends the line
 */
const isBeside = (style: ComputedStyle, parentState: State): boolean =>
    style.float !== undefined ||
    style.position !== undefined ||
    style.display.startsWith("inline-") ||
    ITEM_CONTAINERS.has(parentState.style.itemContainer ?? "");

/** The content of an inline element, read in the state inside it */
const readInline = (
    element: Element,
    style: ComputedStyle,
    parentState: State,
    inner: State,
    conversion: Conversion,
): readonly Content[] => {
    const contents = element.children.map((child) => readNode(child, inner, conversion));
    const content = (element.name === "ruby" ? rubyOf(element, contents) : undefined) ?? contents.flat();
    if (!isBeside(style, parentState)) {
        return content;
    }
    // Margins in an inline block stay in it, so those at its start and end join none outside it
    const inside = { space: 0, margin: 0, joins: false, always: false };
    const shown = content.filter(({ type }) => type !== "empty-block");
    const isOutOfFlow = style.float !== undefined || style.position !== undefined;
    return spacedAt(spacedAt(shown, "before", inside), "after", { ...inside, isOutOfFlow });
};

/** The content of a block, which ends the line before it even with nothing to write, such as an empty `<div>` */
const endingLine = (content: readonly Content[], style: ComputedStyle, parentState: State): readonly Content[] =>
    content.some(isBlock) || !isBlockDisplay(style.display) || isBeside(style, parentState)
        ? content
        : [{ type: "empty-block" }, ...content];

/** The content of a block, a rule or a table with the page or column breaks its CSS puts before and after it */
const withBreaks = <T extends Content>(
    { breakBefore, breakAfter }: Pick<ComputedStyle, "breakBefore" | "breakAfter">,
    content: readonly T[],
): readonly (T | BreakBlock)[] => [
    ...(breakBefore ? [{ type: "block-break", kind: breakBefore } as const] : []),
    ...content,
    ...(breakAfter ? [{ type: "block-break", kind: breakAfter } as const] : []),
];

/** A rule, a block image, or a table and its caption, with the space of its margins above and below it */
const withMargins = <T extends Content>({ margin, float, position }: ComputedStyle, ...blocks: readonly T[]): readonly (T | Block)[] => {
    const [before, after] = [margin.top, margin.bottom].map((side) => twips(Math.max(points(side), 0)));
    const above = spacedAt(blocks, "before", { space: before, margin: before, joins: false, always: false });
    const isOutOfFlow = float !== undefined || position !== undefined;
    return spacedAt(above, "after", { space: after, margin: after, joins: false, always: false, isOutOfFlow });
};

/** An element's bookmark, when a link in the HTML goes to it */
const bookmarkOf = (element: Element, conversion: Conversion): readonly BookmarkInline[] => {
    const id = element.attribs.id ?? (element.name === "a" ? element.attribs.name : undefined);
    const name = id === undefined ? undefined : conversion.bookmarks.get(id);
    // Word has its own bookmark at the top of the document
    return name === undefined || name === "_top" ? [] : [{ type: "bookmark", name }];
};

/** An element's content with its bookmark before the first text, image or block to show in it, or at the end if there is none */
const withBookmark = <T extends Content>(
    element: Element,
    content: readonly T[],
    conversion: Conversion,
): readonly (T | Block | BookmarkInline)[] => {
    const bookmark = bookmarkOf(element, conversion);
    if (bookmark.length === 0) {
        return content;
    }
    const start = content.findIndex((item) => (isBlock(item) ? item.type === "paragraph" || item.type === "table" : hasContent([item])));
    const index = start === -1 ? content.length : start;
    const first = content[index] as Content | undefined;
    return first?.type === "paragraph" || first?.type === "table"
        ? [...content.slice(0, index), bookmarkedBlock(first, bookmark), ...content.slice(index + 1)]
        : [...content.slice(0, index), ...bookmark, ...content.slice(index)];
};

/** Whether a `<ruby>` has brackets of its own for its guides, in `<rp>` */
const hasRp = (ruby: Element): boolean => ruby.children.some((child) => isElement(child) && child.name === "rp");

type TextInline = Extract<Inline, { readonly type: "text" }>;

/** The text of items, with its white space collapsed */
const collapsedTextOf = (items: readonly TextInline[]): string =>
    items
        .map(({ text }) => text)
        .join("")
        .replace(/[ \t\n\r\f]+/g, " ");

/** Items without those at either end that are only white space */
const withoutEdgeSpaces = (items: readonly TextInline[]): readonly TextInline[] => {
    const shown = items.map(({ text }) => /[^ \t\n\r\f]/.test(text));
    return items.slice(shown.indexOf(true), shown.lastIndexOf(true) + 1);
};

/**
 * A `<ruby>`'s texts with their guides over them, from what each of its children is read as, or undefined for one that
 * Word's guides can't have all of, which keeps its guides in brackets: one with other than plain text of one formatting
 * and link in a text or a guide, a guide without a text, a tracked one, or one of a size that only its Word style has.
 * A guide has the formatting of its text
 */
const rubyOf = (element: Element, contents: readonly (readonly Content[])[]): readonly Content[] | undefined => {
    const names = element.children.map((child) => (isElement(child) ? child.name : undefined));
    const isPlain = (item: Content): item is TextInline =>
        item.type === "text" &&
        !item.transform &&
        !item.revision &&
        (item.whiteSpaceCollapse === "collapse" || !/[ \t\n\r\f]/.test(item.text));
    if (!contents.every((content) => content.every(isPlain))) {
        return undefined;
    }
    const parts = contents.map((content, index) => (names[index] === "rp" ? [] : content.filter(isPlain)));
    const written: (readonly Content[])[] = [];
    let start = 0;
    for (const [index, part] of parts.entries()) {
        if (names[index] !== "rt") {
            continue;
        }
        const base = parts.slice(start, index).flat();
        const [first, ...others] = withoutEdgeSpaces(base);
        // Without its brackets, which are its first and last text
        const [guide, ...otherGuides] = withoutEdgeSpaces(names.includes("rp") ? part : part.slice(1, -1));
        if (
            typeof first?.format.size !== "number" ||
            !guide ||
            others.some(({ format, link }) => link !== first.link || !sameFormat(format, first.format)) ||
            otherGuides.some(({ format, link }) => link !== guide.link || !sameFormat(format, guide.format)) ||
            (guide.link && guide.link !== first.link)
        ) {
            return undefined;
        }
        const text = collapsedTextOf([first, ...others]);
        const ruby = collapsedTextOf([guide, ...otherGuides]);
        const [trimmedText, trimmedRuby] = [text, ruby].map((value) => value.replace(/^ | $/g, ""));
        const run = new RubyRun({ ...first.format, size: first.format.size, text: trimmedText, ruby: trimmedRuby });
        const space = { ...first, text: " " };
        const firstIndex = base.indexOf(first);
        // The spaces at the ends are kept beside the guide, and are collapsed with those next to them when they're written
        // eslint-disable-next-line functional/immutable-data
        written.push([
            ...base.slice(0, firstIndex),
            ...(text.startsWith(" ") ? [space] : []),
            { type: "atom", child: run, ...(first.link ? { link: first.link } : {}) },
            ...(text.endsWith(" ") ? [space] : []),
            ...base.slice(firstIndex + 1 + others.length),
        ]);
        start = index + 1;
    }
    return [...written, ...parts.slice(start)].flat();
};

/** The inline formatting of an inline element's content: its link, background, script, character style and revision */
const inlineOf = (
    element: Element,
    style: ComputedStyle,
    state: State,
    conversion: Conversion,
    cascaded: CascadedStyle,
): State["inline"] => {
    const link = element.name === "a" ? linkOf(element, conversion) : undefined;
    const tracked = conversion.options.trackChanges;
    const revision: Revision | undefined =
        tracked && (element.name === "ins" || element.name === "del")
            ? {
                  kind: element.name === "ins" ? "insertion" : "deletion",
                  author: tracked.author,
                  // An HTML diff's date, or the option's, or now
                  date:
                      revisionDateOf(element.attribs.datetime) ??
                      revisionDateOf(tracked.date) ??
                      new Date().toISOString().replace(/\.\d+Z$/, "Z"),
              }
            : state.inline.revision;
    const script =
        style.verticalAlign === "super" || style.verticalAlign === "sub" || typeof style.verticalAlign === "object"
            ? style.verticalAlign
            : state.inline.script;
    // A link that its CSS takes the underline off isn't underlined, though the Hyperlink style underlines it
    const removeUnderline = link ? removesUnderline(cascaded, state.style) : state.inline.removeUnderline;
    return {
        background: style.backgroundColor ?? state.inline.background,
        script,
        characterStyle: style.wordStyle ?? (link ? "Hyperlink" : state.inline.characterStyle),
        ...((link ?? state.inline.link) ? { link: link ?? state.inline.link } : {}),
        ...(revision ? { revision } : {}),
        ...(removeUnderline ? { removeUnderline } : {}),
    };
};

// A date, or a date and time, as HTML's `datetime` and ISO 8601 write them, with an offset from UTC or not
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;

/**
 * A tracked change's date and time as Word writes them, such as `2026-10-13T09:30:00Z`, from a date, or a date and
 * time, in UTC when it has an offset, and as it is when it hasn't, as Word writes its own. Undefined for any other
 * text, or a date there isn't, such as the 30th of February, as Word can't open a document with it.
 */
const revisionDateOf = (text: string | undefined): string | undefined => {
    const parts = DATE_TIME.exec(text?.trim() ?? "");
    if (!parts) {
        return undefined;
    }
    const [year, month, day, hour, minute, second] = parts.slice(1, 7).map((part) => Number(part ?? 0));
    const zone = parts[7]?.toUpperCase() ?? "Z";
    const offset = zone === "Z" ? 0 : (zone.startsWith("-") ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)));
    const time = Date.UTC(year, month - 1, day, hour, minute, second);
    const date = new Date(time);
    const exists =
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day &&
        hour < 24 &&
        minute < 60 &&
        second < 60;
    return exists ? new Date(time - offset * 60_000).toISOString().replace(/\.\d+Z$/, "Z") : undefined;
};

/**
 * Where a link goes, with its title as the ScreenTip Word shows over it, or undefined, with a warning, for an address
 * that could run code, as it is written or resolved, after the tabs and new lines a URL parser leaves out, as in
 * `java&#9;script:`
 */
const linkOf = (element: Element, conversion: Conversion): Link | undefined => {
    const href = hrefOf(element);
    if (href === undefined || href === "") {
        return undefined;
    }
    // A browser shows no tooltip for a title with no text in it
    const title = element.attribs.title ?? "";
    const tooltip = title.trim() ? { tooltip: title } : {};
    if (href.startsWith("#")) {
        // Every link in the document to an id has a bookmark name, but notes' references, which aren't links
        const anchor = conversion.bookmarks.get(decodeFragment(href.slice(1)));
        return anchor === undefined ? undefined : { anchor, ...tooltip };
    }
    const resolved = resolveUrl(href, conversion.options.baseUrl) ?? href;
    if (UNSAFE_LINK.test(href) || UNSAFE_LINK.test(resolved)) {
        conversion.warn({
            code: "unsafe-link",
            message: `The link to "${href.slice(0, 60)}" could run code, so its text is kept without it`,
        });
        return undefined;
    }
    return { href: resolved, ...tooltip };
};

/**
 * Reads a note, when an element is one, into the paragraphs and tables its references' footnotes or endnotes have, in
 * the style of Word's notes. They aren't indented, or in the lists and links the note is in, and start with a space
 * after the note's number, as Word's do, without the spaces around the HTML's mark and its link back.
 *
 * A note starts and ends with a paragraph, as Word's do. One that starts with a table has a paragraph above it, which
 * its number is in, and one that ends with a table has a paragraph below it: the line Word adds there, which is then in
 * the note's style rather than Normal, so it is as tall as the note's other lines.
 *
 * @returns Whether the element is a note, which is left out where it is
 */
const readNote = (element: Element, style: ComputedStyle, state: State, conversion: Conversion): boolean => {
    const note = conversion.notes.notes.get(element);
    if (note === undefined) {
        return false;
    }
    const textStyle = note.kind === "endnote" ? "EndnoteText" : "FootnoteText";
    const { blocks: read, bookmarks } = withoutBookmarks(
        readBlock(element, style, { ...state, inline: {}, flow: { indentLeft: 0, indentRight: 0 } }, conversion, { box: false }),
    );
    const blocks = blocksOfNote(read, textStyle);
    const written: readonly (ParagraphBlock | TableBlock)[] = [
        ...(blocks[0]?.type === "paragraph" ? [] : [emptyParagraph(textStyle)]),
        ...blocks,
        ...(blocks[blocks.length - 1]?.type === "table" ? [emptyParagraph(textStyle)] : []),
    ];
    // A link to the note, other than its references, goes to the start of the footnote
    const start = [...bookmarkOf(element, conversion), ...bookmarks];
    const space: Inline = { type: "text", text: " ", format: {}, whiteSpaceCollapse: "preserve" };
    // eslint-disable-next-line functional/immutable-data
    note.content = written.map((block, index) => {
        if (block.type === "table") {
            return block;
        }
        const started = index === 0 ? trimmed(block.content, "start") : block.content;
        const content = index === written.length - 1 ? trimmed(started, "end") : started;
        return { ...block, content: index === 0 ? [space, ...start, ...content] : content };
    });
    return true;
};

/** An empty paragraph in a style */
const emptyParagraph = (style: string): ParagraphBlock => ({ type: "paragraph", format: { style }, content: [] });

/**
 * A note's paragraphs and tables, without its breaks, as notes have none. Its paragraphs, and those of its tables'
 * cells, are in the note's style, unless they have a style of their own, as Word's are.
 *
 * A cell ends with a paragraph, which docx adds, in Normal, to one that is empty or ends with a table. In a note it is
 * added here instead, in the note's style, so the cell's last line is as tall as the note's others.
 */
const blocksOfNote = (blocks: readonly Block[], textStyle: string): readonly (ParagraphBlock | TableBlock)[] =>
    blocks.flatMap((block): readonly (ParagraphBlock | TableBlock)[] => {
        if (block.type === "block-break") {
            return [];
        }
        if (block.type === "paragraph") {
            return [block.format.style || block.format.heading ? block : { ...block, format: { ...block.format, style: textStyle } }];
        }
        return [
            {
                ...block,
                rows: block.rows.map((row) => ({
                    ...row,
                    cells: row.cells.map((cell) => {
                        const content = blocksOfNote(cell.content, textStyle);
                        return {
                            ...cell,
                            content: content[content.length - 1]?.type === "paragraph" ? content : [...content, emptyParagraph(textStyle)],
                        };
                    }),
                })),
            },
        ];
    });

/** Content without the spaces at its start or end, which leaves out text that is only spaces, and keeps bookmarks */
const trimmed = (content: readonly Inline[], edge: "start" | "end"): readonly Inline[] => {
    const items = edge === "start" ? content : [...content].reverse();
    const index = items.findIndex((other) => other.type !== "bookmark" && (other.type !== "text" || /\S/.test(other.text)));
    if (index === -1) {
        return items.filter((other) => other.type === "bookmark");
    }
    const item = items[index];
    const kept = [
        ...items.slice(0, index).filter((other) => other.type === "bookmark"),
        item.type === "text" ? { ...item, text: edge === "start" ? item.text.replace(/^\s+/, "") : item.text.replace(/\s+$/, "") } : item,
        ...items.slice(index + 1),
    ];
    return edge === "start" ? kept : [...kept].reverse();
};

/**
 * An image, or other content of its own, inline, or in a paragraph of its own when it is a block. Its `auto` margins align
 * it, or else what aligns the blocks in the block it is in, which is `align` or a `<center>`. CSS's `text-align` and
 * `text-indent` are only for the lines of text, which a block isn't in
 */
const placed = (
    content: Inline,
    style: ComputedStyle,
    state: State,
    align: ComputedStyle["textAlign"] = state.style.blockAlign,
): readonly Content[] => {
    if (!isBlockDisplay(style.display) || style.float) {
        return [content];
    }
    const blockStyle = { ...state.style, wordStyle: style.wordStyle, textAlign: sideOf(style) ?? align, textIndent: undefined };
    const format = paragraphFormatOf(blockStyle, state.flow, listIndentOf(state.flow));
    return withBreaks(style, withMargins(style, { type: "paragraph", format, content: [content] }));
};

/** Math, as a Word equation, or its text, with a warning, if it can't be read */
const mathContent = (
    element: Element,
    style: ComputedStyle,
    state: State,
    conversion: Conversion,
    read: () => ReturnType<typeof latexToMath>,
    text: string,
): readonly Content[] => {
    try {
        const equation = atom(new MathElement({ children: read() }), state);
        return element.attribs.display === "block"
            ? placed(equation, { ...style, display: "block" }, state, state.style.textAlign)
            : placed(equation, style, state, state.style.textAlign);
    } catch (error) {
        conversion.warn({
            code: "invalid-math",
            message: `The math "${text.trim().slice(0, 60)}" can't be read, so its text is kept: ${(error as Error).message}`,
        });
        return [textItem(text, state)];
    }
};

/** A checkbox or radio button as a checkbox, and other inputs as their values */
const inputOf = (element: Element, state: State): readonly Content[] => {
    const type = (element.attribs.type ?? "text").toLowerCase();
    const checked = element.attribs.checked !== undefined;
    // A browser's checkboxes have a margin, so there is space between them and the text after them
    if (type === "checkbox") {
        return [atom(new CheckBox({ checked }), state), textItem(" ", state)];
    }
    if (type === "radio") {
        return [
            atom(
                new CheckBox({
                    checked,
                    checkedState: { value: "25C9", font: "Segoe UI Symbol" },
                    uncheckedState: { value: "25CB", font: "Segoe UI Symbol" },
                }),
                state,
            ),
            textItem(" ", state),
        ];
    }
    const value = element.attribs.value ?? "";
    return type === "hidden" || value === "" ? [] : [textItem(value, state)];
};

/** A horizontal rule: a paragraph with a line under it, of its CSS colour and thickness, or Word's own */
const horizontalRuleOf = (style: ComputedStyle, state: State): ParagraphFormat => {
    const format: ParagraphFormat = {
        ...paragraphFormatOf({ ...state.style, wordStyle: style.wordStyle }, state.flow, listIndentOf(state.flow)),
        // The rule is under an empty line of text, which would add to its margin, so it's made a point high
        ...(style.margin.top === undefined ? {} : { spacing: { line: 20, lineRule: LineRuleType.EXACT } }),
    };
    const side = style.border.top ?? style.border.bottom;
    const color = side?.color ?? style.backgroundColor;
    if (!side && !style.backgroundColor) {
        return { ...format, thematicBreak: true };
    }
    const width = side?.width ?? (style.height && "points" in style.height ? style.height.points : 0.75);
    return { ...format, border: { bottom: borderOf({ style: side?.style ?? "solid", width, color: color! }) } };
};

/** The borders of a block, as Word's paragraph borders, with the block's padding as the space inside them */
const paragraphBordersOf = (style: ComputedStyle): ParagraphFormat["border"] | undefined => {
    const sides = SIDES.filter((side) => style.border[side]);
    return sides.length === 0
        ? undefined
        : Object.fromEntries(sides.map((side) => [side, borderOf(style.border[side]!, style.padding[side])]));
};

/**
 * Reads a block: its content, in paragraphs of its format, with the indents of its margins and padding, its
 * background and its borders, its margins above and below it, and its page breaks. Bookmarks that it has no paragraph
 * for are after its blocks, to go in the next paragraph after it.
 *
 * @param box - Whether the block's own margins, padding, background and borders are its paragraphs', which a table
 * cell's aren't, as the cell has them
 * @param readChildren - Reads the block's content, which a list reads as its items
 */
const readBlock = (
    element: Element,
    style: ComputedStyle,
    state: State,
    conversion: Conversion,
    {
        box = true,
        readChildren = readNodes,
        padding = true,
    }: { readonly box?: boolean; readonly readChildren?: typeof readNodes; readonly padding?: boolean } = {},
): readonly (Block | BookmarkInline)[] => {
    const borders = box ? paragraphBordersOf(style) : undefined;
    // Padding inside a border is the space between it and the text, rather than an indent
    const inset = (side: "left" | "right"): number =>
        box ? points(style.margin[side]) + (padding && !style.border[side] ? style.padding[side] : 0) : 0;
    const heading =
        HEADINGS[element.name] ?? (element.attribs.role === "heading" ? HEADINGS[`h${element.attribs["aria-level"] ?? "2"}`] : undefined);
    const isList = element.name === "li" || readChildren !== readNodes;
    const flow: Flow = {
        ...state.flow,
        indentLeft: state.flow.indentLeft + inset("left"),
        indentRight: state.flow.indentRight + inset("right"),
        background: box ? (style.backgroundColor ?? state.flow.background) : state.flow.background,
        borders: borders ?? state.flow.borders,
        // The style of a list or an item isn't for all of the paragraphs in it, as a style such as List Bullet has a bullet
        wordStyle: style.wordStyle ? (isList ? undefined : style.wordStyle) : heading ? undefined : state.flow.wordStyle,
    };
    // A link and a tracked change go on into the blocks in them, as does the link's character style
    const { link, revision, characterStyle, removeUnderline } = state.inline;
    const inner = stateIn(style, state, { link, revision, ...(link ? { characterStyle, removeUnderline } : {}) }, flow);
    const contents = readChildren(element.children, inner, conversion);
    const format: ParagraphFormat = {
        ...paragraphFormatOf(style, flow, listIndentOf(flow)),
        ...(heading && !style.wordStyle ? { heading } : {}),
    };
    let { blocks, bookmarks } = withoutBookmarks(toBlocks(contents, format));
    if (blocks.length === 0 && PARAGRAPHS.has(element.name)) {
        blocks = [{ type: "paragraph", format, content: bookmarks }];
        bookmarks = [];
    }

    if (box) {
        const before = twips(Math.max(points(style.margin.top) + (style.border.top ? 0 : style.padding.top), 0));
        const after = twips(Math.max(points(style.margin.bottom) + (style.border.bottom ? 0 : style.padding.bottom), 0));
        // A margin of 0 takes off the space that the Word style of the block's own paragraphs has. The blocks in it have margins
        // of their own, or their style's space when the HTML gives them none
        const isOwn = (edge: "before" | "after"): boolean => {
            const index = edgeOf(blocks, edge);
            return index !== -1 && blocks[index].type === "paragraph" && blocks[index].format === format;
        };
        const noSpace = {
            before: before === 0 && style.margin.top === 0 && isOwn("before"),
            after: after === 0 && style.margin.bottom === 0 && isOwn("after"),
        };
        // The block's margin joins that of the first or last block in it, as in a browser, when nothing is between them
        const { height, minHeight } = style;
        // Margins stay in a <fieldset> whatever its display
        const containsMargins = style.containsMargins || element.name === "fieldset";
        const hasHeight = [height, minHeight].some((size) => size && "points" in size && size.points > 0);
        const joins = {
            before: !containsMargins && !style.border.top && style.padding.top === 0,
            after: !containsMargins && !style.border.bottom && style.padding.bottom === 0 && !hasHeight,
        };
        // Those of a block that floats or is positioned don't join the margins of the block it is in
        const isInFlow = !style.float && !style.position;
        const margin = (side: "top" | "bottom"): number => (isInFlow ? twips(Math.max(points(style.margin[side]), 0)) : 0);
        blocks = spacedAt(blocks, "before", { space: before, margin: margin("top"), joins: joins.before, always: noSpace.before });
        blocks = spacedAt(blocks, "after", {
            space: after,
            margin: margin("bottom"),
            joins: joins.after,
            always: noSpace.after,
            isOutOfFlow: !isInFlow,
        });
    }
    if (style.breakInside === "avoid") {
        blocks = blocks.map((block, index) =>
            block.type === "paragraph"
                ? { ...block, format: { ...block.format, keepLines: true, ...(index < blocks.length - 1 ? { keepNext: true } : {}) } }
                : block,
        );
    }
    return [...withBreaks(style, blocks), ...bookmarks];
};

/** The index of the first or last paragraph or table of content, or -1 if there is none */
const edgeOf = (content: readonly Content[], edge: "before" | "after"): number => {
    const blocks = content.map(({ type }) => type === "paragraph" || type === "table");
    return edge === "before" ? blocks.indexOf(true) : blocks.lastIndexOf(true);
};

/**
 * Blocks with the space of the block they are in added before the first paragraph or table, or after the last. A table
 * keeps its space for the paragraph next to it, as it has none of its own in Word.
 *
 * @param space - The space, with the block's margin and padding
 * @param margin - How much of it is a margin that can join those of the blocks around the block
 * @param joins - Whether the space joins the paragraph's margin, so the larger of the two is written, rather than both
 * @param always - Whether no space is written too
 * @param isOutOfFlow - Whether the block floats or is positioned, which the paragraph that ends it is marked with
 */
const spacedAt = <T extends Content>(
    blocks: readonly T[],
    edge: "before" | "after",
    {
        space,
        margin,
        joins,
        always,
        isOutOfFlow = false,
    }: {
        readonly space: number;
        readonly margin: number;
        readonly joins: boolean;
        readonly always: boolean;
        readonly isOutOfFlow?: boolean;
    },
): readonly (T | Block)[] => {
    const index = edgeOf(blocks, edge);
    const block = blocks[index] as ParagraphBlock | TableBlock | undefined;
    if (block === undefined) {
        return blocks;
    }
    const joined = joins ? (block.margin?.[edge] ?? 0) : 0;
    const own = block.type === "paragraph" ? block.format.spacing : block.spacing;
    const spacing = { ...own, [edge]: (own?.[edge] ?? 0) + Math.max(space - joined, 0) };
    const spaced: Block = {
        ...block,
        ...(space > 0 || always ? (block.type === "paragraph" ? { format: { ...block.format, spacing } } : { spacing }) : {}),
        margin: { ...block.margin, [edge]: Math.max(joined, margin) },
        ...(isOutOfFlow && block.type === "paragraph" ? { isOutOfFlow } : {}),
    };
    return [...blocks.slice(0, index), spaced, ...blocks.slice(index + 1)];
};

/** An item's checkbox, for the lists of to-dos that Quill and Lexical write without an `<input>` */
const checkboxOf = (item: Element): boolean | undefined => {
    const quill = item.attribs["data-list"];
    if (quill === "checked" || quill === "unchecked") {
        return quill === "checked";
    }
    if (item.attribs.role === "checkbox") {
        return item.attribs["aria-checked"] === "true";
    }
    const list = item.parent as Element | null;
    const checked = list?.attribs?.["data-checked"];
    return checked === undefined || list?.attribs["data-type"] === "taskList" ? undefined : checked === "true";
};

/** Whether an item of a list has nothing but lists in it */
const isListWrapper = (item: Element): boolean =>
    elementsOf(item).length > 0 &&
    item.children.every((child) => (isElement(child) ? LISTS.has(child.name) : child.type !== "text" || !/\S/.test(child.data)));

// The numbers of Quill's numbered lists at each depth, as its style sheet numbers them
const QUILL_NUMBERS = ["decimal", "lower-alpha", "lower-roman"];

/** The depth of an item of a list that Quill writes flat, with its classes for how far in it is */
const quillIndentOf = (item: Element): number => Number(/(?:^|\s)ql-indent-(\d+)(?:\s|$)/.exec(item.attribs.class ?? "")?.[1] ?? 0);

/**
 * Reads a list: its items, each a list item of its own paragraphs, at the list's depth, numbered from its start,
 * or the other way for a reversed list. Quill's lists, which are flat, have their items' depths from their classes,
 * and each item's kind from its `data-list`.
 */
const readList = (element: Element, style: ComputedStyle, state: State, conversion: Conversion): readonly (Block | BookmarkInline)[] => {
    const depth = Math.min(state.flow.listDepth === undefined ? 0 : state.flow.listDepth + 1, DEEPEST_LEVEL);
    const items = elementsOf(element).filter((child) => child.name === "li");
    const ordered = element.name === "ol";
    const reversed = ordered && element.attribs.reversed !== undefined;
    const startAttribute = Number.parseInt(element.attribs.start ?? "", 10);
    let itemNumber = ordered && !Number.isNaN(startAttribute) ? startAttribute : reversed ? items.length : 1;
    // The list each depth's items are in: a list starts again where its kind changes, as in Quill's flat lists
    let lists = new Map<number, { readonly kind: string; readonly list: object }>();

    const readChildren = (children: readonly ChildNode[], inner: State): readonly Content[] =>
        children.flatMap((child): readonly Content[] => {
            if (!isElement(child) || child.name !== "li") {
                return readNode(child, { ...inner, flow: { ...inner.flow, listDepth: depth } }, conversion);
            }
            const itemStyle = computeStyle(conversion.cascade(child, inner.style.customProperties), inner.style, child.attribs.lang);
            if (itemStyle.display === "none" || readNote(child, itemStyle, inner, conversion)) {
                return [];
            }
            if (isListWrapper(child)) {
                // An item with only lists in it, as Lexical writes a list in a list, has no number or bullet of its own
                const wrapped = readBlock(child, itemStyle, { ...inner, flow: { ...inner.flow, listDepth: depth } }, conversion);
                return withBookmark(child, wrapped, conversion);
            }
            const value = Number.parseInt(child.attribs.value ?? "", 10);
            // Lexical gives every item its value, which only starts the list again where it isn't the next number
            const restart = ordered && !Number.isNaN(value) && value !== itemNumber;
            itemNumber = restart ? value : itemNumber;
            const quill = child.attribs["data-list"];
            const itemDepth = Math.min(depth + quillIndentOf(child), DEEPEST_LEVEL);
            const checkbox = checkboxOf(child);
            const listStyleType =
                checkbox !== undefined
                    ? "none"
                    : quill === "bullet"
                      ? "disc"
                      : quill === "ordered"
                        ? QUILL_NUMBERS[itemDepth % QUILL_NUMBERS.length]
                        : itemStyle.listStyleType;
            // Only the list's own items are numbered from its start; Quill's deeper ones start at 1
            const level = listLevelOf(listStyleType, itemDepth, itemDepth === depth ? itemNumber : 1);
            const kind = `${level.format} ${level.text}`;
            const current = lists.get(itemDepth);
            const list = current && current.kind === kind && !restart && !reversed ? current.list : {};
            lists = new Map([...lists].filter(([listDepth]) => listDepth < itemDepth));
            // eslint-disable-next-line functional/immutable-data
            lists.set(itemDepth, { kind, list });
            itemNumber += itemDepth !== depth ? 0 : reversed ? -1 : 1;
            return withBookmark(
                child,
                readItem(
                    child,
                    itemStyle,
                    { ...inner, flow: { ...inner.flow, listDepth: itemDepth } },
                    conversion,
                    { depth: itemDepth, level, list },
                    checkbox,
                ),
                conversion,
            );
        });

    // A list's padding is the room for its bullets, which Word's levels have
    return readBlock(element, style, { ...state, flow: { ...state.flow, listDepth: depth } }, conversion, { readChildren, padding: false });
};

/** Reads a list item: its paragraphs, the first of which starts it, and its checkbox, if it has one */
const readItem = (
    element: Element,
    style: ComputedStyle,
    state: State,
    conversion: Conversion,
    item: ListItem,
    checkbox: boolean | undefined,
): readonly Block[] => {
    const readChildren = (children: readonly ChildNode[], inner: State): readonly Content[] => [
        ...(checkbox === undefined ? [] : [atom(new CheckBox({ checked: checkbox }), inner), textItem(" ", inner)]),
        ...readNodes(children, inner, conversion),
    ];
    const { blocks, bookmarks } = withoutBookmarks(readBlock(element, style, state, conversion, { readChildren }));
    const firstIndex = blocks.findIndex((block) => block.type !== "block-break");
    const first = blocks[firstIndex] as Block | undefined;
    // The item's paragraph is indented by its list's level, unless it is in an indented block, which adds to it
    const marked = (paragraph: ParagraphBlock): ParagraphBlock => {
        const { indent, ...format } = paragraph.format;
        const indentStart = twips(indentsOf(state.flow, format.bidirectional === true).start);
        return {
            ...paragraph,
            format:
                indentStart === 0 && !indent?.right
                    ? format
                    : {
                          ...format,
                          indent: {
                              left: indentStart + LIST_INDENT * (item.depth + 1),
                              hanging: HANGING,
                              ...(indent?.right ? { right: indent.right } : {}),
                          },
                      },
            item,
        };
    };
    return first?.type === "paragraph"
        ? [...blocks.slice(0, firstIndex), marked(first), ...blocks.slice(firstIndex + 1)]
        : [marked({ type: "paragraph", format: paragraphFormatOf(style, state.flow, 0), content: bookmarks }), ...blocks];
};

/** Reads an item that isn't in a list, such as an `<li>` on its own, or a paragraph that Word's HTML puts in a list */
const readStrayItem = (element: Element, style: ComputedStyle, state: State, conversion: Conversion): readonly Block[] => {
    const word = /mso-list:\s*(l\d+)\s+level(\d+)(?:\s+lfo(\d+)\b)?/i.exec(element.attribs.style ?? "");
    const depth = word
        ? Math.min(Number(word[2]) - 1, DEEPEST_LEVEL)
        : Math.min(state.flow.listDepth === undefined ? 0 : state.flow.listDepth + 1, DEEPEST_LEVEL);
    // Word's HTML has each item's number or bullet in the paragraph, in an element that is left out, from which the
    // list's kind and start are read
    const key = word ? `${word[1]} ${depth}` : undefined;
    // A list that is numbered from the start again is another instance (`lfo`) of the same list. An instance that goes on
    // from the one before it is read as one list with it
    const instance = `${key} ${word?.[3] ?? ""}`;
    const own = conversion.wordLists.get(instance);
    const before = own ?? (key === undefined ? undefined : conversion.wordLists.get(key));
    // The lists that the item's list is in, from the first, whose levels are those of their last items
    const above = word
        ? Array.from(
              { length: depth },
              (_, index) =>
                  conversion.wordLists.get(`${word[1]} ${index} ${word[3] ?? ""}`) ?? conversion.wordLists.get(`${word[1]} ${index}`),
          )
        : [];
    const { level, outline } = word
        ? wordListLevelOf(
              element,
              depth,
              above.map((outer) => outer?.level),
              before?.level,
          )
        : { level: listLevelOf(style.listStyleType, depth, 1), outline: undefined };
    const restarts = !own && level.start === 1 && level.format !== LevelFormat.BULLET;
    const list = (restarts ? undefined : before) ?? {};
    // eslint-disable-next-line functional/immutable-data
    list.level = level;
    if (key !== undefined) {
        // eslint-disable-next-line functional/immutable-data
        conversion.wordLists.set(key, list).set(instance, list);
    }
    return readItem(
        element,
        style,
        { ...state, flow: { ...state.flow, listDepth: depth } },
        conversion,
        {
            depth,
            level,
            list,
            ...(outline ? { outline: { text: outline, above } } : {}),
        },
        checkboxOf(element),
    );
};

// The fonts Word's bullets are in, some of which are letters in the HTML, such as the o of its second level
const BULLET_FONT = /(?:^|;)\s*font-family:\s*["']?(?:symbol|wingdings|webdings|courier\s+new)/i;
// More than the text of any list item's number
const LONGEST_MARKER = 255;
// A number and nothing else, which an item's first word has to be to be its number when it has no element for one
const NUMBER_ALONE = /^(?:\d+|([a-z])\1*|[ivxlcdm]+)[.)]?$/i;
// A list item's last number, with what is before it, such as the 1. of 1.2 or Article, and after it, such as a bracket
const NUMERAL = /^(.*?)(\d+)((?![a-z])\D*)$/i;
// A letter, a letter repeated, as Word has aa after z, or a Roman numeral, that isn't in a word
const LETTERS = /^((?:.*[^\p{L}\p{N}])?)([a-z]|([a-z])\3+|[ivxlcdm]+)([^\p{L}\p{N}]*)$/iu;

/**
 * The `list-style-type` and value of an item's number: a numeral, a Roman numeral or a letter. The level of the item before
 * it, if it has one, tells a letter from a Roman numeral
 */
const numberOf = (numeral: string, before?: ListItem["level"]): readonly [string, number] => {
    if (/^\d/.test(numeral)) {
        return [/^0\d/.test(numeral) ? "decimal-leading-zero" : "decimal", Number(numeral)];
    }
    const letterCase = numeral === numeral.toLowerCase() ? "lower" : "upper";
    // Word has aa after z, and then bb
    const isRepeated = /^([a-z])\1*$/i.test(numeral);
    const position = 26 * (numeral.length - 1) + numeral.toLowerCase().charCodeAt(0) - 96;
    // A letter on its own is a letter, as a list of letters is more usual than one of Roman numerals from 50, but i is 1, and
    // more letters are a Roman numeral. In a list that has had items, they are what the item before has, if they follow it
    const followsLetter = (before?.format.endsWith("Letter") ?? false) && position - 1 === before?.start;
    const isLetter = isRepeated && !before?.format.endsWith("Roman") && (followsLetter || /^[a-hj-z]$/i.test(numeral));
    return /^[ivxlcdm]+$/i.test(numeral) && !isLetter ? [`${letterCase}-roman`, romanValue(numeral)] : [`${letterCase}-alpha`, position];
};

/**
 * The level of a list in Word's HTML, from the number or bullet of its item, such as `3.`, `iv)`, `1.2`, `Article 1` or `•`,
 * the levels above it, and the level of the item before it, if it has one. When the item's number has those of all the levels
 * above in it, `outline` is the level's text with theirs in it, as in `%1.%2`
 */
const wordListLevelOf = (
    item: Element,
    depth: number,
    above: readonly (ListItem["level"] | undefined)[],
    before?: ListItem["level"],
): { readonly level: ListItem["level"]; readonly outline?: string } => {
    const ignored = descendantsOf(item).find((element) => /mso-list:\s*ignore/i.test(element.attribs.style ?? ""));
    const marker = ignored ? textOf(ignored).trim().replace(/\s+/g, " ") : textOf(item).trim().split(/\s/)[0];
    const isBullet =
        marker.length === 1 &&
        [ignored, ignored?.parent].some((node) => node && isElement(node) && BULLET_FONT.test(node.attribs.style ?? ""));
    // Without an element for the number, the item's first word is only its number if it is nothing else, unlike COVID19. Text
    // too long to be a number isn't searched for one, which would be slow
    const canBeNumber = !isBullet && marker.length <= LONGEST_MARKER && (ignored !== undefined || NUMBER_ALONE.test(marker));
    const numeral = canBeNumber ? NUMERAL.exec(marker) : null;
    const letters = canBeNumber ? LETTERS.exec(marker) : null;
    // Under another level, the numeral before a letter is that level's, as in 1.a)
    const parts = letters && (depth > 0 || !numeral) ? [letters[0], letters[1], letters[2], letters[4]] : numeral;
    if (!parts) {
        return { level: listLevelOf("disc", depth, 1) };
    }
    const [, textBefore, ownNumber, textAfter] = parts;
    const [type, start] = numberOf(ownNumber, before);
    const levelText = (prefix: string): string => `${prefix}%${depth + 1}${textAfter}`;
    const level = { ...listLevelOf(type, depth, start), text: levelText(textBefore) };
    // The numbers before it are those of the levels above when they are the same, in order, so 1.2. before the last number of
    // 1.2.3 is %1.%2., but 2026 in Section 2026.1 is only text
    const numbers = textBefore.match(/\d+/g) ?? [];
    const isOutline = depth > 0 && numbers.length === depth && numbers.every((digits, index) => digits === String(above[index]?.start));
    const around = textBefore.split(/\d+/);
    return isOutline ? { level, outline: levelText(around.reduce((text, next, index) => `${text}%${index}${next}`)) } : { level };
};

const romanValue = (roman: string): number => {
    const values: Readonly<Record<string, number>> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
    const digits = [...roman.toLowerCase()].map((digit) => values[digit]);
    return digits.reduce((total, value, index) => total + (value < (digits[index + 1] ?? 0) ? -value : value), 0);
};

/** Whether a table or its cells say what their borders are, in their CSS or attributes. A style that isn't valid says nothing */
const hasBorders = (cascaded: CascadedStyle): boolean =>
    SIDES.some((side) =>
        cascaded.values.get(`border-${side}-style`)?.some((value) => borderStyleOf(value) !== undefined || isCssWideKeyword(value)),
    );

/** The side of the page that a box's `float` or its `auto` margins put it on, or undefined if they put it on none */
const sideOf = ({ float, margin: { left, right } }: ComputedStyle): "left" | "center" | "right" | undefined =>
    float ?? (left === "auto" ? (right === "auto" ? "center" : "right") : right === "auto" ? "left" : undefined);

/** The break where two are, which is a page break if either is */
const pageOr = (a: ComputedStyle["breakBefore"], b: ComputedStyle["breakBefore"]): ComputedStyle["breakBefore"] =>
    a === "page" || b === "page" ? "page" : (a ?? b);

/** Whether a table is in the `<figure class="table">` that CKEditor 5 writes around each one */
const isInTableFigure = ({ parent }: Element): boolean =>
    parent !== null && isElement(parent) && parent.name === "figure" && hasClass(parent, "table");

/**
 * Reads a table, with the cells of its rows placed as HTML places them: each in the first column of its row that a
 * cell above doesn't span, spanning the columns and rows it says, within its rows' group. Rows with fewer cells are
 * given empty ones, so each row has as many columns as the table. Its caption is a paragraph before it, or after it when its
 * `caption-side` is `bottom`.
 */
const readTable = (element: Element, style: ComputedStyle, state: State, conversion: Conversion): readonly Content[] => {
    const inner = stateIn(style, state, {}, { indentLeft: 0, indentRight: 0 });
    const children = elementsOf(element);
    // Word reads the left and right of a table's alignment, indent and borders, and of its cells' borders, as its start and
    // end, which are on the right and the left of the page when the table is right-to-left (ECMA-376 17.4.1)
    const rightToLeft = style.direction === "rtl";
    const pageSides = {
        top: "top",
        right: rightToLeft ? "left" : "right",
        bottom: "bottom",
        left: rightToLeft ? "right" : "left",
    } as const;
    const styleOf = (child: Element, parent: State): State => {
        const childStyle = computeStyle(conversion.cascade(child, parent.style.customProperties), parent.style, child.attribs.lang);
        return stateIn(childStyle, parent, {});
    };

    const caption = children.find((child) => child.name === "caption");
    const captionStyle = caption && styleOf(caption, inner).style;
    const isBelow = captionStyle?.captionSide === "bottom";
    const captionBlocks = captionStyle
        ? withBookmark(caption, readBlock(caption, captionStyle, inner, conversion), conversion).map((block) =>
              // A caption above the table is kept on its page
              block.type === "paragraph" && !isBelow ? { ...block, format: { ...block.format, keepNext: true } } : block,
          )
        : [];

    // The parser puts each row in a group, a <tbody> if the HTML has none
    const groups = children.filter((child) => ["thead", "tbody", "tfoot"].includes(child.name));
    const head = groups.find((group) => group.name === "thead");
    const foot = groups.find((group) => group.name === "tfoot");
    const ordered = [...(head ? [head] : []), ...groups.filter((group) => group !== head && group !== foot), ...(foot ? [foot] : [])];

    let borders = hasBorders(conversion.cascade(element, style.customProperties));
    // Each cell's place: its row, its column, and how many it spans
    const cellsInGrid: {
        readonly row: number;
        readonly column: number;
        /** The style of its row's group */
        readonly groupStyle: ComputedStyle;
        readonly element: Element;
        readonly state: State;
        readonly columns: number;
        readonly rows: number;
        readonly bookmarks: readonly BookmarkInline[];
    }[] = [];
    const rowStates: {
        readonly state: State;
        readonly header: boolean;
        readonly cells: number;
        /** The row group's style, and the first and last of its rows */
        readonly group: { readonly style: ComputedStyle; readonly first: number; readonly last: number };
    }[] = [];
    const taken = new Set<string>();
    // The last column that a cell starts in, and how many columns the cells span
    let lastStart = 0;
    let spanned = 0;
    // The bookmarks of column groups, row groups and rows, which go in the next cell
    let bookmarks = children.filter(({ name }) => name === "colgroup").flatMap((group) => bookmarkOf(group, conversion));

    for (const group of ordered) {
        const groupState = styleOf(group, inner);
        if (groupState.style.display === "none") {
            continue;
        }
        bookmarks = [...bookmarks, ...bookmarkOf(group, conversion)];
        const groupRows = elementsOf(group)
            .filter((child) => child.name === "tr")
            .map((row) => ({ row, state: styleOf(row, groupState) }))
            .filter((row) => row.state.style.display !== "none");
        const firstRow = rowStates.length;
        const groupOfRows = { style: groupState.style, first: firstRow, last: firstRow + groupRows.length - 1 };
        // Rows and row groups have no borders unless the table's are collapsed
        borders = borders || (style.bordersCollapse && hasBorders(conversion.cascade(group, inner.style.customProperties)));
        for (const [rowIndex, { row, state: rowState }] of groupRows.entries()) {
            const rowNumber = firstRow + rowIndex;
            bookmarks = [...bookmarks, ...bookmarkOf(row, conversion)];
            borders = borders || (style.bordersCollapse && hasBorders(conversion.cascade(row, groupState.style.customProperties)));
            let column = 0;
            const cells = elementsOf(row).filter((cell) => cell.name === "td" || cell.name === "th");
            for (const cell of cells) {
                const cellState = styleOf(cell, rowState);
                if (cellState.style.display === "none") {
                    continue;
                }
                borders = borders || hasBorders(conversion.cascade(cell, rowState.style.customProperties));
                while (taken.has(`${rowNumber} ${column}`)) {
                    column++;
                }
                const columns = Math.min(Math.max(Number.parseInt(cell.attribs.colspan ?? "1", 10) || 1, 1), 1000);
                const rowSpan = Number.parseInt(cell.attribs.rowspan ?? "1", 10);
                // A row span of 0 spans the rest of the group, and no span goes past it
                const rowsLeft = groupRows.length - rowIndex;
                const spannedRows =
                    Number.isNaN(rowSpan) || rowSpan < 0 ? 1 : rowSpan === 0 ? rowsLeft : Math.min(rowSpan, rowsLeft, 65534);
                for (let spannedRow = 0; spannedRow < spannedRows; spannedRow++) {
                    for (let spannedColumn = 0; spannedColumn < columns; spannedColumn++) {
                        // eslint-disable-next-line functional/immutable-data
                        taken.add(`${rowNumber + spannedRow} ${column + spannedColumn}`);
                    }
                }
                // eslint-disable-next-line functional/immutable-data
                cellsInGrid.push({
                    row: rowNumber,
                    column,
                    groupStyle: groupState.style,
                    element: cell,
                    state: cellState,
                    columns,
                    rows: spannedRows,
                    bookmarks: [...bookmarks, ...bookmarkOf(cell, conversion)],
                });
                bookmarks = [];
                lastStart = Math.max(lastStart, column);
                column += columns;
                spanned = Math.max(spanned, column);
            }
            const header =
                group === head ||
                (head === undefined &&
                    rowNumber === rowStates.length &&
                    cells.length > 0 &&
                    cells.every((cell) => cell.name === "th") &&
                    rowStates.every((other) => other.header));
            // eslint-disable-next-line functional/immutable-data
            rowStates.push({ state: rowState, header, cells: cells.length, group: groupOfRows });
        }
    }

    if (spanned === 0) {
        return [...captionBlocks, ...bookmarks];
    }

    // Cells can span more columns than the table has, such as with colspan="100%", which is 100. As in browsers, the columns
    // after the last that a cell starts in are left out, unless a <col> gives them a width, or every row reaches them, as they
    // are what the other columns are sized by. Word doesn't open a file that has a row with more than 63 cells, and the other
    // rows would have an empty cell for each of them
    const rowEnds = rowStates.map((_, row) => {
        let end = 0;
        while (taken.has(`${row} ${end}`)) {
            end++;
        }
        return end;
    });
    const reached = rowEnds.reduce((least, end) => (end === 0 ? least : Math.min(least, end)), spanned);
    const lastUsed = reached > 63 ? lastStart : Math.max(lastStart, reached - 1);
    const allSizes = columnSizesOf(children, (column, parent = inner) => styleOf(column, parent)).slice(0, spanned);
    // Node.js 16 has no findLastIndex
    const width = allSizes.reduce((last, size, column) => (size ? Math.max(last, column) : last), lastUsed) + 1;
    // The <col>s after the last column have none
    const givenSizes = allSizes.slice(0, width);
    const placedCells = cellsInGrid.map((cell) => ({ ...cell, columns: Math.min(cell.columns, width - cell.column) }));
    // The cells that start in each row, which are found once, as a table can have many of both
    const cellsOfRows = rowStates.map((): (typeof placedCells)[number][] => []);
    for (const cell of placedCells) {
        // eslint-disable-next-line functional/immutable-data
        cellsOfRows[cell.row].push(cell);
    }
    const columnWidths = columnWidthsOf(givenSizes, width);
    // In a table with a width, columns in pixels have what is left when all of the others are percentages
    const isRestInPixels = style.width && givenSizes.length === width && givenSizes.every(Boolean) && givenSizes.some(isPercentage);
    const columnSizes = isRestInPixels ? givenSizes.map((size) => (isPercentage(size) ? size : undefined)) : givenSizes;

    /**
     * A cell's borders on Word's sides. At the table's edge Word draws them in place of the table's, even when they are none, so
     * they are the wider of the cell's and the table's there. When the table's borders are collapsed, the cell's row and row
     * group have borders too, at their edges, and a border that is `hidden` takes away those it meets:
     * https://www.w3.org/TR/CSS22/tables.html#border-conflict-resolution
     */
    const cellBordersOf = (
        cell: Pick<(typeof placedCells)[number], "row" | "column" | "rows" | "columns">,
        cellStyle = ROOT_STYLE,
    ): CellBlock["options"] => {
        const sides = SIDES.map((side) => {
            const pageSide = pageSides[side];
            const row = side === "bottom" ? cell.row + cell.rows - 1 : cell.row;
            const { state: rowState, group } = rowStates[row];
            const isRowEdge = side === "left" ? cell.column === 0 : side === "right" ? cell.column + cell.columns === width : true;
            const isGroupEdge = side === "top" ? row === group.first : side === "bottom" ? row === group.last : isRowEdge;
            const isTableEdge = side === "top" ? row === 0 : side === "bottom" ? row === rowStates.length - 1 : isRowEdge;
            const meeting = [
                cellStyle,
                ...(style.bordersCollapse && isRowEdge ? [rowState.style] : []),
                ...(style.bordersCollapse && isGroupEdge ? [group.style] : []),
                ...(isTableEdge ? [style] : []),
            ];
            const isHidden = style.bordersCollapse && meeting.some(({ hiddenBorders }) => hiddenBorders.includes(pageSide));
            return {
                side,
                border: isHidden ? undefined : meeting.map(({ border }) => border[pageSide]).reduce(widerBorder),
                tableBorder: isTableEdge ? style.border[pageSide] : undefined,
            };
        });
        return sides.every(({ border, tableBorder }) => border === tableBorder)
            ? {}
            : { borders: Object.fromEntries(sides.map(({ side, border }) => [side, border ? borderOf(border) : NO_BORDER])) };
    };

    const cellBlockOf = (cell: (typeof placedCells)[number]): CellBlock => {
        const cellStyle = cell.state.style;
        const rowStyle = rowStates[cell.row].state.style;
        const { groupStyle } = cell;
        const background = cellStyle.backgroundColor ?? rowStyle.backgroundColor ?? groupStyle.backgroundColor ?? style.backgroundColor;
        const verticalAlign = [cellStyle.verticalAlign, rowStyle.verticalAlign, groupStyle.verticalAlign].find(
            (align) => align === "top" || align === "middle" || align === "bottom",
        );
        const { padding } = cellStyle;
        // The table gives its cells its `columnWidths`, but only widths in twips can be those
        const spannedSizes = Array.from({ length: cell.columns }, (_, index) => columnSizes[cell.column + index]);
        const cellWidth = cellStyle.width ?? (columnWidths ? undefined : sumOf(spannedSizes));
        // A table's only column is as wide as the table, unless it is the column that gives the table its width
        const fillsTable = width === 1 && cellStyle.width !== undefined && (style.width !== undefined || "percent" in cellStyle.width);
        return {
            options: {
                ...(cell.columns > 1 ? { columnSpan: cell.columns } : {}),
                ...(cell.rows > 1 ? { rowSpan: cell.rows } : {}),
                ...(background ? { shading: { type: ShadingType.CLEAR, fill: background, color: "auto" } } : {}),
                ...(verticalAlign ? { verticalAlign: VERTICAL_ALIGNMENTS[verticalAlign as keyof typeof VERTICAL_ALIGNMENTS] } : {}),
                ...(cellWidth ? { width: widthOf(cellWidth) } : {}),
                ...(cellStyle.hasSidePadding || SIDES.some((side) => padding[side] > 0)
                    ? {
                          // Unlike the borders, Word keeps these on their sides of the page in a right-to-left table
                          margins: {
                              top: twips(padding.top),
                              right: twips(padding.right),
                              bottom: twips(padding.bottom),
                              left: twips(padding.left),
                          },
                      }
                    : {}),
                ...cellBordersOf(cell, cellStyle),
            },
            content: readCell(
                cell.element,
                fillsTable ? { ...cellStyle, width: undefined } : cellStyle,
                {
                    ...cell.state,
                    style: rowStyle,
                    // The cell's state counts the cell already, and readBlock counts it again
                    room: rowStates[cell.row].state.room,
                    wrappers: rowStates[cell.row].state.wrappers,
                    flow: { indentLeft: 0, indentRight: 0 },
                },
                conversion,
                cell.bookmarks,
            ),
        };
    };

    /** The break between a row and the one before it, from either of them, or from a row group that starts or ends there */
    const breakBeforeRow = (rowNumber: number): ComputedStyle["breakBefore"] => {
        const previous = rowStates[rowNumber - 1] as (typeof rowStates)[number] | undefined;
        const next = rowStates[rowNumber] as (typeof rowStates)[number] | undefined;
        return [
            previous?.state.style.breakAfter,
            previous?.group.last === rowNumber - 1 ? previous.group.style.breakAfter : undefined,
            next?.group.first === rowNumber ? next.group.style.breakBefore : undefined,
            next?.state.style.breakBefore,
        ].reduce(pageOr);
    };

    const rows: readonly RowBlock[] = rowStates.map(({ state: rowState, header }, rowNumber) => {
        const own = cellsOfRows[rowNumber];
        const free = Array.from({ length: width }, (_, column) => column).filter((column) => !taken.has(`${rowNumber} ${column}`));
        const heights = [rowState.style.height, ...own.map((cell) => cell.state.style.height)].flatMap((height) =>
            height && "points" in height ? [height.points] : [],
        );
        return {
            options: {
                ...(header ? { tableHeader: true } : {}),
                ...(heights.length > 0 ? { height: { value: twips(Math.max(...heights)), rule: HeightRule.ATLEAST } } : {}),
                ...(rowState.style.breakInside === "avoid" ? { cantSplit: true } : {}),
            },
            cells: [
                ...own.map(cellBlockOf),
                // An empty cell where the row has none, with the row's borders
                ...free.map((column) => ({ options: cellBordersOf({ row: rowNumber, column, rows: 1, columns: 1 }), content: [] })),
            ],
        };
    });

    // Word starts a page with the row of a paragraph that breaks the page before it. A row with only the cells that span down
    // to it has no paragraph for that, and nothing of its own to show, so its break goes to the next row, or after the table
    let startsPage = false;
    const rowsWithBreaks = rows.map((row, rowNumber): RowBlock => {
        startsPage ||= rowNumber > 0 && breakBeforeRow(rowNumber) === "page";
        if (!startsPage || row.cells.length === 0) {
            return row;
        }
        startsPage = false;
        const [first, ...others] = row.cells;
        return { ...row, cells: [{ ...first, content: withBreakBefore(first.content, "page") }, ...others] };
    });

    // The side of the page the table is on: its own, or that of the <figure> CKEditor 5 puts it in, which its styles are on,
    // or else that of a block's `align`, or a `<center>`, which align the tables in them
    const tableAlign = sideOf(style) ?? (isInTableFigure(element) ? sideOf(state.style) : undefined) ?? state.style.blockAlign;
    const indent = twips(indentsOf(state.flow, rightToLeft).start + points(style.margin[pageSides.left])) + listIndentOf(state.flow);
    const tableBorderOf = (side: (typeof SIDES)[number]): IBorderOptions => {
        const border = style.border[pageSides[side]];
        return border ? borderOf(border) : NO_BORDER;
    };
    const table: Block = {
        type: "table",
        options: {
            ...(style.width ? { width: widthOf(style.width) } : {}),
            // A table is at its start when it has no alignment
            ...(tableAlign === "center"
                ? { alignment: AlignmentType.CENTER }
                : tableAlign === pageSides.right
                  ? { alignment: AlignmentType.RIGHT }
                  : {}),
            ...(indent > 0 ? { indent: { size: indent, type: WidthType.DXA } } : {}),
            ...(borders
                ? {
                      borders: {
                          top: tableBorderOf("top"),
                          right: tableBorderOf("right"),
                          bottom: tableBorderOf("bottom"),
                          left: tableBorderOf("left"),
                          insideHorizontal: NO_BORDER,
                          insideVertical: NO_BORDER,
                      },
                  }
                : {}),
            ...(style.tableLayout === "fixed" ? { layout: TableLayoutType.FIXED } : {}),
            ...(rightToLeft ? { visuallyRightToLeft: true } : {}),
            ...(style.wordStyle ? { style: style.wordStyle } : {}),
            ...(columnWidths ? { columnWidths } : {}),
        },
        rows: rowsWithBreaks,
    };
    // Breaks before the first row and after the last are the table's: https://www.w3.org/TR/css-break-3/#break-propagation
    const breaks = {
        breakBefore: pageOr(style.breakBefore, breakBeforeRow(0)),
        breakAfter: startsPage ? "page" : pageOr(style.breakAfter, breakBeforeRow(rowStates.length)),
    };
    // The table's margins are around it and its caption
    const blocks = withMargins(style, ...(isBelow ? [table, ...captionBlocks] : [...captionBlocks, table]));
    return [...withBreaks(breaks, blocks), ...bookmarks];
};

/** Reads a cell's blocks, with its own bookmarks at their start, and then those that have no paragraph to go in */
const readCell = (
    element: Element,
    style: ComputedStyle,
    state: State,
    conversion: Conversion,
    own: readonly BookmarkInline[],
): readonly Block[] => {
    const { blocks, bookmarks } = withoutBookmarks(readBlock(element, style, state, conversion, { box: false }));
    const start = [...own, ...bookmarks];
    return start.length === 0 ? blocks : bookmarkedCell(blocks, start);
};

/**
 * A cell's blocks with bookmarks at their start: in the first paragraph, or in the first cell of a table that starts them.
 * They aren't in the paragraph that Word needs after that table, as LibreOffice shows it as an empty line if it has any.
 * A cell with nothing in it has them in the empty paragraph that Word needs there, which docx adds otherwise.
 */
const bookmarkedCell = (blocks: readonly Block[], bookmarks: readonly BookmarkInline[]): readonly Block[] => {
    const index = blocks.findIndex((block) => block.type !== "block-break");
    const first = blocks[index] as ParagraphBlock | TableBlock | undefined;
    // Breaks with nothing after them aren't written
    return first === undefined
        ? [{ type: "paragraph", format: {}, content: bookmarks, isCellEnd: true }]
        : [...blocks.slice(0, index), bookmarkedBlock(first, bookmarks), ...blocks.slice(index + 1)];
};

/** A paragraph with bookmarks at its start, or a table with them at the start of its first cell */
const bookmarkedBlock = (block: ParagraphBlock | TableBlock, bookmarks: readonly BookmarkInline[]): ParagraphBlock | TableBlock => {
    if (block.type === "paragraph") {
        return { ...block, content: [...bookmarks, ...block.content] };
    }
    const [row, ...rows] = block.rows;
    const [cell, ...cells] = row.cells;
    const marked = { ...cell, content: bookmarkedCell(cell.content, bookmarks) };
    return { ...block, rows: [{ ...row, cells: [marked, ...cells] }, ...rows] };
};

// The styles of borders, of which the later is drawn where two as wide as each other meet
const BORDER_STYLES = ["inset", "groove", "outset", "ridge", "dotted", "dashed", "solid", "double"];

/** The border that CSS draws where two meet: the wider, or if they are as wide, by their styles, or else the first */
const widerBorder = (one: BorderSide | undefined, other: BorderSide | undefined): BorderSide | undefined => {
    if (!one || !other) {
        return one ?? other;
    }
    const wider = other.width - one.width || BORDER_STYLES.indexOf(other.style) - BORDER_STYLES.indexOf(one.style);
    return wider > 0 ? other : one;
};

const NO_BORDER: IBorderOptions = { style: BorderStyle.NONE, size: 0, color: "auto" };

const isPercentage = (size: Size | undefined): boolean => size !== undefined && "percent" in size;

/** The widths that a table's `<col>`s give its columns */
const columnSizesOf = (children: readonly Element[], styleOf: (column: Element, state?: State) => State): readonly (Size | undefined)[] => {
    // The parser puts each <col> in a <colgroup>, which gives the width of its columns when it has no <col>s
    const columns = children
        .filter(({ name }) => name === "colgroup")
        .flatMap((group) => {
            const groupState = styleOf(group);
            const inGroup = elementsOf(group).map((column) => ({ column, style: styleOf(column, groupState).style }));
            return inGroup.length > 0 ? inGroup : [{ column: group, style: groupState.style }];
        });
    return columns.flatMap(({ column, style }) => {
        const span = Math.min(Math.max(Number.parseInt(column.attribs.span ?? "1", 10) || 1, 1), 1000);
        return Array.from({ length: span }, () => style.width);
    });
};

/** The widths of a table's columns in twips, when its `<col>`s give every column a width that isn't a percentage */
const columnWidthsOf = (sizes: readonly (Size | undefined)[], width: number): readonly number[] | undefined => {
    const widths = sizes.flatMap((size) => (size && "points" in size ? [twips(size.points)] : []));
    return widths.length === width ? widths : undefined;
};

/** The width of columns next to each other, when each has one and they are all percentages, or none is */
const sumOf = (sizes: readonly (Size | undefined)[]): Size | undefined =>
    sizes.reduce((sum, size) =>
        sum && size && "percent" in sum && "percent" in size
            ? { percent: sum.percent + size.percent }
            : sum && size && "points" in sum && "points" in size
              ? { points: sum.points + size.points }
              : undefined,
    );

/**
 * Reads HTML into blocks.
 *
 * @param html - The HTML: a whole document, or some of its body
 * @param options - The options of the conversion
 */
export const readHtml = (html: string, options: HtmlOptions): readonly Block[] => {
    const document = parseHtml(html);
    const root = document.children.find((node): node is Element => isElement(node) && node.name === "html")!;
    const body = elementsOf(root).find((element) => element.name === "body")!;

    // The <style>s for print, but not those in a <template>, which isn't shown
    const inTemplate = (element: Element): boolean => {
        let { parent } = element;
        while (parent && parent.type === "tag" && parent.name !== "template") {
            ({ parent } = parent);
        }
        return parent?.type === "tag";
    };
    const styleElements = descendantsOf(root).filter(
        (element) => element.name === "style" && isForPrint(element.attribs.media ?? "") && !inTemplate(element),
    );
    const styleMap = Object.entries(options.styleMap ?? {})
        .map(([selector, style]) => `${selector} { ${WORD_STYLE}: "${style.replace(/["\\]/g, "\\$&")}"; }`)
        .join("\n");
    const cascade = createCascade(
        USER_AGENT_STYLE_SHEET,
        // The stylesheet option is read as a <style> is, without the characters XML doesn't allow
        [...styleElements.map((element) => textOf(element)), withoutInvalidCharacters(options.stylesheet ?? ""), styleMap],
        presentationalHints,
    );

    const warnings = new Set<string>();
    const notes = notesOf(body, options.notes === "endnotes" ? "endnote" : "footnote");
    const conversion: Conversion = {
        options,
        warn: (warning) => {
            // Each warning once, as an element can be read more than once, such as a table's cells
            if (!warnings.has(warning.message)) {
                // eslint-disable-next-line functional/immutable-data
                warnings.add(warning.message);
                options.onWarning?.(warning);
            }
        },
        cascade,
        bookmarks: bookmarksOf(body, new Set([...notes.references.keys(), ...notes.hidden])),
        notes,
        wordLists: new Map(),
    };

    const pageWidth = options.maxImageWidth ?? DEFAULT_MAX_IMAGE_WIDTH;
    const rootStyle = computeStyle(cascade(root, new Map()), ROOT_STYLE, root.attribs.lang);
    const rootState: State = {
        style: rootStyle,
        format: {},
        inline: {},
        flow: { indentLeft: 0, indentRight: 0 },
        room: roomIn(rootStyle, ROOT_STYLE, { boxWidth: pageWidth, pageWidth }),
        quotes: 0,
        depth: 0,
        wrappers: 0,
    };
    const bodyStyle = computeStyle(cascade(body, rootState.style.customProperties), rootState.style, body.attribs.lang);
    if (bodyStyle.display === "none") {
        return [];
    }
    const state = stateIn(bodyStyle, rootState, {}, { ...rootState.flow, wordStyle: bodyStyle.wordStyle });
    const blocks = toBlocks(readNodes(body.children, state, conversion), paragraphFormatOf(bodyStyle, state.flow, 0));
    // Bookmarks are left out when the document has no paragraph for them to go in
    return withoutBookmarks(withBookmark(body, blocks, conversion)).blocks;
};
