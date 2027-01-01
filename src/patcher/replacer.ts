/**
 * Replacer module for performing placeholder substitution in XML structures.
 *
 * @module
 */

import type { FileChild } from "@file/file-child";
import { Paragraph, type ParagraphChild } from "@file/paragraph";
import type { TableRow } from "@file/table";
import type { IContext, XmlComponent } from "@file/xml-components";
import { type XmlElement as Element, stringifyXmlable } from "@util/xml";

import { type IPatch, PatchType, type SectionsPatch } from "./from-docx";
import { findRunElementPathWithToken, splitRunElement } from "./paragraph-split-inject";
import { replaceTokenInParagraphElement } from "./paragraph-token-replacer";
import { type IRenderedParagraphNode, elementAtPath, findTextInParagraph, renderParagraphNode } from "./run-renderer";
import { BLOCK_CONTENT, assertSectionsCanStartIn, keepingSectionBreakOf, patchSections } from "./sections";
import { type ParagraphTexts, findLocationOfText, forgetTextsOnPath } from "./traverser";
import { toJson } from "./util";

/**
 * Renumbers the ids in content that is about to be inserted, such as its bookmarks', so they are unique in the document,
 * and records the styles it uses, so those the document doesn't have are added to it.
 *
 * @param replaced - The paragraph that the content replaces, if it does
 */
type RenumberIds = (elements: readonly Element[], replaced?: Element) => readonly Element[];

// Marks where to split the run. U+FFFF is not allowed in XML, so it can never be in the document's own text.
const SPLIT_TOKEN = "\uFFFF";

/**
 * Result of a replacement operation.
 *
 * @property element - The modified XML element
 * @property didFindOccurrence - Whether a placeholder occurrence was found and replaced
 */
type IReplacerResult = {
    readonly element: Element;
    readonly didFindOccurrence: boolean;
};

/**
 * Replaces placeholder text in XML with new content from a patch.
 *
 * This function locates placeholder text within the XML structure and performs
 * the appropriate replacement based on the patch type (document or paragraph level).
 * It handles splitting runs, preserving styles, and injecting the new content.
 * Content the patch inserts is never searched, so it can contain its own placeholder.
 *
 * @param json - The XML element structure to search
 * @param patch - The patch definition containing replacement content
 * @param patchText - The placeholder text to find (e.g., "{{name}}")
 * @param context - The document context for formatting
 * @param keepOriginalStyles - Whether to preserve original text formatting
 * @param recursive - Whether to replace every occurrence in a paragraph, rather than only the first
 * @param renumberIds - Renumbers the bookmarks and note references the patch inserts, so they don't take an id the
 * document uses, and records the styles it uses
 * @param createTrackedChangeId - Makes an id for a tracked change that is split around a link the patch inserts, which no
 * other tracked change has
 * @param texts - The texts known from patching other placeholders in the same element, so it isn't all searched for each
 * @returns Result containing the modified element and whether a replacement occurred
 */
