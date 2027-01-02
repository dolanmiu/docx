/**
 * Tracked changes to content controls (`w:sdt`), which are ranges around their start and their end, apart from the
 * changes to what is in them.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5.4 to §17.13.5.11
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="customXmlInsRangeStart" type="CT_TrackChange"/>
 * <xsd:element name="customXmlInsRangeEnd" type="CT_Markup"/>
 * <xsd:element name="customXmlDelRangeStart" type="CT_TrackChange"/>
 * <xsd:element name="customXmlDelRangeEnd" type="CT_Markup"/>
 * <xsd:element name="customXmlMoveFromRangeStart" type="CT_TrackChange"/>
 * <xsd:element name="customXmlMoveFromRangeEnd" type="CT_Markup"/>
 * <xsd:element name="customXmlMoveToRangeStart" type="CT_TrackChange"/>
 * <xsd:element name="customXmlMoveToRangeEnd" type="CT_Markup"/>
 * ```
 *
 * @module
 */
import { BuilderElement, XmlComponent } from "@file/xml-components";

import { ChangeAttributes, type IChangedAttributesProperties } from "../track-revision";

/** A tracked change to a content control, which is written as two changes, one to its start and one to its end */
export type IContentControlChange = {
    /** The id of the change to the end of the content control, as `id` is that of the change to its start */
    readonly endId: number;
} & IChangedAttributesProperties;

/** The tracked changes to a content control, apart from those to what is in it. One can be inserted and then deleted */
export type IContentControlChanges = {
    /** Marks the content control as inserted, for change tracking */
    readonly insertion?: IContentControlChange;
    /** Marks the content control as moved elsewhere, between a `MoveFromRangeStart` and a `MoveFromRangeEnd` */
    readonly moveFrom?: IContentControlChange;
    /** Marks the content control as moved here, between a `MoveToRangeStart` and a `MoveToRangeEnd` */
    readonly moveTo?: IContentControlChange;
    /** Marks the content control as deleted, for change tracking */
    readonly deletion?: IContentControlChange;
};

const RANGES = [
    ["insertion", "w:customXmlInsRange"],
    ["moveFrom", "w:customXmlMoveFromRange"],
    ["moveTo", "w:customXmlMoveToRange"],
    ["deletion", "w:customXmlDelRange"],
] as const;

class RangeStart extends XmlComponent {
    public constructor(range: string, { id, author, date }: IChangedAttributesProperties) {
        super(`${range}Start`);
        this.root.push(new ChangeAttributes({ id, author, date }));
    }
}

const createRangeEnd = (range: string, id: number): XmlComponent =>
    new BuilderElement({ name: `${range}End`, attributes: { id: { key: "w:id", value: id } } });

/**
 * What to write around a content control and around what is in it for the tracked changes to it: a range from before
 * its start to the start of its content, and one from the end of its content to after its end.
 */
export const trackContentControl = (
    options: IContentControlChanges,
): Readonly<Record<"before" | "contentStart" | "contentEnd" | "after", readonly XmlComponent[]>> => {
    const changes = RANGES.flatMap(([option, range]) => {
        const change = options[option];
        return change ? [{ range, change }] : [];
    });
    return {
        before: changes.map(({ range, change }) => new RangeStart(range, change)),
        contentStart: changes.map(({ range, change }) => createRangeEnd(range, change.id)),
        contentEnd: changes.map(({ range, change }) => new RangeStart(range, { ...change, id: change.endId })),
        after: changes.map(({ range, change }) => createRangeEnd(range, change.endId)),
    };
};
