import { describe, expect, it } from "vitest";

import { stringifyElement } from "@util/xml";

import { renumberObjectsAvoiding } from "./embedded-object-ids";
import { toJson } from "./util";

const object = (shapeId: string, objectId: string): string =>
    `<w:object><v:shapetype id="_x0000_t75"/><v:shape id="${shapeId}" type="#_x0000_t75"/><o:OLEObject ShapeID="${shapeId}" ObjectID="${objectId}" r:id="rId4"/></w:object>`;

// The ids in the XML: those of its shapes, and those its objects refer to them by and have themselves
const idsIn = (xml: string): readonly (readonly string[])[] =>
    [/<v:shape id="([^"]+)"/g, /ShapeID="([^"]+)"/g, /ObjectID="([^"]+)"/g].map((pattern) =>
        [...xml.matchAll(pattern)].map(([, id]) => id),
    );

describe("renumberObjectsAvoiding", () => {
    it("should give an embedded file in each copy a shape id and an object id of its own, and keep what refers to its file", () => {
        const row = toJson(`<w:tr><w:tc><w:p><w:r>${object("_x0000_i1025", "_2")}</w:r></w:p></w:tc></w:tr>`);
        const renumber = renumberObjectsAvoiding(new Map([["word/document.xml", row]]));

        const copies = [renumber([row]), renumber([row])].map(([copy]) => stringifyElement(copy));
        const [first, second] = copies.map(idsIn);

        // The object's data refers to its shape
        expect(first[0]).to.deep.equal(first[1]);
        expect(second[0]).to.deep.equal(second[1]);
        expect(new Set(["_x0000_i1025", ...first[0], ...second[0]]).size).to.equal(3);
        // The document has _2
        expect([...first[2], ...second[2]]).to.deep.equal(["_1", "_3"]);
        for (const copy of copies) {
            expect(copy).to.contain('r:id="rId4"').and.contain('<v:shapetype id="_x0000_t75"/>').and.contain('type="#_x0000_t75"');
        }
    });

    it("should leave other shapes as they are", () => {
        const xml = `<w:p><w:r><w:pict><v:shape id="a"/></w:pict></w:r><w:r><w:object><v:shape id="b"/></w:object></w:r></w:p>`;

        const [copy] = renumberObjectsAvoiding(new Map())([toJson(xml)]);

        expect(stringifyElement(copy)).to.equal(xml);
    });
});
