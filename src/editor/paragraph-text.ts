/**
 * The text of a paragraph, as `readDocument` gives it, and changes to a stretch of it, which can be in several runs, or
 * part of one.
 *
 * @module
 */
import type { XmlElement } from "docx";

import { childOf, childrenOf } from "./blocks";

/** Something in one of a paragraph's runs, such as text (`w:t`), a tab, a picture or part of a field, in order */
type Piece = {
    /** The elements from the paragraph to the run, both included, such as the paragraph, a link and the run */
    readonly path: readonly XmlElement[];
    readonly element: XmlElement;
    /** Where it starts in the paragraph's text */
    readonly start: number;
    /** What it is in the paragraph's text, which is nothing for what isn't text, such as a picture */
    readonly text: string;
};

/** Where a stretch of a paragraph's text starts, and where it ends, after its last character */
export type TextRange = { readonly start: number; readonly end: number };

/**
 * The elements in a paragraph that hold runs of its text. A content control holds them in its `w:sdtContent`. Deleted
 * text, in `w:del` or `w:moveFrom`, isn't the paragraph's text, and a text box in a run has paragraphs of its own.
 */
const RUN_HOLDERS: ReadonlySet<string | undefined> = new Set([
    "w:hyperlink",
    "w:sdt",
    "w:sdtContent",
    "w:ins",
    "w:moveTo",
    "w:smartTag",
    "w:customXml",
    "w:fldSimple",
    "w:dir",
    "w:bdo",
]);

// The properties of the elements that hold runs, which they have without holding anything
const PROPERTIES: ReadonlySet<string | undefined> = new Set(["w:rPr", "w:sdtPr", "w:sdtEndPr", "w:smartTagPr", "w:customXmlPr"]);

// What Word writes in text without it being any, which goes when the text around it does
const IN_TEXT: ReadonlySet<string | undefined> = new Set(["w:t", "w:lastRenderedPageBreak", "w:softHyphen"]);

/** What an element of a run is in the paragraph's text. A page or column break isn't text, so replacing text keeps it */
const textOf = (element: XmlElement): string => {
    switch (element.name) {
        case "w:t":
            return childrenOf(element)
                .map(({ text, cdata }) => String(text ?? cdata))
                .join("");
        case "w:tab":
        case "w:ptab":
            return "\t";
        case "w:cr":
            return "\n";
        case "w:br":
            return ["page", "column"].includes(String(element.attributes?.["w:type"])) ? "" : "\n";
        case "w:noBreakHyphen":
            return "\u2011";
        case "w16se:symEx": {
            // How Word writes some emoji and symbols, by the character's code in hexadecimal
            const code = parseInt(String(element.attributes?.["w16se:char"]), 16);
            return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
        }
        case "mc:AlternateContent":
            // Word can also write the character as text for older versions. A drawing written in two ways isn't text
            return childrenOf(childOf(element, "mc:Choice"))
                .filter(({ name }) => name === "w16se:symEx")
                .map(textOf)
                .join("");
        default:
            return "";
    }
};

/** Which fields are open, the innermost last, and whether each is in its instruction rather than its result, after an element */
const trackField = (fields: boolean[], element: XmlElement): void => {
    if (element.name !== "w:fldChar") {
        return;
    }
    const type = element.attributes?.["w:fldCharType"];
    if (type === "begin") {
        // eslint-disable-next-line functional/immutable-data
        fields.push(true);
    } else {
        // eslint-disable-next-line functional/immutable-data
        fields.pop();
        if (type === "separate") {
            // eslint-disable-next-line functional/immutable-data
            fields.push(false);
        }
    }
};

/** The runs of the text under a phonetic guide, with the elements from the base to each */
const baseRunsOf = (ruby: XmlElement): readonly (readonly XmlElement[])[] =>
    childrenOf(ruby)
        .filter(({ name }) => name === "w:rubyBase")
        .flatMap((base) => runPathsIn([base]));

