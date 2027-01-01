/**
 * Section breaks in patched content: the sections of a {@link SectionsPatch}, and the break of a paragraph that a patch
 * replaces.
 *
 * @module
 */

import { Body } from "@file/document/body/body";
import { PageOrientation } from "@file/document/body/section-properties/properties/page-size";
import { type ISectionPropertiesOptions, SectionProperties } from "@file/document/body/section-properties/section-properties";
import type { FileChild } from "@file/file-child";
import type { IContext } from "@file/xml-components";
import type { PositiveUniversalMeasure } from "@util/values";
import { type XmlElement as Element, stringifyXmlable } from "@util/xml";

import type { SectionsPatch } from "./from-docx";
import { toJson } from "./util";

type SectionOptions = NonNullable<SectionsPatch["sections"][number]["properties"]>;

// Where a placeholder is, by what holds its paragraph, for the error when a section can't start there. A content
// control in the paragraph is replaced with it, as by a document patch, and only one that holds the paragraph is here
const PLACES: Readonly<Record<string, string>> = {
    "w:tc": "table",
    "w:hdr": "header",
    "w:ftr": "footer",
    "w:txbxContent": "text box",
    "w:footnote": "footnote",
    "w:endnote": "endnote",
    "w:comment": "comment",
    "w:sdtContent": "content control",
};

/** The block content shared by document bodies and table cells, excluding run-level elements. */
export const BLOCK_CONTENT: ReadonlySet<string | undefined> = new Set(["w:p", "w:tbl", "w:sdt", "w:customXml", "w:altChunk"]);

// The order CT_SectPr gives its elements. References to headers and footers, which come first, can be in any order
const SECTION_PROPERTY_ORDER: readonly (string | readonly string[])[] = [
    ["w:headerReference", "w:footerReference"],
    "w:footnotePr",
    "w:endnotePr",
    "w:type",
    "w:pgSz",
    "w:pgMar",
    "w:paperSrc",
    "w:pgBorders",
    "w:lnNumType",
    "w:pgNumType",
    "w:cols",
    "w:formProt",
    "w:vAlign",
    "w:noEndnote",
    "w:titlePg",
    "w:textDirection",
    "w:bidi",
    "w:rtlGutter",
    "w:docGrid",
    "w:printerSettings",
    "w:sectPrChange",
];

// The element of the section properties each option writes, and those of its page options
const OPTION_ELEMENTS: Readonly<Record<string, string>> = {
    footnoteProperties: "w:footnotePr",
    endnoteProperties: "w:endnotePr",
    type: "w:type",
    lineNumbers: "w:lnNumType",
    column: "w:cols",
    verticalAlign: "w:vAlign",
    titlePage: "w:titlePg",
    bidirectional: "w:bidi",
    grid: "w:docGrid",
    revision: "w:sectPrChange",
};
const PAGE_OPTION_ELEMENTS: Readonly<Record<string, string>> = {
    size: "w:pgSz",
    margin: "w:pgMar",
    pageNumbers: "w:pgNumType",
    borders: "w:pgBorders",
    textDirection: "w:textDirection",
};

// The elements the options write whole, rather than over the template's: an on/off element written as on has no w:val,
// which would leave the template's off, and a revision is of the section's properties as they were
const WRITTEN_WHOLE: ReadonlySet<string | undefined> = new Set(["w:titlePg", "w:bidi", "w:sectPrChange"]);

// The order of the elements in those the options write with elements in them (CT_FtnProps, CT_EdnProps and
// CT_PageBorders). Those of CT_Columns are all w:col
const CHILD_ORDER: Readonly<Record<string, readonly string[]>> = {
    "w:footnotePr": ["w:pos", "w:numFmt", "w:numStart", "w:numRestart"],
    "w:endnotePr": ["w:pos", "w:numFmt", "w:numStart", "w:numRestart"],
    "w:pgBorders": ["w:top", "w:left", "w:bottom", "w:right"],
};

const MARGINS = {
    top: "w:top",
    right: "w:right",
    bottom: "w:bottom",
    left: "w:left",
    header: "w:header",
    footer: "w:footer",
    gutter: "w:gutter",
};

