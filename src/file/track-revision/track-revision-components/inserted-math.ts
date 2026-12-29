/**
 * Inserted equation module for track changes.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5 (Revisions)
 *
 * @module
 */
import { type IMathTrackChangeOptions, MathTrackChange } from "./math-track-change";

/**
 * Equations that were inserted in a tracked change.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:element name="ins" type="CT_RunTrackChange" minOccurs="0"/>
 * <xsd:complexType name="CT_RunTrackChange">
 *   <xsd:complexContent>
 *     <xsd:extension base="CT_TrackChange">
 *       <xsd:choice minOccurs="0" maxOccurs="unbounded">
 *         <xsd:group ref="EG_ContentRunContent"/>
 *         <xsd:group ref="m:EG_OMathMathElements"/>
 *       </xsd:choice>
 *     </xsd:extension>
 *   </xsd:complexContent>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new InsertedMath({
 *   id: 1,
 *   author: "John Doe",
 *   date: "2024-01-15T10:30:00Z",
 *   children: [new Math({ children: [new MathRun("a+b")] })],
 * });
 * ```
 */
export class InsertedMath extends MathTrackChange {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "InsertedMath";

    public constructor(options: IMathTrackChangeOptions) {
        super("w:ins", options);
    }
}