/**
 * The text under a phonetic guide, read with the paragraph's own fields, as a field can start under a guide and end after
 * it. The text has to be the same before the guide is taken off as after, or the cuts made from one would land in the
 * wrong place in the other. The guide, which is in the `w:rt`, only says how to read the text
 */
const textOfBase = (ruby: XmlElement, fields: boolean[]): string =>
    baseRunsOf(ruby)
        .flatMap((path) => childrenOf(path[path.length - 1]))
        .map((element) => {
            trackField(fields, element);
            return fields.includes(true) ? "" : textOf(element);
        })
        .join("");

/** The runs in a paragraph, or in what holds runs in it, with the elements from the paragraph to each */
const runPathsIn = (path: readonly XmlElement[]): readonly (readonly XmlElement[])[] =>
    childrenOf(path[path.length - 1]).flatMap((element) => {
        if (element.name === "w:r") {
            return [[...path, element]];
        }
        return RUN_HOLDERS.has(element.name) ? runPathsIn([...path, element]) : [];
    });

/**
 * What is in a paragraph's runs, in order. The text in a field's instruction, such as another field's result, isn't the
 * paragraph's text, as Word shows only a field's result.
 */
const piecesOf = (paragraph: XmlElement): readonly Piece[] => {
    // Whether each field that is open, the innermost last, is in its instruction rather than its result
    const fields: boolean[] = [];
    let start = 0;
    return runPathsIn([paragraph]).flatMap((path) =>
        childrenOf(path[path.length - 1]).flatMap((element) => {
            if (element.name === "w:rPr") {
                return [];
            }
            trackField(fields, element);
            // The fields of a guide's base go on in the paragraph, so a field in one is read as it is once the guide is off
            const text = element.name === "w:ruby" ? textOfBase(element, fields) : fields.includes(true) ? "" : textOf(element);
            const piece = { path, element, start, text };
            start += text.length;
            return [piece];
        }),
    );
};

/** The text of a paragraph, with a tab as "\t" and a line break as "\n" */
export const textOfParagraph = (paragraph: XmlElement): string =>
    piecesOf(paragraph)
        .map(({ text }) => text)
        .join("");

/** Each place a paragraph's text, as {@link textOfParagraph} gives it, has some text, in order, without overlaps */
export const rangesOf = (text: string, find: string): readonly TextRange[] => {
    const ranges: TextRange[] = [];
    for (let start = text.indexOf(find); start !== -1; start = text.indexOf(find, start + find.length)) {
        // eslint-disable-next-line functional/immutable-data
        ranges.push({ start, end: start + find.length });
    }
    return ranges;
};

const textElement = (text: string, attributes: XmlElement["attributes"] = {}): XmlElement => ({
    type: "element",
    name: "w:t",
    attributes: { ...attributes, "xml:space": "preserve" },
    elements: [{ type: "text", text }],
});

/**
 * Text as a run has it: with its tabs and line breaks as elements between its text. The line endings are those a `TextRun`
 * writes a break for. One is \v, Word's character for a manual line break, which would be dropped, as XML can't have it
 */
const textElements = (text: string): readonly XmlElement[] =>
    text
        .split(/(\t|\r\n|[\r\n\v])/)
        .filter((part) => part !== "")
        .map((part) => {
            if (part === "\t") {
                return { type: "element", name: "w:tab" };
            }
            return /^[\r\n\v]/.test(part) ? { type: "element", name: "w:br" } : textElement(part);
        });

const replaceIn = (holder: XmlElement, element: XmlElement, replacements: readonly XmlElement[]): void => {
    // eslint-disable-next-line functional/immutable-data
    holder.elements = holder.elements!.flatMap((child) => (child === element ? replacements : [child]));
};

/** Characters of a paragraph's text to split its runs before and after, by where they are in the text */
type Cuts = { readonly before: ReadonlySet<number>; readonly after: ReadonlySet<number> };

const runOf = ({ path }: Piece): XmlElement => path[path.length - 1];