/**
 * Throws if a paragraph a {@link SectionsPatch} replaces isn't in the document's body, where it is the only place a
 * section can start.
 *
 * @param parent - What holds the paragraph
 * @param patchText - The placeholder, such as "{{body}}"
 */
export const assertSectionsCanStartIn = (parent: Element, patchText: string): void => {
    if (parent.name !== "w:body") {
        const place = PLACES[String(parent.name)] ?? `"${parent.name}" element`;
        throw new Error(
            `The placeholder "${patchText}" of a PatchType.SECTIONS patch is in a ${place}, where a section can't start. Put it in a paragraph of the document's body`,
        );
    }
};

/**
 * The content a patch puts in place of a paragraph, made to end the section that the paragraph ended, if it did, so
 * the section break isn't lost with the paragraph.
 *
 * @param paragraph - The paragraph the patch replaces
 * @param elements - The patch's content
 */
export const keepingSectionBreakOf = (paragraph: Element, elements: readonly Element[]): readonly Element[] => {
    const sectionProperties = sectionPropertiesOf(paragraph);
    return sectionProperties ? endingSection(elements, sectionProperties) : elements;
};

/**
 * Replaces a paragraph of the body with the sections of a {@link SectionsPatch}, writing the section breaks around and
 * between them.
 *
 * The section of the template that the paragraph is in is split: its content before the paragraph ends with a copy of
 * its properties, and its content after the paragraph carries on with them. Each section's properties are a copy of
 * the template section's, with what the section's options give. A first section without options carries on the
 * template's content before it, and so does a last one the content after it.
 *
 * @param body - The body, which holds the paragraph
 * @param index - Where the paragraph is in the body
 * @param sections - The sections
 * @param context - The context the sections are written in
 * @param write - Writes a section's content as elements of the body, as a document patch's content is written
 */
export const patchSections = ({
    body,
    index,
    sections,
    context,
    write,
}: {
    readonly body: Element;
    readonly index: number;
    readonly sections: SectionsPatch["sections"];
    readonly context: IContext;
    readonly write: (children: readonly FileChild[], context: IContext) => readonly Element[];
}): void => {
    const elements = body.elements!;
    const paragraph = elements[index];
    if (sections.length === 0) {
        // eslint-disable-next-line functional/immutable-data
        elements.splice(index, 1, ...keepingSectionBreakOf(paragraph, []));
        return;
    }

    // A section's properties are where it ends: in the paragraph that ends it, or the body's own for the last section
    const endsSection = sectionPropertiesOf(paragraph);
    const template = endsSection ??
        elements
            .slice(index + 1)
            .map((element) => (element.name === "w:sectPr" ? element : sectionPropertiesOf(element)))
            .find((element) => element !== undefined) ?? { type: "element", name: "w:sectPr", elements: [] };

    // Each section's content is written as if it were in a document's body with the section's properties, so its tables
    // work out their widths, such as a percentage of the text's, from the section's pages
    const written = sections.map(({ properties, children }) => ({
        properties,
        elements: write(children, withTextWidthOf(sectionPropertiesFor(template, properties, context), context)),
    }));

    // Only the first piece of the template's section starts as it does. The pieces after it are each given its
    // properties without those of its start
    let split = false;
    const propertiesOfPiece = (options: SectionOptions | undefined): Element => {
        const properties = sectionPropertiesFor(split ? withoutStartOf(template) : template, options, context);
        split = true;
        return properties;
    };

    // The template's content before the paragraph ends with its section's properties, unless there is none, as when
    // the paragraph starts the section, or the first section carries it on
    const before: Element[] = [];
    if (sections[0].properties && hasContentBefore(elements, index)) {
        const properties = propertiesOfPiece(undefined);
        const previousIndex = lastBeforeMoveEnd(elements.slice(0, index));
        const previous = elements[previousIndex];
        if (canHoldSectionBreak(previous)) {
            // eslint-disable-next-line functional/immutable-data
            elements[previousIndex] = withSectionProperties(previous, properties);
        } else {
            // eslint-disable-next-line functional/immutable-data
            before.push(withSectionProperties({ type: "element", name: "w:p", elements: [] }, properties));
        }
    }

    // Each section but the last ends with its properties. The last one does too, unless the template's content after
    // the paragraph carries it on
    const inserted = written.flatMap(({ properties, elements: content }, i) =>
        i < sections.length - 1 || properties || endsSection ? endingSection(content, propertiesOfPiece(properties)) : content,
    );

    // The template's content after the paragraph is a piece of its section after the first, once it is split
    if (split && !endsSection) {
        // eslint-disable-next-line functional/immutable-data
        template.elements = withoutStartOf(template).elements;
    }

    // eslint-disable-next-line functional/immutable-data
    elements.splice(index, 1, ...before, ...inserted);
};

