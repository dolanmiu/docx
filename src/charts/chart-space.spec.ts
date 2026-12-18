import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { File } from "@file/file";
import { Relationships } from "@file/relationships";
import { type XmlElement as Element, parseXml, stringifyXmlable } from "@util/xml";
import { type IContext, PackagePart, type XmlComponent } from "docx";

import { createChartData } from "./chart-data";
import type { ChartRunOptions } from "./chart-options";
import { createChartSpace } from "./chart-space";

const workbook = new PackagePart({
    folder: "embeddings",
    name: "Microsoft_Excel_Worksheet",
    extension: "xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package",
    content: new Uint8Array(),
});

const format = (component: XmlComponent, relationships = new Relationships()): string =>
    stringifyXmlable(
        new Formatter().format(component, {
            file: new File({ sections: [] }),
            viewWrapper: { View: component, Relationships: relationships },
            stack: [],
        } as IContext),
    );

const chartSpace = (options: Partial<ChartRunOptions> = {}): Element => {
    const full = { type: "column", categories: ["A"], series: [{ name: "S", values: [1] }], ...options } as ChartRunOptions;
    return parseXml(format(createChartSpace(full, createChartData(full), workbook))).elements![0];
};
const names = (element: Element): readonly string[] => (element.elements ?? []).map(({ name }) => name!);
const child = (element: Element, name: string): Element => element.elements!.find((one) => one.name === name)!;
const value = (element: Element, name: string): unknown => child(element, name)?.attributes?.val;