/**
 * Takes the phonetic guides off the text under them that `isCut` says something is done to, from where it starts to where
 * it ends. The runs under a guide, which are formatted as they were, and whatever else is in the base, such as a footnote's
 * reference, take the place of the run that had the guide. Without the guide, which says how to read all of its text,
 * the text can be cut like any other. The base's own formatting is used, as the run with the guide only holds the guide.
 */
const unwrapRubies = (paragraph: XmlElement, isCut: (start: number, end: number) => boolean): void => {
    // All at once, from one reading of the paragraph: reading it again for each guide takes longer the more it has
    const guided = piecesOf(paragraph).filter(
        ({ element, start, text }) => element.name === "w:ruby" && text !== "" && isCut(start, start + text.length),
    );
    const guidedIn = new Map<XmlElement, Piece[]>();
    for (const piece of guided) {
        const pieces = guidedIn.get(runOf(piece)) ?? [];
        /* eslint-disable functional/immutable-data */
        pieces.push(piece);
        guidedIn.set(runOf(piece), pieces);
        /* eslint-enable functional/immutable-data */
    }
    const replacements = new Map<XmlElement, Map<XmlElement, readonly XmlElement[]>>();
    for (const [run, pieces] of guidedIn) {
        const content = childrenOf(run);
        const properties = content.filter(({ name }) => name === "w:rPr");
        const runWith = (elements: readonly XmlElement[]): readonly XmlElement[] =>
            elements.length > 0 ? [{ ...run, elements: [...properties, ...elements] }] : [];
        const baseOf = (ruby: XmlElement): readonly XmlElement[] =>
            childrenOf(ruby)
                .filter(({ name }) => name === "w:rubyBase")
                .flatMap(childrenOf)
                .map((element) =>
                    element.name === "w:r" && !childrenOf(element).some(({ name }) => name === "w:rPr")
                        ? { ...element, elements: [...properties, ...childrenOf(element)] }
                        : element,
                );
        const unwrapped = new Set(pieces.map(({ element }) => element));
        // What is in the run around the guides, in order, which is a run of its own between two of them
        /* eslint-disable functional/immutable-data */
        const parts: XmlElement[] = [];
        let around: XmlElement[] = [];
        for (const element of content) {
            if (unwrapped.has(element)) {
                parts.push(...runWith(around), ...baseOf(element));
                around = [];
            } else if (element.name !== "w:rPr") {
                around.push(element);
            }
        }
        parts.push(...runWith(around));
        const holder = pieces[0].path[pieces[0].path.length - 2];
        const inHolder = replacements.get(holder) ?? new Map<XmlElement, readonly XmlElement[]>();
        replacements.set(holder, inHolder.set(run, parts));
        /* eslint-enable functional/immutable-data */
    }
    for (const [holder, inHolder] of replacements) {
        // eslint-disable-next-line functional/immutable-data
        holder.elements = holder.elements!.flatMap((child) => inHolder.get(child) ?? [child]);
    }
};

/**
 * Splits a paragraph's runs, in what holds them. Each piece of a run is formatted as the run was, and the run itself
 * stays, as the first of them. What isn't text, such as a picture, is left on the other side of a cut from the character.
 * Text that is cut under a phonetic guide loses the guide, which says how to read all of it.
 */
