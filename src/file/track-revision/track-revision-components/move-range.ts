/**
 * Move range module for track changes: where the text of a tracked move starts and ends.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5.23, §17.13.5.24, §17.13.5.27 and §17.13.5.28
 *
 * @module
 */
import { FileChild } from "@file/file-child";
import { XmlAttributeComponent, XmlComponent } from "@file/xml-components";

import type { IChangedAttributesProperties } from "../track-revision";

type IMoveRangeOptions = {
    /** The name of the move, the same for the place the text was moved from and the place it was moved to */
    readonly name: string;
} & IChangedAttributesProperties;

class MoveRangeAttributes extends XmlAttributeComponent<{ readonly id: number } & Partial<IMoveRangeOptions>> {
    protected readonly xmlKeys = { id: "w:id", author: "w:author", date: "w:date", name: "w:name" };
}

/**
 * The start of text that was moved elsewhere in a tracked change. Put it in a paragraph, before the text.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="moveFromRangeStart" type="CT_MoveBookmark"/>
 * ```
 */
export class MoveFromRangeStart extends XmlComponent {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "MoveFromRangeStart";

    public constructor(options: IMoveRangeOptions) {
        super("w:moveFromRangeStart");
        this.root.push(new MoveRangeAttributes(options));
    }
}

/**
 * The end of text that was moved elsewhere in a tracked change, with the id of its `MoveFromRangeStart`. When a whole
 * paragraph was moved, put it after the paragraph, in the section's children, so the range has the paragraph mark in it.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="moveFromRangeEnd" type="CT_MarkupRange"/>
 * ```
 */
export class MoveFromRangeEnd extends FileChild {
    // Only in the type: with no members of its own, any FileChild would type check as one
    declare private readonly brand: "MoveFromRangeEnd";

    public constructor(id: number) {
        super("w:moveFromRangeEnd");
        this.root.push(new MoveRangeAttributes({ id }));
    }
}

/**
 * The start of text that was moved here in a tracked change, with the name of the `MoveFromRangeStart` it came from.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="moveToRangeStart" type="CT_MoveBookmark"/>
 * ```
 */
export class MoveToRangeStart extends XmlComponent {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "MoveToRangeStart";

    public constructor(options: IMoveRangeOptions) {
        super("w:moveToRangeStart");
        this.root.push(new MoveRangeAttributes(options));
    }
}

/**
 * The end of text that was moved here in a tracked change, with the id of its `MoveToRangeStart`. When a whole paragraph
 * was moved, put it after the paragraph, in the section's children, so the range has the paragraph mark in it.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="moveToRangeEnd" type="CT_MarkupRange"/>
 * ```
 */
export class MoveToRangeEnd extends FileChild {
    // Only in the type: with no members of its own, any FileChild would type check as one
    declare private readonly brand: "MoveToRangeEnd";

    public constructor(id: number) {
        super("w:moveToRangeEnd");
        this.root.push(new MoveRangeAttributes({ id }));
    }
}
