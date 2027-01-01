/**
 * XML traverser for searching paragraph content in OOXML documents.
 *
 * @module
 */

import type { XmlElement as Element } from "@util/xml";

import { type IRenderedParagraphNode, findTextInParagraph, renderParagraphNode } from "./run-renderer";

/**
 * Wrapper for XML elements that tracks position in the document tree.
 *
 * @property element - The XML element
 * @property index - Position index among siblings
 * @property parent - Parent element wrapper (undefined for root)
 */
export type ElementWrapper = {
    readonly element: Element;
    readonly index: number;
    readonly parent: ElementWrapper | undefined;
};

/**
 * The text of the paragraphs in each element that has been searched, so an element without a placeholder isn't searched
 * for it again. It has every element down to the outermost paragraphs, but none of those in a paragraph. An element's
 * text must be taken out when anything in the element changes. See {@link forgetTextsOnPath}.
 */
export type ParagraphTexts = Map<Element, string>;

const elementsToWrapper = (wrapper: ElementWrapper): readonly ElementWrapper[] =>
    wrapper.element.elements?.map((e, i) => ({
        element: e,
        index: i,
        parent: wrapper,
    })) ?? [];

/**
 * Traverses an XML document tree to find and render all paragraphs.
 *
 * Uses breadth-first search to walk through the XML structure, identifying
 * all paragraph elements (w:p) and rendering their text content along with
 * positional information. The replacer relies on this order: shallower
 * paragraphs come first, and at the same depth, earlier ones come first.
 *
 * @param node - The root XML element to traverse
 * @param isSearched - Whether to look in an element, and for paragraphs in it (default: every element)
 * @returns Array of rendered paragraph nodes with text content and positions
 *
 * @example
 * ```typescript
 * const paragraphs = traverse(documentElement);
 * paragraphs.forEach(p => console.log(p.text));
 * ```
 */
export const traverse = (node: Element, isSearched: (element: Element) => boolean = () => true): readonly IRenderedParagraphNode[] => {
    const renderedParagraphs: IRenderedParagraphNode[] = [];

    const queue: ElementWrapper[] = [
        ...elementsToWrapper({
            element: node,
            index: 0,
            parent: undefined,
        }),
    ];

    // for...of visits the elements pushed while it runs, so the queue is read in order without shift(), which moves every
    // remaining element each time and made the traversal quadratic
    for (const currentNode of queue) {
        if (currentNode.element.name === "w:p") {
            // eslint-disable-next-line functional/immutable-data
            renderedParagraphs.push(renderParagraphNode(currentNode));
        }
        // One at a time: queue.push(...children) throws on a body with more children than a call can take as arguments
        for (const child of elementsToWrapper(currentNode)) {
            if (isSearched(child.element)) {
                // eslint-disable-next-line functional/immutable-data
                queue.push(child);
            }
        }
    }

    return renderedParagraphs;
};

/**
 * The text of every paragraph in an element, and of the element itself if it is a paragraph, as they are rendered.
 */
const textIn = (element: Element, texts: ParagraphTexts): string => {
    const known = texts.get(element);
    if (known !== undefined) {
        return known;
    }
    const text = (
        element.name === "w:p"
            ? traverse({ elements: [element] }).map((paragraph) => paragraph.text)
            : (element.elements ?? []).map((child) => textIn(child, texts))
    ).join("\n");
    // eslint-disable-next-line functional/immutable-data
    texts.set(element, text);
    return text;
};

/**
 * Takes the texts of the elements on a path out of the known texts, as what is at the end of the path is about to
 * change. Those are the only known texts that change with it, as only they are of elements that hold it.
 *
 * @param texts - The known texts
 * @param node - The root XML element, which the path starts with
 * @param path - Position indices from the root, such as a rendered paragraph's `pathToParagraph`
 */
export const forgetTextsOnPath = (texts: ParagraphTexts, node: Element, path: readonly number[]): void => {
    let element = node;
    // eslint-disable-next-line functional/immutable-data
    texts.delete(element);
    for (const index of path.slice(1)) {
        element = element.elements![index];
        // eslint-disable-next-line functional/immutable-data
        texts.delete(element);
    }
};

/**
 * Finds all paragraphs containing specific text.
 *
 * Traverses the document and filters paragraphs to find those containing
 * the specified text string. Useful for locating placeholder text that
 * needs to be replaced.
 *
 * @param node - The root XML element to search
 * @param text - The text to search for
 * @param texts - The texts known from earlier searches, which are added to. With them, only the elements that hold the
 * text are searched, and the same paragraphs are found
 * @returns Array of paragraph nodes containing the text
 *
 * @example
 * ```typescript
 * const matches = findLocationOfText(documentElement, "{{name}}");
 * // Returns all paragraphs containing "{{name}}"
 * ```
 */
export const findLocationOfText = (node: Element, text: string, texts?: ParagraphTexts): readonly IRenderedParagraphNode[] => {
    if (texts) {
        // Makes the texts of the elements outside paragraphs known again, so one that isn't known is in a paragraph
        textIn(node, texts);
    }
    return traverse(node, (element) => texts?.get(element)?.includes(text) ?? true).filter((p) => findTextInParagraph(p, text) !== -1);
};