const splitRuns = (paragraph: XmlElement, { before, after }: Cuts): void => {
    unwrapRubies(paragraph, (start, end) => {
        for (let at = start + 1; at < end; at++) {
            if (before.has(at) || after.has(at - 1)) {
                return true;
            }
        }
        return false;
    });
    const contentOfRuns = new Map<Piece["path"], XmlElement[][]>();
    for (const { path, element, start, text } of piecesOf(paragraph)) {
        const parts = contentOfRuns.get(path) ?? [[]];
        // eslint-disable-next-line functional/immutable-data
        contentOfRuns.set(path, parts);
        let from = 0;
        for (let offset = 0; offset <= text.length; offset++) {
            const isCut = (offset < text.length && before.has(start + offset)) || (offset > 0 && after.has(start + offset - 1));
            if (offset === text.length || (isCut && offset > from)) {
                const isWhole = from === 0 && offset === text.length;
                // eslint-disable-next-line functional/immutable-data
                parts[parts.length - 1].push(isWhole ? element : textElement(text.slice(from, offset), element.attributes));
                from = offset;
            }
            if (isCut) {
                // eslint-disable-next-line functional/immutable-data
                parts.push([]);
            }
        }
    }

    for (const [path, parts] of contentOfRuns) {
        const contents = parts.filter((content) => content.length > 0);
        if (contents.length > 1) {
            const run = path[path.length - 1];
            const properties = childrenOf(run).filter(({ name }) => name === "w:rPr");
            const [first, ...others] = contents.map((content) => [...properties, ...content]);
            // eslint-disable-next-line functional/immutable-data
            run.elements = first;
            replaceIn(path[path.length - 2], run, [run, ...others.map((elements) => ({ ...run, elements }))]);
        }
    }
};

/**
 * Splits the runs that stretches of a paragraph's text start and end in, so each stretch is in runs of its own. All of
 * them are split at once, as a paragraph can have the same text thousands of times.
 *
 * @returns What is in the runs of each stretch, in order. A stretch has at least one character, so there is always something
 */
const isolate = (paragraph: XmlElement, ranges: readonly TextRange[]): readonly (readonly Piece[])[] => {
    splitRuns(paragraph, { before: new Set(ranges.map(({ start }) => start)), after: new Set(ranges.map(({ end }) => end - 1)) });
    const pieces = piecesOf(paragraph);
    const firstInRun = new Map([...pieces].reverse().map((piece, index) => [runOf(piece), pieces.length - 1 - index]));
    const lastInRun = new Map(pieces.map((piece, index) => [runOf(piece), index]));
    const texts = pieces.filter(({ text }) => text !== "");
    const runAt = new Map(texts.map((piece) => [piece.start, runOf(piece)]));
    const runBefore = new Map(texts.map((piece) => [piece.start + piece.text.length, runOf(piece)]));
    return ranges.map(({ start, end }) => pieces.slice(firstInRun.get(runAt.get(start)!), lastInRun.get(runBefore.get(end)!)! + 1));
};

/** The pieces of the fields that start and end among the pieces given, which go with the text around them */
const wholeFieldsIn = (pieces: readonly Piece[]): ReadonlySet<XmlElement> => {
    const begins: number[] = [];
    const inFields = new Set<XmlElement>();
    pieces.forEach(({ element }, index) => {
        const type = element.name === "w:fldChar" ? element.attributes?.["w:fldCharType"] : undefined;
        if (type === "begin") {
            // eslint-disable-next-line functional/immutable-data
            begins.push(index);
        } else if (type === "end") {
            // eslint-disable-next-line functional/immutable-data
            const begin = begins.pop();
            if (begin !== undefined) {
                // eslint-disable-next-line functional/immutable-data
                pieces.slice(begin, index + 1).forEach((piece) => inFields.add(piece.element));
            }
        }
    });
    return inFields;
};

/**
 * Removes the text of the pieces given, and the runs and what held them that have nothing left. What isn't text, such as
 * a picture or a footnote's reference, stays. So does a content control that all of the text was in, as a form's field
 * does when it is cleared.
 */
const removeText = (pieces: readonly Piece[]): void => {
    const inFields = wholeFieldsIn(pieces);
    const removed = new Set(
        pieces
            .filter(({ element, text }) => text !== "" || IN_TEXT.has(element.name) || inFields.has(element))
            .map(({ element }) => element),
    );
    const paths = new Set(pieces.map(({ path }) => path));
    const isAround = (element: XmlElement): boolean => [...paths].every((path) => path.includes(element));

    for (const path of paths) {
        const run = path[path.length - 1];
        // eslint-disable-next-line functional/immutable-data
        run.elements = run.elements!.filter((element) => !removed.has(element));

        for (let depth = path.length - 1; depth > 0; depth--) {
            const element = path[depth];
            if (childrenOf(element).some(({ name }) => !PROPERTIES.has(name))) {
                break;
            }
            if (element.name === "w:sdtContent" && isAround(element)) {
                // eslint-disable-next-line functional/immutable-data
                element.elements = [{ type: "element", name: "w:r" }];
                break;
            }
            replaceIn(path[depth - 1], element, []);
        }
    }
};

