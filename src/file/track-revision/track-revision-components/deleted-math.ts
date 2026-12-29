/**
 * Deleted equation module for track changes.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5 (Revisions)
 *
 * @module
 */
import { type IMathTrackChangeOptions, MathTrackChange } from "./math-track-change";

/**
 * Equations that were deleted in a tracked change, with the same options as `InsertedMath`.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="del" type="CT_RunTrackChange" minOccurs="0"/>
 * ```
 */
export class DeletedMath extends MathTrackChange {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "DeletedMath";

    public constructor(options: IMathTrackChangeOptions) {
        super("w:del", options);
    }
}