export const replacer = ({
    json,
    patch,
    patchText,
    context,
    keepOriginalStyles = true,
    recursive = true,
    renumberIds = (elements) => elements,
    createTrackedChangeId = idsAfterThoseIn(json),
    texts = new Map(),
}: {
    readonly json: Element;
    readonly patch: IPatch | SectionsPatch;
    readonly patchText: string;
    readonly context: IContext;
    readonly keepOriginalStyles?: boolean;
    readonly recursive?: boolean;
    readonly renumberIds?: RenumberIds;
    readonly createTrackedChangeId?: () => number;
    readonly texts?: ParagraphTexts;
}): IReplacerResult => {
    const renderedParagraphs = findLocationOfText(json, patchText, texts);

    if (renderedParagraphs.length === 0) {
        return { element: json, didFindOccurrence: false };
    }

    // The paths to the paragraphs are found before anything is patched, and every patch moves the elements after it:
    // a document patch moves the paragraph's later siblings, and a paragraph patch moves the runs after the placeholder,
    // such as a run holding a text box. traverse() is breadth-first, so in reverse the deepest paragraphs come first,
    // and later siblings come before earlier ones. Each patch then only moves paragraphs that are already patched.
    const paragraphsInPatchOrder = [...renderedParagraphs].reverse();
    // A document or sections patch replaces the whole paragraph, so a match inside another match, such as in its text
    // box, would be thrown away
    const paragraphsToPatch =
        patch.type === PatchType.DOCUMENT || patch.type === PatchType.SECTIONS
            ? withoutNestedParagraphs(paragraphsInPatchOrder)
            : paragraphsInPatchOrder;

    for (const renderedParagraph of paragraphsToPatch) {
        forgetTextsOnPath(texts, json, renderedParagraph.pathToParagraph);
        const elementsAround = elementsOnPath(json, renderedParagraph.pathToParagraph);
        const outerContentControls = elementsAround.filter((e) => e.name === "w:sdt");
        const outerControlOfPlaceholderText = controlOfPlaceholderText(elementsAround);

        switch (patch.type) {
            case PatchType.DOCUMENT: {
                const parentElement = goToParentElementFromPath(json, renderedParagraph.pathToParagraph);
                const elements = parentElement.elements!;
                const elementIndex = getLastElementIndexFromPath(renderedParagraph.pathToParagraph);
                // The section the paragraph ends, if it does, ends with the patch's content instead
                const children = keepingSectionBreakOf(
                    elements[elementIndex],
                    formatChildren(patch.children, context, renumberIds, elements[elementIndex]),
                );
                // A cell must end with a paragraph. Word finds a cell that ends with a table, or is empty, unreadable. Whitespace
                // and range marks, which can be after the paragraph, aren't its content
                const isBlock = (element: Element): boolean => BLOCK_CONTENT.has(element.name);
                const needsClosingParagraph =
                    parentElement.name === "w:tc" &&
                    !elements.slice(elementIndex + 1).some(isBlock) &&
                    [...elements.slice(0, elementIndex), ...children].filter(isBlock).slice(-1)[0]?.name !== "w:p";
                const endParagraph = needsClosingParagraph ? [{ type: "element", name: "w:p" }] : [];
                // eslint-disable-next-line functional/immutable-data
                elements.splice(elementIndex, 1, ...children, ...endParagraph);
                outerContentControls.forEach((contentControl) => fillContentControl(contentControl, children));
                children.forEach((child) => insertedBlocks.add(child));
                break;
            }
            case PatchType.SECTIONS: {
                const parentElement = goToParentElementFromPath(json, renderedParagraph.pathToParagraph);
                assertSectionsCanStartIn(parentElement, patchText);
                const paragraph = goToElementFromPath(json, renderedParagraph.pathToParagraph);
                patchSections({
                    body: parentElement,
                    index: getLastElementIndexFromPath(renderedParagraph.pathToParagraph),
                    sections: patch.sections,
                    context,
                    write: (children, sectionContext) => formatChildren(children, sectionContext, renumberIds, paragraph),
                });
                break;
            }
            case PatchType.PARAGRAPH:
            default: {
                const paragraphElement = goToElementFromPath(json, renderedParagraph.pathToParagraph);
                let paragraph = renderedParagraph;
                let fromIndex = 0;

                do {
                    // Look for the next occurrence after the inserted content, so a placeholder in the patch is never patched
                    fromIndex = replaceOccurrenceInParagraph({
                        paragraphElement,
                        renderedParagraph: paragraph,
                        patchText,
                        fromIndex,
                        // The content goes in a paragraph, and some is written by what it is in, such as a text box, which is a
                        // paragraph of its own anywhere else
                        children: formatChildren(patch.children, { ...context, stack: [new Paragraph({})] }, renumberIds),
                        keepOriginalStyles,
                        createTrackedChangeId,
                        outerContentControls,
                        outerControlOfPlaceholderText,
                    });

                    paragraph = renderParagraphNode({ element: paragraphElement, index: renderedParagraph.index, parent: undefined });
                } while (recursive && findTextInParagraph(paragraph, patchText, fromIndex) !== -1);
                break;
            }
        }
    }

    return { element: json, didFindOccurrence: true };
};

/**
 * What content is written as in a part, with ids of its own, ready to put in it.
 */
export const formatChildren = (
    children: readonly (FileChild | ParagraphChild | TableRow)[],
    context: IContext,
    renumberIds: RenumberIds,
    replaced?: Element,
): readonly Element[] =>
    renumberIds(
        children
            .flatMap((c) => (c as XmlComponent).writtenAs ?? (c as XmlComponent))
            // A child written as nothing in this part, such as a footnote's reference in a header, is left out
            .flatMap((c) => {
                const formatted = c.prepForXml(context);
                return formatted ? [toJson(stringifyXmlable(formatted)).elements![0]] : [];
            }),
        replaced,
    );

