import { describe, expect, it } from "vitest";

import { TargetModeType } from "@file/relationships/relationship/relationship";

import { appendRelationship, getNextRelationshipIndex, relationshipsOf } from "./relationship-manager";
import { toJson } from "./util";

describe("relationship-manager", () => {
    describe("getNextRelationshipIndex", () => {
        it("should get next relationship index", () => {
            const output = getNextRelationshipIndex({
                elements: [
                    {
                        type: "element",
                        name: "Relationships",
                        elements: [
                            { type: "element", attributes: { Id: "rId1" }, name: "Relationship" },
                            { type: "element", attributes: { Id: "rId1" }, name: "Relationship" },
                        ],
                    },
                ],
            });
            expect(output).to.deep.equal(2);
        });

        it("should work with an empty relationship Id", () => {
            const output = getNextRelationshipIndex({
                elements: [
                    {
                        type: "element",
                        name: "Relationships",
                        elements: [{ type: "element", name: "Relationship" }],
                    },
                ],
            });
            expect(output).to.deep.equal(1);
        });

        it("should work with no relationships", () => {
            const output = getNextRelationshipIndex({
                elements: [
                    {
                        type: "element",
                        name: "Relationships",
                        elements: [],
                    },
                ],
            });
            expect(output).to.deep.equal(1);
        });
    });

    describe("appendRelationship", () => {
        it("should append a relationship", () => {
            const output = appendRelationship(
                {
                    elements: [
                        {
                            type: "element",
                            name: "Relationships",
                            elements: [
                                { type: "element", attributes: { Id: "rId1" }, name: "Relationship" },
                                { type: "element", attributes: { Id: "rId1" }, name: "Relationship" },
                            ],
                        },
                    ],
                },
                1,
                "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                "test",
                TargetModeType.EXTERNAL,
            );
            expect(output).to.deep.equal([
                { type: "element", attributes: { Id: "rId1" }, name: "Relationship" },
                { type: "element", attributes: { Id: "rId1" }, name: "Relationship" },
                {
                    attributes: {
                        Id: "rId1",
                        Type: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                        TargetMode: TargetModeType.EXTERNAL,
                        Target: "test",
                    },
                    name: "Relationship",
                    type: "element",
                },
            ]);
        });
    });

    describe("with a root that has a prefix", () => {
        const prefixed = (): ReturnType<typeof toJson> =>
            toJson(
                '<pr:Relationships xmlns:pr="http://schemas.openxmlformats.org/package/2006/relationships"><pr:Relationship Id="rId4" Target="a.xml"/></pr:Relationships>',
            );

        it("should number a new relationship after the root's", () => {
            expect(getNextRelationshipIndex(prefixed())).to.equal(5);
        });

        it("should append a relationship in the root's namespace", () => {
            const part = prefixed();
            appendRelationship(part, 5, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image", "media/image1.png");

            expect(part.elements![0].elements!.map((element) => element.name)).to.deep.equal(["pr:Relationship", "pr:Relationship"]);
            expect(relationshipsOf(part).map((relationship) => relationship.attributes?.Id)).to.deep.equal(["rId4", "rId5"]);
        });
    });

    describe("relationshipsOf", () => {
        it("should give the relationships, and not the root's other children, such as text", () => {
            const part = toJson(
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"> <Relationship Id="rId1"/> </Relationships>',
            );

            expect(relationshipsOf(part).map((relationship) => relationship.attributes?.Id)).to.deep.equal(["rId1"]);
        });

        it("should give none for a part without relationships", () => {
            expect(relationshipsOf(undefined)).to.deep.equal([]);
            expect(relationshipsOf(toJson("<Types/>"))).to.deep.equal([]);
        });
    });
});
