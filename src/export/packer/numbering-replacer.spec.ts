// cspell:ignore apos
import { describe, expect, it } from "vitest";

import type { ConcreteNumbering } from "@file/numbering";

import { NumberingReplacer } from "./numbering-replacer";

const concrete = (reference: string, instance: number, numId: number): ConcreteNumbering =>
    ({ reference, instance, numId }) as ConcreteNumbering;

describe("NumberingReplacer", () => {
    describe("#replace()", () => {
        it("writes each list's number in place of its placeholder", () => {
            const result = new NumberingReplacer().replace('<w:numId w:val="{list-0}"/><w:numId w:val="{list-1}"/>', [
                concrete("list", 0, 2),
                concrete("list", 1, 3),
            ]);

            expect(result).to.equal('<w:numId w:val="2"/><w:numId w:val="3"/>');
        });

        it("writes the number of a list whose reference has characters that are special in a regular expression", () => {
            const result = new NumberingReplacer().replace('<w:numId w:val="{steps (1.2)-0}"/>', [concrete("steps (1.2)", 0, 4)]);

            expect(result).to.equal('<w:numId w:val="4"/>');
        });

        it("writes the number of a list whose reference has characters that are escaped in XML, or braces", () => {
            const result = new NumberingReplacer().replace(
                '<w:numId w:val="{Q&amp;A-0}"/><w:numId w:val="{Ann&apos;s &quot;list&quot;-0}"/><w:numId w:val="{a&#10;b-0}"/><w:numId w:val="{{steps}-0}"/>',
                [concrete("Q&A", 0, 2), concrete(`Ann's "list"`, 0, 3), concrete("a\nb", 0, 4), concrete("{steps}", 0, 5)],
            );

            expect(result).to.equal('<w:numId w:val="2"/><w:numId w:val="3"/><w:numId w:val="4"/><w:numId w:val="5"/>');
        });

        it("writes the number of a list whose reference has characters XML can't have, which its placeholder is written without", () => {
            const result = new NumberingReplacer().replace('<w:numId w:val="{ab-0}"/><w:numId w:val="{c&amp;d-0}"/>', [
                concrete("a\u0001b", 0, 2),
                concrete("c\uFFFF&d", 0, 3),
            ]);

            expect(result).to.equal('<w:numId w:val="2"/><w:numId w:val="3"/>');
        });

        it("leaves text that is the same as a list's placeholder as it is", () => {
            const result = new NumberingReplacer().replace("<w:t>{list-0}</w:t>", [concrete("list", 0, 2)]);

            expect(result).to.equal("<w:t>{list-0}</w:t>");
        });

        it("throws for a list that isn't in the numbering, rather than write an id Word can't read", () => {
            const replacer = new NumberingReplacer();

            expect(() => replacer.replace('<w:numId w:val="{Q&amp;A-2-0}"/>', [concrete("list", 0, 2)])).to.throw(
                `A paragraph or style uses the numbering "Q&A-2", which isn't in the numbering option`,
            );
            expect(() => replacer.replace('<w:numId w:val="{steps-restart 1}"/>', [])).to.throw(
                'A paragraph or style uses the numbering "steps", which isn\'t in the numbering option',
            );
        });
    });
});