/**
 * Replaces the first occurrence of the placeholder from `fromIndex` on, splitting the run it starts in. The content goes
 * where that run is, in the paragraph or in what holds the run in it, such as a link or a content control, unless that
 * can't hold it.
 *
 * @returns Where the text after the inserted content starts in the paragraph's text
 */
const replaceOccurrenceInParagraph = ({
    paragraphElement,
    renderedParagraph,
    patchText,
    fromIndex,
    children,
    keepOriginalStyles,
    createTrackedChangeId,
    outerContentControls,
    outerControlOfPlaceholderText,
}: {
    readonly paragraphElement: Element;
    readonly renderedParagraph: IRenderedParagraphNode;
    readonly patchText: string;
    readonly fromIndex: number;
    readonly children: readonly Element[];
    readonly keepOriginalStyles: boolean;
    readonly createTrackedChangeId: () => number;
    readonly outerContentControls: readonly Element[];
    readonly outerControlOfPlaceholderText: Element | undefined;
}): number => {
    const start = findTextInParagraph(renderedParagraph, patchText, fromIndex);

    replaceTokenInParagraphElement({
        paragraphElement,
        renderedParagraph,
        originalText: patchText,
        replacementText: SPLIT_TOKEN,
        fromIndex,
    });

    const runPath = findRunElementPathWithToken(paragraphElement, SPLIT_TOKEN);
    const containerPath = runPath.slice(0, -1);
    const container = elementAtPath(paragraphElement, containerPath);
    const index = runPath[runPath.length - 1];
    // The content controls in the paragraph that the placeholder is in, the innermost last
    const innerContentControls = containerPath
        .map((_, depth) => elementAtPath(paragraphElement, containerPath.slice(0, depth + 1)))
        .filter((e) => e.name === "w:sdt");
    const controlShowingPlaceholder = [...innerContentControls].reverse().find(isShowingPlaceholder);

    const runElementToBeReplaced = container.elements![index];
    const { left, right } = splitRunElement(runElementToBeReplaced, SPLIT_TOKEN);
    const runProperties = runElementToBeReplaced.elements!.find((e) => e.type === "element" && e.name === "w:rPr");
    // A content control's placeholder text has a look of its own, such as Word's grey Placeholder Text, and what
    // replaces it takes the control's run properties instead, as text typed in it does
    const contentRunProperties = controlShowingPlaceholder
        ? runPropertiesOfContentControl(controlShowingPlaceholder)
        : outerControlOfPlaceholderText && !insertedRunProperties.has(runProperties!)
          ? withoutPlaceholderStyle(runProperties, runPropertiesOfContentControl(outerControlOfPlaceholderText))
          : runProperties;

    const newRunElements =
        keepOriginalStyles && contentRunProperties ? children.map((e) => withRunPropertiesOnRuns(e, contentRunProperties)) : children;
    if (outerControlOfPlaceholderText) {
        newRunElements.flatMap(runPropertiesIn).forEach((properties) => insertedRunProperties.add(properties));
    }
    // The text after the placeholder is the document's own, so it keeps its formatting either way
    const patchedRightElement = runProperties ? { ...right, elements: [runProperties, ...right.elements!] } : right;

    // eslint-disable-next-line functional/immutable-data
    container.elements!.splice(index, 1, left, ...newRunElements, patchedRightElement);
    [...outerContentControls, ...innerContentControls].forEach((contentControl) => fillContentControl(contentControl, newRunElements));
    liftOutOfContainers(paragraphElement, containerPath, createTrackedChangeId);

    return (
        start + renderParagraphNode({ element: { name: "w:p", elements: [...newRunElements] }, index: 0, parent: undefined }).text.length
    );
};

const propertiesOfContentControl = (contentControl: Element): Element | undefined =>
    contentControl.elements?.find((e) => e.name === "w:sdtPr");

const isShowingPlaceholder = (contentControl: Element): boolean =>
    !!propertiesOfContentControl(contentControl)?.elements?.some(
        (e) => e.name === "w:showingPlcHdr" && !/^(?:0|false|off)$/.test(String(e.attributes?.["w:val"])),
    );

