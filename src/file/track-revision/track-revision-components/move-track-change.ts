import { XmlComponent } from "@file/xml-components";

import { ChangeAttributes, type IChangedAttributesProperties } from "../track-revision";

export class MoveTrackChange extends XmlComponent {
    public constructor(name: "w:moveFrom" | "w:moveTo", { id, author, date }: IChangedAttributesProperties) {
        super(name);
        this.root.push(new ChangeAttributes({ id, author, date }));
    }
}
