import { withNoteMark } from "@file/footnotes/footnote/note-paragraph";
import type { Paragraph } from "@file/paragraph";
import type { Table } from "@file/table";
import { XmlComponent } from "@file/xml-components";

import { EndnoteAttributes } from "./endnote-attributes";
import { EndnoteRefRun } from "./run/endnote-ref-run";

export const EndnoteType = {
    SEPARATOR: "separator",

    CONTINUATION_SEPARATOR: "continuationSeparator",
} as const;

export type IEndnoteOptions = {
    readonly id: number;
    readonly type?: (typeof EndnoteType)[keyof typeof EndnoteType];
    /**
     * The endnote's paragraphs and tables. The endnote's number starts its first paragraph, or, when it starts with a
     * table, is in a paragraph of its own before it
     */
    readonly children: readonly (Paragraph | Table)[];
    /** The mark at its start, in place of its number */
    readonly customMark?: string;
};

export class Endnote extends XmlComponent {
    public constructor(options: IEndnoteOptions) {
        super("w:endnote");
        this.root.push(
            new EndnoteAttributes({
                type: options.type,
                id: options.id,
            }),
        );

        this.root.push(...withNoteMark(options.children, new EndnoteRefRun(options.customMark)));
    }
}