const runPropertiesOfContentControl = (contentControl: Element): Element | undefined =>
    propertiesOfContentControl(contentControl)?.elements?.find((e) => e.name === "w:rPr");

// The content controls that showed their placeholder text until a patch filled them. One around paragraphs can hold several
// placeholders, and the text of those patched after the first is still its placeholder text
const filledContentControls = new WeakSet<Element>();
// What document patches put in, which isn't the placeholder text of a content control around it
const insertedBlocks = new WeakSet<Element>();
// The run properties of what paragraph patches put in a content control's placeholder text, which isn't placeholder text
// either. A run that is split keeps its properties, so they tell its pieces from the control's own text
const insertedRunProperties = new WeakSet<Element>();

const runPropertiesIn = (element: Element): readonly Element[] =>
    element.name === "w:rPr" ? [element] : childElementsOf(element).flatMap(runPropertiesIn);

/**
 * The innermost content control whose placeholder text a paragraph is, if any.
 *
 * @param elementsAround - The elements the paragraph is in, the outermost first, and the paragraph
 */
const controlOfPlaceholderText = (elementsAround: readonly Element[]): Element | undefined => {
    const innermostFirst = [...elementsAround].reverse();
    const inserted = innermostFirst.findIndex((e) => insertedBlocks.has(e));
    return innermostFirst
        .slice(0, inserted === -1 ? undefined : inserted)
        .find((e) => e.name === "w:sdt" && (isShowingPlaceholder(e) || filledContentControls.has(e)));
};

/**
 * The run properties of what replaces a placeholder in the placeholder text of a content control around its paragraph:
 * the placeholder's own, without its character style, which is Word's Placeholder Text under an id that depends on the
 * language, and the control's for the rest. Such a control can hold a lot, so formatting given to the placeholder is kept.
 */
const withoutPlaceholderStyle = (runProperties: Element | undefined, controlProperties: Element | undefined): Element | undefined => {
    const own = childElementsOf(runProperties ?? {}).filter((e) => e.name !== "w:rStyle");
    const elements = mergeRunProperties(own, childElementsOf(controlProperties ?? {}));
    return elements.length === 0 ? undefined : { type: "element", name: "w:rPr", elements };
};

// What Word opens in a plain text content control: runs of text, tabs and breaks, and bookmarks. A link, a picture, a
// field or a symbol in one makes Word find the document unreadable
const PLAIN_TEXT_RUN_CONTENT: ReadonlySet<string | undefined> = new Set(["w:rPr", "w:t", "w:tab", "w:br"]);

const isPlainText = (element: Element): boolean =>
    element.name === "w:bookmarkStart" ||
    element.name === "w:bookmarkEnd" ||
    (element.name === "w:r" && childElementsOf(element).every((e) => PLAIN_TEXT_RUN_CONTENT.has(e.name)));

const isParagraphOfPlainText = (element: Element): boolean =>
    element.name === "w:p" && childElementsOf(element).every((e) => e.name === "w:pPr" || isPlainText(e));

/**
 * Makes a content control show the content a patch put in it as its own. It no longer shows its placeholder text, as
 * when text is typed in it, and a plain text control given more than text, such as a link or a picture, becomes a rich
 * text control, as Word won't open a plain text one with it. A control bound to custom XML or a document property is
 * no longer bound, as Word fills a bound control in from its data when it opens the document, which would put the
 * placeholder back.
 */
const fillContentControl = (contentControl: Element, insertedElements: readonly Element[]): void => {
    const properties = propertiesOfContentControl(contentControl);
    if (!properties?.elements) {
        return;
    }

    if (isShowingPlaceholder(contentControl)) {
        filledContentControls.add(contentControl);
    }

    const isPlainTextControl = properties.elements.some((e) => e.name === "w:text");
    // A plain text control around a paragraph stays one only with a single paragraph of text in it
    const isText = insertedElements.every(isPlainText) || (insertedElements.length === 1 && isParagraphOfPlainText(insertedElements[0]));
    const needsRichText = isPlainTextControl && !isText;
    // A rich text control's binding is Word 2013's, w15:dataBinding
    properties.elements = properties.elements.filter(
        (e) => !/^(w:showingPlcHdr|w\d*:dataBinding)$/.test(String(e.name)) && !(needsRichText && e.name === "w:text"),
    );
};

