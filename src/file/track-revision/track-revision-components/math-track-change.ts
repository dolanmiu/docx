/**
 * Shared module for the tracked insertion and deletion of equations.
 *
 * Reference: ISO/IEC 29500-1, §17.13.5 (Revisions) and §22.1.2.23 (Control Properties)
 *
 * @module
 */
import { type IContext, type IXmlableObject, XmlComponent } from "@file/xml-components";

import type { Math } from "../../paragraph/math";
import { ChangeAttributes, type IChangedAttributesProperties } from "../track-revision";

export type IMathTrackChangeOptions = IChangedAttributesProperties & {
    /** The equations, each a `Math` or a `MathParagraph` */
    readonly children: readonly Math[];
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

export class MathTrackChange extends XmlComponent {
    public constructor(name: "w:ins" | "w:del", { id, author, date, children }: IMathTrackChangeOptions) {
        super(name);
        this.root.push(new ChangeAttributes({ id, author, date }), ...children);
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        const element = super.prepForXml(context)!;
        const content = element[this.rootKey];
        // With no equations, the content is the attributes alone, rather than in an array
        return Array.isArray(content) ? markStructures(element, { [this.rootKey]: content[0] }) : element;
    }
}
