import { Paragraph } from "@file/paragraph";
import { BuilderElement, type XmlComponent } from "@file/xml-components";

export const createTextBoxContent = (children: readonly Paragraph[]): XmlComponent =>
    new BuilderElement({
        name: "w:txbxContent",
        // It can't be empty, so a text box without content has an empty paragraph, as Word writes
        children: children.length > 0 ? [...children] : [new Paragraph({})],
    });