const isShowingPlaceholder = (control: XmlElement): boolean => childOf(childOf(control, "w:sdtPr"), "w:showingPlcHdr") !== undefined;

/** Whether an element is a plain text content control, which Word only opens with text in it */
export const isPlainTextControl = (element: XmlElement): boolean =>
    element.name === "w:sdt" && childOf(childOf(element, "w:sdtPr"), "w:text") !== undefined;

/**
 * Makes content controls show what they hold as their own, once it has been changed. They no longer show their
 * placeholder, and those bound to custom XML or a document property no longer are, as Word fills those in from their
 * data when it opens the document, which would undo the change.
 */
export const releaseControls = (controls: readonly XmlElement[]): void => {
    for (const control of controls) {
        const properties = childOf(control, "w:sdtPr");
        if (properties) {
            properties.elements = childrenOf(properties).filter(({ name }) => !/^(w:showingPlcHdr|w\d*:dataBinding)$/.test(String(name)));
        }
    }
};

// What says that a paragraph's mark, or a run's formatting, was changed with Track Changes on
const TRACKED_FORMATTING: ReadonlySet<string | undefined> = new Set(["w:ins", "w:del", "w:moveFrom", "w:moveTo", "w:rPrChange"]);

/** The formatting of a run or of a paragraph's mark, for a new run, without what tracks changes to it */
const formattingFrom = (properties: XmlElement | undefined): readonly XmlElement[] => {
    const elements = childrenOf(properties).filter(({ name }) => !TRACKED_FORMATTING.has(name));
    return elements.length > 0 ? [{ type: "element", name: "w:rPr", elements }] : [];
};

/**
 * Leaves the words that the text found and its replacement start and end with as they are, so they keep their
 * formatting, and only the words that differ are changed.
 */
const withoutSharedWords = (find: string, replacement: string): { readonly start: number; readonly end: number; readonly text: string } => {
    const from = find.split(/(\s+)/);
    const to = replacement.split(/(\s+)/);
    const shortest = Math.min(from.length, to.length);
    let first = 0;
    while (first < shortest && from[first] === to[first]) {
        first++;
    }
    let last = 0;
    while (last < shortest - first && from[from.length - 1 - last] === to[to.length - 1 - last]) {
        last++;
    }
    return {
        start: from.slice(0, first).join("").length,
        end: from.slice(0, from.length - last).join("").length,
        text: to.slice(first, to.length - last).join(""),
    };
};

/**
 * Replaces each place a paragraph has some text. The new text goes where the text starts, in what holds the run there,
 * such as a link, and is formatted as that run is.
 *
 * @param ranges - Where the text is, as {@link rangesOf} gives it, or all of the paragraph's text
 * @param controls - The content controls the paragraph is in
 */
