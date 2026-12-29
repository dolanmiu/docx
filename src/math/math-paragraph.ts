/**
 * Display math: equations on a line of their own, set apart from the text, as LaTeX's `$$…$$` and `\[…\]`.
 *
 * @module
 */
import { BuilderElement, type IContext, type IXmlableObject, Math as OfficeMath, type XmlComponent } from "docx";

import { checkOneOf, createValueElement } from "./math-elements";
import { MathTrackChange } from "./math-track-change";

/**
 * How a {@link MathParagraph} lines up its equations on the page (`m:jc`), as Word's equation options name them:
 * "Left", "Right", "Centered" and "Centered as Group" (`centerGroup`), Word's default. Word centres an equation of one
 * line the same either way.
 */
export type MathParagraphAlignment = "left" | "right" | "center" | "centerAsGroup";

const ALIGNMENTS: readonly MathParagraphAlignment[] = ["left", "right", "center", "centerAsGroup"];

// The value of `m:jc` for each alignment, which differs only for "centerAsGroup"
const JUSTIFICATIONS: Readonly<Record<MathParagraphAlignment, string>> = {
    left: "left",
    right: "right",
    center: "center",
    centerAsGroup: "centerGroup",
};

/**
 * Options for {@link MathParagraph}.
 */
export type MathParagraphOptions = {
    /** The equations, at least one. Word shows more than one side by side, on one line */
    readonly children: readonly OfficeMath[];
    /**
     * How the equations are lined up on the page. When it isn't given, Word lines them up as the document's math
     * settings say, which is `"centerAsGroup"` unless they say otherwise.
     */
    readonly alignment?: MathParagraphAlignment;
};

/**
 * Display math (`m:oMathPara`): equations on a line of their own, set apart from the text, as LaTeX's `$$…$$`, where a
 * `Math` by itself is math in a line of text, as `$…$`. Put it alone in its paragraph: Word shows one beside text in
 * the line, as it shows a `Math`, and LibreOffice centres the whole line, text and all.
 *
 * Word shows a `Math` alone in its paragraph as display math too, centred. Other applications may not: LibreOffice
 * leaves one on the left, and centres an equation only in a `MathParagraph`.
 *
 * It is a `Math`, so it goes wherever one goes, such as in a paragraph or a hyperlink, but not in other math.
 *
 * @example
 * ```typescript
 * new Paragraph({
 *   children: [
 *     new MathParagraph({
 *       children: [new Math({ children: latexToMath("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}") })],
 *     }),
 *   ],
 * });
 * ```
 */
export class MathParagraph extends OfficeMath {
    // What is written in its place. As a Math, it writes `m:oMath`, so it writes this instead
    private readonly paragraph: XmlComponent;

    public constructor({ children, alignment }: MathParagraphOptions) {
        if (children.length === 0) {
            throw new Error("MathParagraph: there are no children. Give at least one Math");
        }
        if (alignment !== undefined) {
            checkOneOf("MathParagraph", "alignment", alignment, ALIGNMENTS);
        }
        children.forEach((child, index) => {
            if (child instanceof MathParagraph) {
                throw new Error(
                    `MathParagraph: child ${index + 1} is a MathParagraph, which can't go in another. Give the Math in its children instead`,
                );
            }
            if (child instanceof MathTrackChange) {
                throw new Error(
                    `MathParagraph: child ${index + 1} is an InsertedMath or a DeletedMath, which can't go in a MathParagraph. Put the MathParagraph in it instead`,
                );
            }
        });

        super({ children: [] });
        this.paragraph = new BuilderElement({
            name: "m:oMathPara",
            children: [
                ...(alignment === undefined
                    ? []
                    : [new BuilderElement({ name: "m:oMathParaPr", children: [createValueElement("m:jc", JUSTIFICATIONS[alignment])] })]),
                ...children,
            ],
        });
    }

    public override prepForXml(context: IContext): IXmlableObject | undefined {
        return this.paragraph.prepForXml(context);
    }
}