// What a tracked insertion or move can't hold, though a paragraph can: a link, a field or a subdocument
const NOT_IN_TRACKED_CHANGES: ReadonlySet<string | undefined> = new Set(["w:hyperlink", "w:fldSimple", "w:subDoc"]);

/**
 * The elements each container of runs can't hold. Word reads a link in a link as two links over the same text, so a
 * patch's link in place of a placeholder in a link takes the place of that link there.
 */
const NOT_IN_CONTAINER: ReadonlyMap<string | undefined, ReadonlySet<string | undefined>> = new Map([
    ["w:ins", NOT_IN_TRACKED_CHANGES],
    ["w:moveTo", NOT_IN_TRACKED_CHANGES],
    ["w:hyperlink", new Set(["w:hyperlink"])],
]);

/**
 * Splits each container of runs, from the placeholder's run up to the paragraph, around the content in it that it can't
 * hold, such as a link a patch put in place of a placeholder typed with Track Changes on. That content then isn't
 * tracked, as when Word inserts a link with Track Changes off, and the text before and after it still is. Each tracked
 * change must have an id of its own, so the pieces after the first are given new ones.
 */
const liftOutOfContainers = (paragraphElement: Element, containerPath: readonly number[], createTrackedChangeId: () => number): void => {
    for (let depth = containerPath.length; depth > 0; depth--) {
        const parent = elementAtPath(paragraphElement, containerPath.slice(0, depth - 1));
        const index = containerPath[depth - 1];
        const container = parent.elements![index];
        const cantHold = NOT_IN_CONTAINER.get(container.name);
        const isLifted = (element: Element): boolean => !!cantHold?.has(element.name);

        if (!container.elements?.some(isLifted)) {
            continue;
        }

        // Each stretch of what it can hold stays in a copy of it. A stretch starts at a lifted element and after one
        const { elements } = container;
        const starts = elements.flatMap((element, i) => (i === 0 || isLifted(element) || isLifted(elements[i - 1]) ? [i] : []));
        const stretches = starts.map((start, i) => elements.slice(start, starts[i + 1]));
        const isTrackedChange = cantHold === NOT_IN_TRACKED_CHANGES;
        let isFirstCopy = true;
        const pieces = stretches.map((stretch) => {
            if (isLifted(stretch[0])) {
                return stretch[0];
            }
            const attributes =
                isTrackedChange && !isFirstCopy
                    ? { ...container.attributes, "w:id": String(createTrackedChangeId()) }
                    : container.attributes;
            isFirstCopy = false;
            return { ...container, attributes, elements: [...stretch] };
        });

        // eslint-disable-next-line functional/immutable-data
        parent.elements!.splice(index, 1, ...pieces);
    }
};

/**
 * Gives the runs of inserted content the placeholder's run properties. Content such as a hyperlink can't take run
 * properties itself, so its runs take them, and its text is formatted as the text around it is. Runs inside a run, such
 * as in its text box, are that content's own, and are left alone.
 */
const withRunPropertiesOnRuns = (element: Element, originalRunProperties: Element): Element => {
    if (element.name === "w:r") {
        return withRunProperties(element, originalRunProperties);
    }

    return element.elements
        ? { ...element, elements: element.elements.map((e) => withRunPropertiesOnRuns(e, originalRunProperties)) }
        : element;
};

/** Run properties, and others for what they don't set, in the schema's order */
const mergeRunProperties = (own: readonly Element[], others: readonly Element[]): Element[] => {
    const ownNames = new Set(own.map((e) => e.name));
    return [...others.filter((e) => !ownNames.has(e.name)), ...own].sort((a, b) => runPropertyRank(a) - runPropertyRank(b));
};

/**
 * Gives a run the placeholder's run properties. A run can only have one w:rPr, so properties the run
 * sets itself are kept, and the placeholder's fill in the rest.
 */