/**
 * A context to write the content of a section with these properties in, in which a table works out its width from the
 * section's pages, as it does in a document's body: from the width of the paper less the side margins and the gutter,
 * shared among the section's columns.
 */
const withTextWidthOf = (sectionProperties: Element, context: IContext): IContext => {
    const columns = elementOf(sectionProperties, "w:cols");
    const body = new Body();
    body.addSection({
        page: { size: paperOf(elementOf(sectionProperties, "w:pgSz")), margin: marginsOf(elementOf(sectionProperties, "w:pgMar")) },
        column: columns && {
            // Word writes a single column without w:num
            count: Number(columns.attributes?.["w:num"] ?? 1),
            space: measureOf(columns.attributes?.["w:space"]),
        },
    });
    return { ...context, stack: [body] };
};

const sectionPropertiesOf = (element: Element): Element | undefined =>
    element.name === "w:p" ? element.elements?.find((e) => e.name === "w:pPr")?.elements?.find((e) => e.name === "w:sectPr") : undefined;

/**
 * Whether the section the paragraph at `index` is in has content before it, rather than starting with it.
 */
const hasContentBefore = (elements: readonly Element[], index: number): boolean => {
    const previousBlock = elements
        .slice(0, index)
        .reverse()
        .find((element) => BLOCK_CONTENT.has(element.name));
    return previousBlock !== undefined && sectionPropertiesOf(previousBlock) === undefined;
};

/**
 * Where the last of some elements is, but for the end of a tracked move after a paragraph moved to there. It is past them
 * all when there is none. The end of a move away from there isn't left out, as the paragraph before it can't hold a
 * section break either.
 */
const lastBeforeMoveEnd = (elements: readonly Element[]): number =>
    elements.length - 1 - [...elements].reverse().findIndex(({ name }) => name !== "w:moveToRangeEnd");

/**
 * Whether an element is a paragraph that a section break can go in. One whose mark is tracked as deleted or moved elsewhere
 * can't hold it, as Word removes the paragraph, and the section break in it, when the change is accepted.
 */
const canHoldSectionBreak = (element: Element | undefined): element is Element => {
    if (element?.name !== "w:p") {
        return false;
    }
    const mark = element.elements?.find((e) => e.name === "w:pPr")?.elements?.find((e) => e.name === "w:rPr");
    return !mark?.elements?.some(({ name }) => name === "w:del" || name === "w:moveFrom");
};

/**
 * Elements, such as a patch's content, made to end a section with these properties. They go in the last element, as
 * Word puts them in the last paragraph of a section, or in an empty paragraph after it when it can't hold them, such as
 * a table. The end of a move after a paragraph moved to there stays after it.
 */
const endingSection = (elements: readonly Element[], sectionProperties: Element): readonly Element[] => {
    const index = lastBeforeMoveEnd(elements);
    const last = elements[index];
    return canHoldSectionBreak(last)
        ? [...elements.slice(0, index), withSectionProperties(last, sectionProperties), ...elements.slice(index + 1)]
        : [...elements, withSectionProperties({ type: "element", name: "w:p", elements: [] }, sectionProperties)];
};

/**
 * A copy of a paragraph that ends a section with these properties. CT_PPr puts them after the paragraph's own
 * properties, and before the revision of those.
 */
const withSectionProperties = (paragraph: Element, sectionProperties: Element): Element => {
    const children = paragraph.elements ?? [];
    const properties = children.find((e) => e.name === "w:pPr");
    if (!properties) {
        return { ...paragraph, elements: [{ type: "element", name: "w:pPr", elements: [sectionProperties] }, ...children] };
    }
    const propertyElements = properties.elements ?? [];
    const revision = propertyElements.findIndex((e) => e.name === "w:pPrChange");
    const at = revision === -1 ? propertyElements.length : revision;
    const withThem = { ...properties, elements: [...propertyElements.slice(0, at), sectionProperties, ...propertyElements.slice(at)] };
    return { ...paragraph, elements: children.map((e) => (e === properties ? withThem : e)) };
};