export const replaceText = (
    paragraph: XmlElement,
    ranges: readonly TextRange[],
    replacement: string,
    controls: readonly XmlElement[],
): void => {
    const [{ start, end }] = ranges;
    const difference = withoutSharedWords(textOfParagraph(paragraph).slice(start, end), replacement);
    const newRun = (properties: XmlElement | undefined, controlsAround: readonly XmlElement[]): readonly XmlElement[] => {
        // A content control's placeholder has a look of its own, such as Word's gray, which text typed in it doesn't take
        const placeholder = [...controlsAround].reverse().find(isShowingPlaceholder);
        const formatting = formattingFrom(placeholder ? childOf(childOf(placeholder, "w:sdtPr"), "w:rPr") : properties);
        const content = textElements(difference.text);
        return content.length > 0 ? [{ type: "element", name: "w:r", elements: [...formatting, ...content] }] : [];
    };

    if (start === end) {
        // A paragraph without text, whose new text is formatted as text typed in it is, as the paragraph's mark
        const added = newRun(childOf(childOf(paragraph, "w:pPr"), "w:rPr"), controls);
        // eslint-disable-next-line functional/immutable-data
        paragraph.elements = [...childrenOf(paragraph), ...added];
        releaseControls(added.length > 0 ? controls : []);
        return;
    }

    // Released once all the text is in, as text is formatted by whether its control shows a placeholder
    const changedControls = new Set<XmlElement>();
    const put = ({ path }: Piece, side: "before" | "after"): void => {
        const run = path[path.length - 1];
        const controlsAround = [...controls, ...path.filter(({ name }) => name === "w:sdt")];
        const added = newRun(childOf(run, "w:rPr"), controlsAround);
        replaceIn(path[path.length - 2], run, side === "before" ? [...added, run] : [run, ...added]);
        // eslint-disable-next-line functional/immutable-data
        controlsAround.forEach((control) => changedControls.add(control));
    };

    if (difference.start < difference.end) {
        const changed = ranges.map((range) => ({ start: range.start + difference.start, end: range.start + difference.end }));
        // Text that is replaced goes with its guide, but what isn't text in its base, such as a footnote's reference, stays
        unwrapRubies(paragraph, (from, to) => changed.some((range) => range.start < to && range.end > from));
        for (const pieces of isolate(paragraph, changed)) {
            put(pieces[0], "before");
            // eslint-disable-next-line functional/immutable-data
            pieces.forEach(({ path }) => path.forEach((element) => changedControls.add(element)));
            removeText(pieces);
        }
    } else if (difference.text !== "") {
        // Only words are added, which go after the words before them that were found, or else before those after them
        const [side, index] = difference.start > 0 ? (["after", difference.start - 1] as const) : (["before", 0] as const);
        const cuts = new Set(ranges.map((range) => range.start + index));
        const none: ReadonlySet<number> = new Set();
        splitRuns(paragraph, side === "after" ? { before: none, after: cuts } : { before: cuts, after: none });
        piecesOf(paragraph)
            .filter((piece) => piece.text !== "" && cuts.has(side === "after" ? piece.start + piece.text.length - 1 : piece.start))
            .forEach((piece) => put(piece, side));
    }
    releaseControls([...changedControls]);
};

/**
 * Puts elements before and after stretches of a paragraph's text, such as the marks of the comments on them. Word only
 * opens a plain text content control with text in it, so text in one has them before and after the whole control. Text
 * under a phonetic guide has them before and after all of the text under it, which keeps the guide.
 */
export const surroundText = (
    paragraph: XmlElement,
    places: readonly { readonly range: TextRange; readonly before: readonly XmlElement[]; readonly after: readonly XmlElement[] }[],
): void => {
    const put = ({ path }: Piece, around: (element: XmlElement) => readonly XmlElement[]): void => {
        const control = path.findIndex(isPlainTextControl);
        const depth = control === -1 ? path.length - 1 : control;
        replaceIn(path[depth - 1], path[depth], around(path[depth]));
    };
    const guided = piecesOf(paragraph)
        .filter(({ element }) => element.name === "w:ruby")
        .map(({ start, text }) => ({ start, end: start + text.length }));
    const stretches = isolate(
        paragraph,
        places.map(({ range }) => {
            const around = guided.filter(({ start, end }) => start < range.end && end > range.start);
            return {
                start: Math.min(range.start, ...around.map(({ start }) => start)),
                end: Math.max(range.end, ...around.map(({ end }) => end)),
            };
        }),
    );
    places.forEach(({ before, after }, index) => {
        const pieces = stretches[index];
        put(pieces[0], (element) => [...before, element]);
        put(pieces[pieces.length - 1], (element) => [element, ...after]);
    });
};
