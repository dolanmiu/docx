import { describe, expect, it } from "vitest";

import { createTextElementContents, getFirstLevelElements, localName, packageElementsOf, patchSpaceAttribute, toJson } from "./util";

describe("util", () => {
    describe("toJson", () => {
        it("should return an Element", () => {
            const output = toJson("<xml></xml>");
            expect(output).to.be.an("object");
        });
    });

    describe("createTextElementContents", () => {
        it("should return an array of elements", () => {
            const output = createTextElementContents("hello");
            expect(output).to.deep.equal([{ type: "text", text: "hello" }]);
        });
    });

    describe("patchSpaceAttribute", () => {
        it("should return an element with the xml:space attribute", () => {
            const output = patchSpaceAttribute({ type: "element", name: "xml" });
            expect(output).to.deep.equal({
                type: "element",
                name: "xml",
                attributes: {
                    "xml:space": "preserve",
                },
            });
        });
    });

    describe("getFirstLevelElements", () => {
        it("should return an empty array if no elements are found", () => {
            const elements = getFirstLevelElements(
                { elements: [{ type: "element", name: "Relationships", elements: [] }] },
                "Relationships",
            );
            expect(elements).to.deep.equal([]);
        });

        it("should return an array if elements are found", () => {
            const elements = getFirstLevelElements(
                { elements: [{ type: "element", name: "Relationships", elements: [{ type: "element", name: "Relationship" }] }] },
                "Relationships",
            );
            expect(elements).to.deep.equal([{ type: "element", name: "Relationship" }]);
        });

        it("should return the children of an empty element, such as <Relationships/>, so what is added to them is kept", () => {
            const relationships = toJson("<Relationships/>");
            const elements = getFirstLevelElements(relationships, "Relationships");
            // eslint-disable-next-line functional/immutable-data
            elements.push({ type: "element", name: "Relationship" });

            expect(getFirstLevelElements(relationships, "Relationships")).to.deep.equal([{ type: "element", name: "Relationship" }]);
        });

        it("should return an empty array if there is no element of that name", () => {
            expect(getFirstLevelElements(toJson("<Types/>"), "Relationships")).to.deep.equal([]);
            expect(getFirstLevelElements({}, "Relationships")).to.deep.equal([]);
        });
    });

    describe("localName", () => {
        it("should give an element's name without its prefix", () => {
            expect(localName({ type: "element", name: "pr:Relationships" })).to.equal("Relationships");
            expect(localName({ type: "element", name: "Relationships" })).to.equal("Relationships");
            expect(localName({ type: "text", text: "a" })).to.equal(undefined);
        });
    });

    describe("packageElementsOf", () => {
        it("should find a root with a prefix by its local name, and name new children in its namespace", () => {
            const part = toJson('<pr:Relationships xmlns:pr="urn:r"><pr:Relationship Id="rId1"/></pr:Relationships>');
            const { elements, nameOf } = packageElementsOf(part, "Relationships");

            expect(elements.map((element) => element.attributes?.Id)).to.deep.equal(["rId1"]);
            expect(nameOf("Relationship")).to.equal("pr:Relationship");
        });

        it("should name new children of a root without a prefix without one", () => {
            const { elements, nameOf } = packageElementsOf(toJson("<Types/>"), "Types");

            expect(elements).to.deep.equal([]);
            expect(nameOf("Default")).to.equal("Default");
        });

        it("should give an empty root a list of children, so what is added to it is kept", () => {
            const part = toJson("<ct:Types xmlns:ct='urn:t'/>");
            // eslint-disable-next-line functional/immutable-data
            packageElementsOf(part, "Types").elements.push({ type: "element", name: "ct:Default" });

            expect(part.elements![0].elements).to.deep.equal([{ type: "element", name: "ct:Default" }]);
        });

        it("should give a part without the root no children", () => {
            expect(packageElementsOf(toJson("<Other/>"), "Types").elements).to.deep.equal([]);
            expect(packageElementsOf({}, "Relationships").elements).to.deep.equal([]);
            expect(packageElementsOf({}, "Relationships").nameOf("Relationship")).to.equal("Relationship");
        });
    });
});
