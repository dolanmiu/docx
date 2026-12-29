/**
 * Parses HTML, and helpers for the elements and text of parsed HTML.
 *
 * @module
 */
import type { ChildNode, Document, Element } from "domhandler";
import { type Token, type TreeAdapter, parse } from "parse5";
import { type Htmlparser2TreeAdapterMap, adapter } from "parse5-htmlparser2-tree-adapter";

// Characters XML 1.0 doesn't allow, which would make Word say the document is unreadable
// eslint-disable-next-line no-control-regex
const NOT_IN_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
// A pair of surrogates, which is kept, or a lone half of one, which XML doesn't allow either
const SURROGATES = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g;

/** Text without the characters XML doesn't allow */
export const withoutInvalidCharacters = (text: string): string =>
    text.replace(NOT_IN_XML, "").replace(SURROGATES, (match) => (match.length === 2 ? match : ""));

const withValidValues = (attributes: readonly Token.Attribute[]): Token.Attribute[] =>
    attributes.map((attribute) => ({ ...attribute, value: withoutInvalidCharacters(attribute.value) }));

// The parser's tree, without the characters XML doesn't allow in its text and attribute values. They are left out
// once character references are read, so a U+FFFE written as one is left out too. docx keeps U+FFFE and U+FFFF in
// what it writes, as the patcher uses U+FFFF, so docx/html leaves them out here, once, for all it reads from the HTML
const TREE_ADAPTER: TreeAdapter<Htmlparser2TreeAdapterMap> = {
    ...adapter,
    createElement: (tagName, namespaceURI, attributes) => adapter.createElement(tagName, namespaceURI, withValidValues(attributes)),
    adoptAttributes: (recipient, attributes) => adapter.adoptAttributes(recipient, withValidValues(attributes)),
    // The parser gives a pair of surrogates in one piece of text, so a piece's lone halves are on their own in the HTML
    insertText: (parent, text) => {
        const valid = withoutInvalidCharacters(text);
        if (valid !== "") {
            adapter.insertText(parent, valid);
        }
    },
    insertTextBefore: (parent, text, reference) => {
        const valid = withoutInvalidCharacters(text);
        if (valid !== "") {
            adapter.insertTextBefore(parent, valid, reference);
        }
    },
};

/** Parses HTML as a browser does, without the characters XML doesn't allow in its text and attribute values */
export const parseHtml = (html: string): Document => parse<Htmlparser2TreeAdapterMap>(html, { treeAdapter: TREE_ADAPTER });

/** Whether a node is an element: `<script>` and `<style>` are elements of their own types */
export const isElement = (node: ChildNode): node is Element => node.type === "tag" || node.type === "script" || node.type === "style";

/** An element's children that are elements */
export const elementsOf = (element: Element): readonly Element[] => element.children.filter(isElement);

/**
 * The text in a node and the elements in it, in order, read without recursion, so no depth of elements is too deep
 *
 * @param skipped - Elements in it whose text is left out
 */
export const textOf = (node: ChildNode, skipped: Pick<ReadonlySet<ChildNode>, "has"> = new Set()): string => {
    const stack: ChildNode[] = [node];
    let text = "";
    while (stack.length > 0) {
        // eslint-disable-next-line functional/immutable-data
        const current = stack.pop()!;
        if (skipped.has(current)) {
            continue;
        }
        if (current.type === "text") {
            text += current.data;
        } else if ("children" in current) {
            for (let index = current.children.length - 1; index >= 0; index--) {
                // eslint-disable-next-line functional/immutable-data
                stack.push(current.children[index]);
            }
        }
    }
    return text;
};

/** An element and the elements in it, in order, read without recursion, so no depth of elements is too deep */
export const descendantsOf = (element: Element): readonly Element[] => {
    const elements: Element[] = [];
    const stack: Element[] = [element];
    while (stack.length > 0) {
        // eslint-disable-next-line functional/immutable-data
        const current = stack.pop()!;
        // eslint-disable-next-line functional/immutable-data
        elements.push(current);
        const children = elementsOf(current);
        for (let index = children.length - 1; index >= 0; index--) {
            // eslint-disable-next-line functional/immutable-data
            stack.push(children[index]);
        }
    }
    return elements;
};

/** Whether an element has a class */
export const hasClass = (element: Element, name: string): boolean => (element.attribs.class ?? "").split(/\s+/).includes(name);

/**
 * The id in a link's fragment, such as `fn:1` for `#fn%3A1`, without the characters XML doesn't allow that it has
 * percent-encoded, as they were left out of the ids it goes to as the HTML was parsed
 */
export const decodeFragment = (fragment: string): string => {
    try {
        return withoutInvalidCharacters(decodeURIComponent(fragment));
    } catch {
        return fragment;
    }
};

/**
 * A link's address as a URL parser reads it, without the tabs and new lines anywhere in it, and the control characters
 * and spaces around it, with a delete character percent-encoded. The other control characters, which XML doesn't
 * allow, were left out as the HTML was parsed
 */
export const hrefOf = (element: Element): string | undefined =>
    element.attribs.href
        ?.replace(/[\t\n\r]/g, "")
        // eslint-disable-next-line no-control-regex
        .replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, "")
        .replace(/\u007F/g, "%7F");
