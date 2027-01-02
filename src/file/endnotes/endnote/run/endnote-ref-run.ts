import { EndnoteReference, Run } from "@file/paragraph";

export class EndnoteRefRun extends Run {
    public constructor(customMark?: string) {
        super({
            style: "EndnoteReference",
            text: customMark,
        });

        if (customMark === undefined) {
            this.root.push(new EndnoteReference());
        }
    }
}