/**
 * A copy of a section's properties without what only its start has, for a piece of it after the first: a first page
 * with headers and footers of its own (`w:titlePg`), and the number its pages start from.
 */
const withoutStartOf = (sectionProperties: Element): Element => ({
    ...sectionProperties,
    elements: (sectionProperties.elements ?? []).flatMap((element) => {
        if (element.name === "w:titlePg") {
            return [];
        }
        if (element.name === "w:pgNumType") {
            const attributes = Object.fromEntries(Object.entries(element.attributes ?? {}).filter(([name]) => name !== "w:start"));
            return Object.keys(attributes).length > 0 ? [{ ...element, attributes }] : [];
        }
        return [element];
    }),
});

/**
 * The properties of a section that starts from the template's section and changes what the options give.
 *
 * The options are written as a document's section's are, with what they leave out of the paper's size, the margins and
 * the grid taken from the template, and each element they write takes the place of the template's, keeping what the
 * options leave out of it.
 */
const sectionPropertiesFor = (template: Element, options: SectionOptions | undefined, context: IContext): Element => {
    const copy = copyOf(template);
    if (!options) {
        return copy;
    }

    const [written] = toJson(stringifyXmlable(new SectionProperties(optionsFrom(template, options)).prepForXml(context)!)).elements!;
    const names = [...elementsGivenIn(options, OPTION_ELEMENTS), ...elementsGivenIn(options.page ?? {}, PAGE_OPTION_ELEMENTS)];
    return written
        .elements!.filter((element) => names.includes(String(element.name)))
        .reduce(
            (properties, element) => withElement(properties, mergedWith(templateElementFor(properties, element, options), element)),
            copy,
        );
};

/**
 * The template's element that an element the options write keeps what they leave out of. Equal widths leave out the
 * template's w:col elements, just as the writer leaves out any widths the options give. If the template's widths were
 * in use, their number is kept unless the options give a count. A count of columns without their widths also makes the
 * columns equal, as in a document, leaving out the template's w:equalWidth as well.
 */
const templateElementFor = (properties: Element, element: Element, options: SectionOptions): Element | undefined => {
    const templateElement = elementOf(properties, String(element.name));
    if (element.name !== "w:cols" || !templateElement) {
        return templateElement;
    }
    if (options.column?.equalWidth === true) {
        const children = templateElement.elements ?? [];
        const elements = children.filter((child) => child.type !== "element" || child.name !== "w:col");
        const count = children.length - elements.length;
        const { attributes: templateAttributes } = templateElement;
        const unequal = ["0", "false", "off"].includes(String(templateAttributes?.["w:equalWidth"]).trim());
        const useCount = options.column.count === undefined && unequal && count > 0;
        return { ...templateElement, attributes: useCount ? { ...templateAttributes, "w:num": count } : templateAttributes, elements };
    }
    if (options.column?.count === undefined || options.column.children !== undefined) {
        return templateElement;
    }
    const attributes = Object.fromEntries(Object.entries(templateElement.attributes ?? {}).filter(([name]) => name !== "w:equalWidth"));
    return { ...templateElement, attributes, elements: [] };
};

/**
 * An element the options write, with what they leave out of the template's: its attributes, such as the number of
 * columns when only the space between them is given, and its elements of the names the options don't write, such as the
 * position of footnotes when only their numbering is given. The options write only what they give, so theirs win.
 */
const mergedWith = (templateElement: Element | undefined, element: Element): Element => {
    if (!templateElement || WRITTEN_WHOLE.has(element.name)) {
        return element;
    }
    const written = element.elements ?? [];
    const names = new Set(written.map((e) => e.name));
    const order = CHILD_ORDER[String(element.name)] ?? [];
    const rank = (e: Element): number => (order.includes(String(e.name)) ? order.indexOf(String(e.name)) : order.length);
    return {
        ...element,
        attributes: { ...templateElement.attributes, ...element.attributes },
        elements: [...(templateElement.elements ?? []).filter((e) => !names.has(e.name)), ...written].sort((a, b) => rank(a) - rank(b)),
    };
};