const withRunProperties = (runElement: Element, originalRunProperties: Element): Element => {
    const ownRunProperties = childElementsOf(runElement).find((e) => e.type === "element" && e.name === "w:rPr");

    if (!ownRunProperties) {
        return { ...runElement, elements: [originalRunProperties, ...childElementsOf(runElement)] };
    }

    const mergedRunProperties = {
        ...ownRunProperties,
        elements: mergeRunProperties(childElementsOf(ownRunProperties), childElementsOf(originalRunProperties)),
    };

    return { ...runElement, elements: childElementsOf(runElement).map((e) => (e === ownRunProperties ? mergedRunProperties : e)) };
};

/**
 * The order Office's schema puts a run's properties in: CT_RPr's elements, then Word 2010's text effects and
 * OpenType features. ISO 29500 allows any order, but Office and the Open XML SDK validator don't.
 */
const RUN_PROPERTY_ORDER = [
    "w:rStyle",
    "w:rFonts",
    "w:b",
    "w:bCs",
    "w:i",
    "w:iCs",
    "w:caps",
    "w:smallCaps",
    "w:strike",
    "w:dstrike",
    "w:outline",
    "w:shadow",
    "w:emboss",
    "w:imprint",
    "w:noProof",
    "w:snapToGrid",
    "w:vanish",
    "w:webHidden",
    "w:color",
    "w:spacing",
    "w:w",
    "w:kern",
    "w:position",
    "w:sz",
    "w:szCs",
    "w:highlight",
    "w:u",
    "w:effect",
    "w:bdr",
    "w:shd",
    "w:fitText",
    "w:vertAlign",
    "w:rtl",
    "w:cs",
    "w:em",
    "w:lang",
    "w:eastAsianLayout",
    "w:specVanish",
    "w:oMath",
    "w14:glow",
    "w14:shadow",
    "w14:reflection",
    "w14:textOutline",
    "w14:textFill",
    "w14:scene3d",
    "w14:props3d",
    "w14:ligatures",
    "w14:numForm",
    "w14:numSpacing",
    "w14:stylisticSets",
    "w14:cntxtAlts",
];

// A property that isn't listed keeps its place after the listed ones. w:rPrChange has to come after every other property
const runPropertyRank = (element: Element): number => {
    if (element.name === "w:rPrChange") {
        return RUN_PROPERTY_ORDER.length + 1;
    }
    const index = RUN_PROPERTY_ORDER.indexOf(element.name ?? "");
    return index === -1 ? RUN_PROPERTY_ORDER.length : index;
};

const childElementsOf = (element: Element): readonly Element[] => element.elements ?? [];

/**
 * The highest whole number id (w:id) of an element or anything in it.
 */
const highestIdIn = (element: Element): number => {
    const id = Number(element.attributes?.["w:id"]);
    return (element.elements ?? []).reduce((highest, child) => Math.max(highest, highestIdIn(child)), Number.isInteger(id) ? id : 0);
};

/** Creates ids that nothing in an element has, which is only searched once the first is needed */
const idsAfterThoseIn = (element: Element): (() => number) => {
    let highestId: number | undefined;
    return () => {
        highestId = (highestId ?? highestIdIn(element)) + 1;
        return highestId;
    };
};

const isInsideElementAtPath = (path: readonly number[], ancestorPath: readonly number[]): boolean =>
    path.length > ancestorPath.length && ancestorPath.every((index, i) => path[i] === index);

const withoutNestedParagraphs = (paragraphs: readonly IRenderedParagraphNode[]): readonly IRenderedParagraphNode[] =>
    paragraphs.filter((paragraph) => !paragraphs.some((other) => isInsideElementAtPath(paragraph.pathToParagraph, other.pathToParagraph)));

const goToElementFromPath = (json: Element, path: readonly number[]): Element => {
    let element = json;

    // We start from 1 because the first element is the root element
    // Which we do not want to double count
    for (let i = 1; i < path.length; i++) {
        const index = path[i];
        const nextElements = element.elements!;

        element = nextElements[index];
    }

    return element;
};

/** The elements on a path, from the root's child to the element at its end, such as those a paragraph is in and itself */
const elementsOnPath = (json: Element, path: readonly number[]): readonly Element[] =>
    path.map((_, depth) => goToElementFromPath(json, path.slice(0, depth + 1)));

const goToParentElementFromPath = (json: Element, path: readonly number[]): Element =>
    goToElementFromPath(json, path.slice(0, path.length - 1));

const getLastElementIndexFromPath = (path: readonly number[]): number => path[path.length - 1];
