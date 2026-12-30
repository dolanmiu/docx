/**
 * The ids of embedded files (`w:object`) in copies of what is in an existing document.
 *
 * @module
 */
import { uniqueId } from "@util/convenience-functions";
import type { XmlElement as Element } from "@util/xml";

/**
 * Gives the embedded files in a copy of elements that are in a document ids of their own.
 */
export type RenumberObjects = (elements: readonly Element[]) => readonly Element[];

const oleObjectsIn = (element: Element): readonly Element[] => [
    ...(element.name === "o:OLEObject" ? [element] : []),
    ...(element.elements ?? []).flatMap(oleObjectsIn),
];

/**
 * Creates a function that gives each embedded file in a copy a new id for the shape it is drawn as, which its OLE data
 * refers to (`ShapeID`), and a new `ObjectID`. When embedded files share a shape's id, Word only opens the file of the
 * first, and shows the others as pictures, whose files are gone once Word saves the document.
 *
 * @param parts - The document's XML parts, parsed, by their paths, whose objects' ids aren't given again
 */
export const renumberObjectsAvoiding = (parts: ReadonlyMap<string, Element>): RenumberObjects => {
    // The document is only searched for its objects' ids once one is copied
    let taken: ReadonlySet<string> | undefined;
    let last = 0;
    const createObjectId = (): string => {
        taken ??= new Set([...parts.values()].flatMap(oleObjectsIn).map(({ attributes }) => String(attributes?.ObjectID)));
        do {
            last++;
        } while (taken.has(`_${last}`));
        return `_${last}`;
    };

    const renumberObject = (object: Element): Element => {
        const shapeIds = new Map(oleObjectsIn(object).map(({ attributes }) => [attributes?.ShapeID, `EmbeddedFile${uniqueId()}`]));
        const attributesOf = ({ name, attributes }: Element): Element["attributes"] => {
            if (name === "o:OLEObject") {
                return { ...attributes, ShapeID: shapeIds.get(attributes?.ShapeID), ObjectID: createObjectId() };
            }
            const shapeId = name === "v:shape" ? shapeIds.get(attributes?.id) : undefined;
            return shapeId === undefined ? attributes : { ...attributes, id: shapeId };
        };
        const renumberIn = (element: Element): Element => ({
            ...element,
            attributes: attributesOf(element),
            ...(element.elements === undefined ? {} : { elements: element.elements.map(renumberIn) }),
        });
        return renumberIn(object);
    };

    const renumber = (element: Element): Element => {
        if (element.name === "w:object") {
            return renumberObject(element);
        }
        return element.elements === undefined ? element : { ...element, elements: element.elements.map(renumber) };
    };

    return (elements) => elements.map(renumber);
};