/**
 * The elements that the options given write, of those each option writes.
 */
const elementsGivenIn = (options: object, elements: Readonly<Record<string, string>>): readonly string[] =>
    Object.entries(elements).flatMap(([option, name]) => ((options as Record<string, unknown>)[option] === undefined ? [] : [name]));

/**
 * The options to write a section's properties with: the section's own, with what they leave out of the paper's size,
 * the margins and the grid taken from the template.
 */
const optionsFrom = (template: Element, { page, grid, ...options }: SectionOptions): ISectionPropertiesOptions => ({
    ...options,
    page: page && {
        ...page,
        size: page.size && { ...paperOf(elementOf(template, "w:pgSz")), ...page.size },
        margin: page.margin && { ...marginsOf(elementOf(template, "w:pgMar")), ...page.margin },
    },
    grid: grid && { ...gridOf(elementOf(template, "w:docGrid")), ...grid },
});

/**
 * The template's paper, as a section's options give it: its width and height are the paper's, before it is turned for
 * a landscape page, as `w:pgSz` gives them after.
 */
const paperOf = (pageSize: Element | undefined): NonNullable<NonNullable<ISectionPropertiesOptions["page"]>["size"]> => {
    const width = measureOf(pageSize?.attributes?.["w:w"]);
    const height = measureOf(pageSize?.attributes?.["w:h"]);
    const orientation = pageSize?.attributes?.["w:orient"] as (typeof PageOrientation)[keyof typeof PageOrientation] | undefined;
    const code = pageSize?.attributes?.["w:code"];
    const landscape = orientation === PageOrientation.LANDSCAPE;
    return {
        width: landscape ? height : width,
        height: landscape ? width : height,
        orientation,
        code: code === undefined ? undefined : Number(code),
    };
};

const marginsOf = (pageMargin: Element | undefined): NonNullable<NonNullable<ISectionPropertiesOptions["page"]>["margin"]> =>
    Object.fromEntries(Object.entries(MARGINS).map(([option, attribute]) => [option, measureOf(pageMargin?.attributes?.[attribute])]));

const gridOf = (grid: Element | undefined): NonNullable<ISectionPropertiesOptions["grid"]> => {
    const numberOf = (attribute: string): number | undefined =>
        grid?.attributes?.[attribute] === undefined ? undefined : Number(grid.attributes[attribute]);
    return {
        linePitch: numberOf("w:linePitch"),
        charSpace: numberOf("w:charSpace"),
        type: grid?.attributes?.["w:type"] as NonNullable<ISectionPropertiesOptions["grid"]>["type"],
    };
};

// A measure of the template, which is twips, or a measure with its unit, such as "1in"
const measureOf = (value: string | number | undefined): number | PositiveUniversalMeasure | undefined =>
    value === undefined ? undefined : /^-?\d+$/.test(String(value)) ? Number(value) : (String(value) as PositiveUniversalMeasure);

const elementOf = (sectionProperties: Element, name: string): Element | undefined =>
    sectionProperties.elements?.find((element) => element.name === name);

const rankOf = (element: Element): number =>
    SECTION_PROPERTY_ORDER.findIndex((names) =>
        typeof names === "string" ? names === element.name : names.includes(String(element.name)),
    );

/**
 * A copy of section properties with an element, in place of the one of its name, or where CT_SectPr puts it.
 */
const withElement = (sectionProperties: Element, element: Element): Element => {
    const elements = sectionProperties.elements ?? [];
    const existing = elements.findIndex((e) => e.name === element.name);
    if (existing !== -1) {
        return { ...sectionProperties, elements: elements.map((e, i) => (i === existing ? element : e)) };
    }
    const at = elements.findIndex((e) => rankOf(e) > rankOf(element));
    return {
        ...sectionProperties,
        elements: at === -1 ? [...elements, element] : [...elements.slice(0, at), element, ...elements.slice(at)],
    };
};

const copyOf = (element: Element): Element => JSON.parse(JSON.stringify(element)) as Element;
