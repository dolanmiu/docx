/**
 * Moved text run module for track changes.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5.22 (Move Source Run Content) and §17.13.5.25 (Move Destination Run Content)
 *
 * @module
 */
import { type IRunOptions, TextRun } from "../../index";
import type { IChangedAttributesProperties } from "../track-revision";
import { MoveTrackChange } from "./move-track-change";

type IMovedRunOptions = IChangedAttributesProperties & IRunOptions;

/**
 * Text that was moved elsewhere in a tracked change, in the place it was moved from. Put it between a
 * `MoveFromRangeStart` and a `MoveFromRangeEnd`, which pair it with the place it was moved to.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="moveFrom" type="CT_RunTrackChange"/>
 * ```
 *
 * @example
 * ```typescript
 * new Paragraph({
 *   children: [
 *     new MoveFromRangeStart({ id: 1, name: "move1", author: "John Doe", date: "2024-01-15T10:30:00Z" }),
 *     new MovedFromTextRun({ id: 2, author: "John Doe", date: "2024-01-15T10:30:00Z", text: "Moved text" }),
 *     new MoveFromRangeEnd(1),
 *   ],
 * });
 * ```
 */
export class MovedFromTextRun extends MoveTrackChange {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "MovedFromTextRun";

    public constructor(options: IMovedRunOptions) {
        super("w:moveFrom", options);
        // Its text is in w:t, not the w:delText of a deletion
        this.addChildElement(new TextRun(options));
    }
}

/**
 * Text that was moved in a tracked change, in the place it was moved to. Put it between a `MoveToRangeStart` and a
 * `MoveToRangeEnd`, which pair it with the place it was moved from.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="moveTo" type="CT_RunTrackChange"/>
 * ```
 *
 * @example
 * ```typescript
 * new Paragraph({
 *   children: [
 *     new MoveToRangeStart({ id: 3, name: "move1", author: "John Doe", date: "2024-01-15T10:30:00Z" }),
 *     new MovedToTextRun({ id: 4, author: "John Doe", date: "2024-01-15T10:30:00Z", text: "Moved text" }),
 *     new MoveToRangeEnd(3),
 *   ],
 * });
 * ```
 */
export class MovedToTextRun extends MoveTrackChange {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "MovedToTextRun";

    public constructor(options: IMovedRunOptions) {
        super("w:moveTo", options);
        this.addChildElement(new TextRun(options));
    }
}