describe("createChartSpace", () => {
    it("should write the chart space in the schema's order, as Word does, without Office's extensions", () => {
        const space = chartSpace();

        expect(space.name).to.equal("c:chartSpace");
        expect(space.attributes).to.deep.equal({
            "xmlns:c": "http://schemas.openxmlformats.org/drawingml/2006/chart",
            "xmlns:a": "http://schemas.openxmlformats.org/drawingml/2006/main",
            "xmlns:r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        });
        expect(names(space)).to.deep.equal(["c:date1904", "c:lang", "c:roundedCorners", "c:chart", "c:spPr", "c:txPr", "c:externalData"]);
        expect(value(space, "c:date1904")).to.equal("0");
        expect(value(space, "c:lang")).to.equal("en-US");
        expect(value(space, "c:roundedCorners")).to.equal("0");
    });

    it("should refer to the workbook, which Word doesn't update the chart from when the document is opened", () => {
        const relationships = new Relationships();
        const full: ChartRunOptions = { type: "column", categories: ["A"], series: [{ name: "S", values: [1] }] };
        const space = parseXml(format(createChartSpace(full, createChartData(full), workbook), relationships)).elements![0];
        const externalData = child(space, "c:externalData");
        const [relationship] = format(relationships).match(/Id="[^"]+"/g)!;

        // The id is the one the workbook's relationship has in the package the chart is written to
        expect(relationship).to.equal(`Id="${externalData.attributes!["r:id"]}"`);
        expect(names(externalData)).to.deep.equal(["c:autoUpdate"]);
        expect(value(externalData, "c:autoUpdate")).to.equal("0");
    });

    it("should write a chart without a title, with a legend below, plotting only what's visible and leaving gaps", () => {
        const chart = child(chartSpace(), "c:chart");

        expect(names(chart)).to.deep.equal(["c:autoTitleDeleted", "c:plotArea", "c:legend", "c:plotVisOnly", "c:dispBlanksAs"]);
        // Otherwise Office may use a single series' name as the title
        expect(value(chart, "c:autoTitleDeleted")).to.equal("1");
        expect(value(chart, "c:plotVisOnly")).to.equal("1");
        expect(value(chart, "c:dispBlanksAs")).to.equal("gap");
        expect(names(child(chart, "c:legend"))).to.deep.equal(["c:legendPos", "c:overlay", "c:spPr", "c:txPr"]);
        expect(value(child(chart, "c:legend"), "c:legendPos")).to.equal("b");
        expect(value(child(chart, "c:legend"), "c:overlay")).to.equal("0");
        // Its text isn't turned, where an axis' labels have Office's automatic rotation
        expect(child(child(child(chart, "c:legend"), "c:txPr"), "a:bodyPr").attributes!.rot).to.equal("0");
    });

    it("should write a title, and no legend or a legend where it is asked for", () => {
        const chart = child(chartSpace({ title: "Sales", legend: false }), "c:chart");
        expect(names(chart)).to.deep.equal(["c:title", "c:autoTitleDeleted", "c:plotArea", "c:plotVisOnly", "c:dispBlanksAs"]);
        expect(value(chart, "c:autoTitleDeleted")).to.equal("0");

        const positions = { top: "t", bottom: "b", left: "l", right: "r", topRight: "tr" } as const;
        for (const [position, ooxml] of Object.entries(positions)) {
            const legend = child(child(chartSpace({ legend: { position: position as keyof typeof positions } }), "c:chart"), "c:legend");
            expect(value(legend, "c:legendPos")).to.equal(ooxml);
        }
        expect(value(child(child(chartSpace({ legend: {} }), "c:chart"), "c:legend"), "c:legendPos")).to.equal("b");
    });

    it("should write the legend's font over the chart's, and the chart's font on the title", () => {
        const full: ChartRunOptions = {
            type: "pie",
            categories: ["A"],
            series: [{ name: "S", values: [1] }],
            title: { text: "Sales", font: { size: 20 } },
            font: { name: "Arial", color: "333333" },
            legend: { position: "right", font: { size: 11 } },
        };
        const written = format(createChartSpace(full, createChartData(full), workbook));
        const fonts = '<a:solidFill><a:srgbClr val="333333"/></a:solidFill><a:latin typeface="Arial"/>';

        expect(written).to.contain(`<a:defRPr sz="2000" b="0" i="0" u="none" strike="noStrike" kern="1200" spc="0" baseline="0">${fonts}`);
        expect(written).to.contain(`<c:legend><c:legendPos val="r"/>`);
        expect(written).to.contain(`<a:defRPr sz="1100" b="0" i="0" u="none" strike="noStrike" kern="1200" baseline="0">${fonts}`);
    });

    it("should fill and border the chart area as asked", () => {
        const area = child(chartSpace({ chartArea: { fill: "none", border: "none" } }), "c:spPr");
        expect(names(area)).to.deep.equal(["a:noFill", "a:ln", "a:effectLst"]);
        expect(names(child(area, "a:ln"))).to.deep.equal(["a:noFill"]);
    });

    it("should add the workbook to the package, with a relationship from the chart, when it is written", () => {
        const relationships = new Relationships();
        const full: ChartRunOptions = { type: "pie", categories: ["A"], series: [{ name: "S", values: [1] }] };
        format(createChartSpace(full, createChartData(full), workbook), relationships);

        expect(relationships.RelationshipCount).to.equal(1);
    });
});

describe("createChartSpace's empty values and legend entries", () => {
    const chart = (options: Partial<ChartRunOptions>): Element => child(chartSpace(options), "c:chart");

    it("should draw empty values as gaps, zero or joined across, as asked", () => {
        expect(value(chart({}), "c:dispBlanksAs")).to.equal("gap");
        expect(value(chart({ emptyValues: "gap" } as Partial<ChartRunOptions>), "c:dispBlanksAs")).to.equal("gap");
        expect(value(chart({ emptyValues: "zero" } as Partial<ChartRunOptions>), "c:dispBlanksAs")).to.equal("zero");
        expect(value(chart({ emptyValues: "connect" } as Partial<ChartRunOptions>), "c:dispBlanksAs")).to.equal("span");
    });

    it("should hide the legend's entries asked, by their indexes, after its position", () => {
        const legend = child(
            chart({
                type: "line",
                categories: ["A", "B"],
                series: [
                    { name: "One", values: [1, 2], trendlines: [{ type: "linear" }] },
                    { name: "Two", values: [1, 2] },
                ],
                legend: { hiddenEntries: ["Linear (One)", "Two"], position: "top" },
            } as Partial<ChartRunOptions>),
            "c:legend",
        );

        expect(names(legend)).to.deep.equal(["c:legendPos", "c:legendEntry", "c:legendEntry", "c:overlay", "c:spPr", "c:txPr"]);
        const entries = legend.elements!.filter(({ name }) => name === "c:legendEntry");
        expect(entries.map((entry) => names(entry))).to.deep.equal([
            ["c:idx", "c:delete"],
            ["c:idx", "c:delete"],
        ]);
        expect(entries.map((entry) => [value(entry, "c:idx"), value(entry, "c:delete")])).to.deep.equal([
            ["1", "1"],
            ["2", "1"],
        ]);
    });

    it("should hide a pie's categories, text or numbers, and every entry with the text", () => {
        const legend = child(
            chart({
                type: "pie",
                categories: ["A", 2, "A"],
                series: [{ name: "S", values: [1, 2, 3] }],
                legend: { hiddenEntries: ["A", 2] },
            } as Partial<ChartRunOptions>),
            "c:legend",
        );
        expect(legend.elements!.filter(({ name }) => name === "c:legendEntry").map((entry) => value(entry, "c:idx"))).to.deep.equal([
            "0",
            "1",
            "2",
        ]);
    });

    it("should hide no entries when none are asked", () => {
        expect(names(child(chart({ legend: { hiddenEntries: [] } }), "c:legend"))).to.not.include("c:legendEntry");
    });
});
