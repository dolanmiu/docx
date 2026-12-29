/**
 * Tracked changes of math: equations that were inserted or deleted, which Word shows as changes to accept or reject.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5 (Revisions) and §22.1.2.23 (Control Properties)
 *
 * @module
 */
import { BuilderElement, type IContext, type IXmlableObject, Math as OfficeMath, type XmlComponent } from "docx";

/**
 * Options for {@link InsertedMath} and {@link DeletedMath}.
 */
export type MathTrackChangeOptions = {
    /** A number for the change, which no other change in the document has */
    readonly id: number;
    /** The name of who made the change */
    readonly author: string;
    /** When the change was made, as an ISO 8601 date and time, such as `"2024-01-15T10:30:00Z"` */
    readonly date: string;
    /** The equations, each a `Math` or a `MathParagraph` */
    readonly children: readonly OfficeMath[];
};

// cspell:ignore phant
const STRUCTURES: ReadonlySet<string> = new Set([
    "m:acc",
    "m:bar",
    "m:box",
    "m:borderBox",
    "m:d",
    "m:eqArr",
    "m:f",
    "m:func",
    "m:groupChr",
    "m:limLow",
    "m:limUpp",
    "m:m",
    "m:nary",
    "m:phant",
    "m:rad",
    "m:sPre",
    "m:sSub",
    "m:sSubSup",
    "m:sSup",
]);

/**
 * Marks each structure in an equation, such as a fraction, in the properties of its control character, as Word does.
 * Word takes the wrapper as a change of the text in the equation only, so a deleted fraction would keep its bar.
 */
const markStructures = (element: IXmlableObject, mark: IXmlableObject): IXmlableObject => {
    const [[name, content]] = Object.entries(element);
    if (!Array.isArray(content)) {
        return element;
    }
    const children = content.map((child) => (typeof child === "object" ? markStructures(child, mark) : child));
    if (!STRUCTURES.has(name)) {
        return { [name]: children };
    }
    // A structure's properties are its first child, if it has any, and those of its control character are last in them
    const propertiesName = `${name}Pr`;
    const hasProperties = propertiesName in children[0];
    const properties = hasProperties ? children[0][propertiesName] : [];
    return {
        [name]: [
            { [propertiesName]: [...(Array.isArray(properties) ? properties : []), { "m:ctrlPr": [mark] }] },
            ...children.slice(hasProperties ? 1 : 0),
        ],
    };
};

/**
 * What {@link InsertedMath} and {@link DeletedMath} share. It isn't exported from docx/math.
 */
export abstract class MathTrackChange extends OfficeMath {
    // What is written in its place. As a Math, it writes `m:oMath`, so it writes this instead
    private readonly change: XmlComponent;

    protected constructor(owner: string, name: "w:ins" | "w:del", { id, author, date, children }: MathTrackChangeOptions) {
        children.forEach((child, index) => {
            if (child instanceof MathTrackChange) {
                throw new Error(
                    `${owner}: child ${index + 1} is an InsertedMath or a DeletedMath, which can't go in another. Give the Math in its children instead`,
                );
            }
        });

        super({ children: [] });
        this.change = new BuilderElement<Omit<MathTrackChangeOptions, "children">>({
            name,
            attributes: {
                id: { key: "w:id", value: id },
                author: { key: "w:author", value: author },
                date: { key: "w:date", value: date },
            },
            children,
        });
    }

    public override prepForXml(context: IContext): IXmlableObject | undefined {
        const element = this.change.prepForXml(context)!;
        const [[name, content]] = Object.entries(element);
        // With no equations, the content is the attributes alone, rather than in an array
        return Array.isArray(content) ? markStructures(element, { [name]: content[0] }) : element;
    }
}

/**
 * Equations that were inserted in a tracked change (`w:ins`).
 *
 * It is a `Math`, so it goes wherever one goes, such as in a paragraph or a hyperlink, but not in other math. For display
 * math, put the `MathParagraph` in it, and not it in a `MathParagraph`.
 *
 * @example
 * ```typescript
 * new Paragraph({
 *   children: [
 *     new InsertedMath({
 *       id: 1,
 *       author: "John Doe",
 *       date: "2024-01-15T10:30:00Z",
 *       children: [new Math({ children: [new MathRun("a+b")] })],
 *     }),
 *   ],
 * });
 * ```
 */
export class InsertedMath extends MathTrackChange {
    public constructor(options: MathTrackChangeOptions) {
        super("InsertedMath", "w:ins", options);
    }
}

/**
 * Equations that were deleted in a tracked change (`w:del`), with the same options as {@link InsertedMath}.
 */
export class DeletedMath extends MathTrackChange {
    public constructor(options: MathTrackChangeOptions) {
        super("DeletedMath", "w:del", options);
    }
}
