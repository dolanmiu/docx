/**
 * Copies of the charts that a patched document has more than once, such as in each copy of a row that a patch repeats.
 *
 * @module
 */
import {
    isRelationshipsPath,
    pathIn,
    relationshipsPathOf,
    relativeTarget,
    resolveTarget,
    sourceOfRelationships,
} from "@util/package-paths";
import type { XmlElement as Element } from "@util/xml";

import { copyContentTypeOverride } from "./content-types-manager";
import { readPart } from "./core-properties";
import { getNextRelationshipIndex, relationshipsOf } from "./relationship-manager";
import { localName, packageElementsOf, toJson } from "./util";

/**
 * An existing document's package, and what a patch adds to it.
 */
// eslint-disable-next-line functional/no-mixed-types -- the copies are added to the parts, at the paths it takes
type ChartPackage = {
    /** Its XML parts, parsed, by their paths, which the copies are added to */
    readonly parts: Map<string, Element>;
    /** Its other parts, by their paths, which the copies are added to */
    readonly binaryParts: Map<string, Uint8Array>;
    /** Takes a path under word/ that no part has, such as "charts/chart2.xml" for "charts", "chart" and "xml" */
    readonly takePath: (folder: string, name: string, extension: string) => string;
};

/** The parts that content added to a package, such as docx's own charts, by their paths */
type AddedParts = ReadonlyMap<string, string | Uint8Array>;

/** Gives the relationship id for a drawing to refer to its chart by, for the one it has, or undefined if it keeps that */
type IdOf = (id: string) => string | undefined;

/** A part with drawings of charts, such as the document's body, and its relationships to the charts, by their ids */
type PartWithCharts = {
    readonly path: string;
    readonly part: Element;
    readonly relationships: Element;
    readonly charts: ReadonlyMap<string, Element>;
};

// Charts, and those of the kinds Office 2016 added, such as waterfall charts, which are parts of another type
const CHARTS: ReadonlySet<unknown> = new Set([
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart",
    "http://schemas.microsoft.com/office/2014/relationships/chartEx",
]);
const IMAGE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";

const copyOf = (element: Element): Element => JSON.parse(JSON.stringify(element)) as Element;

const partsWithCharts = (parts: ReadonlyMap<string, Element>): readonly PartWithCharts[] =>
    [...parts].flatMap(([relationshipsPath, relationships]) => {
        if (!isRelationshipsPath(relationshipsPath)) {
            return [];
        }
        const charts = relationshipsOf(relationships).filter(({ attributes }) => CHARTS.has(attributes?.Type));
        const path = pathIn(sourceOfRelationships(relationshipsPath), parts);
        const part = charts.length > 0 ? parts.get(path) : undefined;
        return part ? [{ path, part, relationships, charts: new Map(charts.map((chart) => [String(chart.attributes!.Id), chart])) }] : [];
    });

/**
 * Gives each drawing of a chart in a part, in order, the id to refer to its chart by. A choice and its fallback
 * (`mc:AlternateContent`) are one thing written in two ways, so the first drawing of a chart in the one is the first in the
 * other, and is given the same id. The two can have different ids of one chart.
 */
const setChartIds = ({ path, part, charts }: PartWithCharts, idFor: IdOf): void => {
    // Read first, as giving a drawing its chart can change what a relationship refers to
    const pathOfChart = new Map([...charts].map(([id, { attributes }]) => [id, resolveTarget(path, String(attributes!.Target))]));
    const visit = ({ name, attributes = {}, elements = [] }: Element, idOf: IdOf): void => {
        const key =
            localName({ name }) === "chart"
                ? Object.keys(attributes).find((attribute) => attribute.endsWith(":id") && charts.has(String(attributes[attribute])))
                : undefined;
        if (key !== undefined) {
            const id = String(attributes[key]);
            // eslint-disable-next-line functional/immutable-data
            attributes[key] = idOf(id) ?? id;
        }

        if (localName({ name }) !== "AlternateContent") {
            elements.forEach((child) => visit(child, idOf));
            return;
        }
        const ids = new Map<string, string | undefined>();
        for (const alternative of elements) {
            const counts = new Map<string, number>();
            visit(alternative, (id) => {
                const chart = pathOfChart.get(id)!;
                const count = (counts.get(chart) ?? 0) + 1;
                const drawing = `${chart} ${count}`;
                const newId = ids.has(drawing) ? ids.get(drawing) : idOf(id);
                // eslint-disable-next-line functional/immutable-data
                counts.set(chart, count);
                // eslint-disable-next-line functional/immutable-data
                ids.set(drawing, newId);
                return newId;
            });
        }
    };
    visit(part, idFor);
};

/**
 * Creates a function that gives each drawing of a chart that patches added, when the package has one of it already, a chart
 * of its own: a copy of the chart's part and of those it refers to, such as its workbook, style and colors, with their
 * content types and relationships. Only images are shared.
 *
 * Word can't open a document with two drawings of one chart, nor with two charts of one workbook. It copies the chart and
 * its workbook when a drawing of it is copied. A chart that the document itself draws more than once is left as it is.
 *
 * It is created before the document is patched, and called once, when all of the content is in.
 */
export const copyChartsIn = ({ parts, binaryParts, takePath }: ChartPackage): ((addedParts: AddedParts) => void) => {
    /** The path the package has the part of a relationship at, if it is in the package */
    const partOf = (from: string, { attributes }: Element, addedParts: AddedParts): string | undefined => {
        const path = pathIn(resolveTarget(from, String(attributes?.Target)), parts, binaryParts, addedParts);
        const isInPackage = attributes?.TargetMode !== "External" && [parts, binaryParts, addedParts].some((some) => some.has(path));
        return isInPackage ? path : undefined;
    };

    // How many times the document itself draws each chart
    const drawings = new Map<string | undefined, number>();
    for (const withCharts of partsWithCharts(parts)) {
        setChartIds(withCharts, (id) => {
            const chart = partOf(withCharts.path, withCharts.charts.get(id)!, new Map());
            // eslint-disable-next-line functional/immutable-data
            drawings.set(chart, (drawings.get(chart) ?? 0) + 1);
            return undefined;
        });
    }

    return (addedParts) => {
        /** Puts a copy of a part, and of those it refers to, in the package, and returns its path */
        const copyPart = (path: string, copies: Map<string, string>): string => {
            const existing = copies.get(path);
            if (existing !== undefined) {
                return existing;
            }
            // Numbered after those there are, such as word/charts/chart2.xml for word/charts/chart1.xml. A part without an
            // extension isn't read as XML, so nor is its copy
            const [, folder = "charts", name, extension = "bin"] = /(?:([^/]+)\/)?([^/]*?)\d*(?:\.([^./]+))?$/.exec(path)!;
            const newPath = `word/${takePath(folder, name, extension)}`;
            const content = parts.get(path) ?? binaryParts.get(path) ?? addedParts.get(path)!;
            /* eslint-disable functional/immutable-data -- the copies are put in the package in place */
            copies.set(path, newPath);
            if (content instanceof Uint8Array) {
                binaryParts.set(newPath, content);
            } else {
                parts.set(newPath, typeof content === "string" ? toJson(content) : copyOf(content));
            }
            copyContentTypeOverride(readPart(parts, binaryParts, "[Content_Types].xml") ?? {}, `/${path}`, `/${newPath}`);

            const added = addedParts.get(relationshipsPathOf(path));
            const relationships = added === undefined ? readPart(parts, binaryParts, relationshipsPathOf(path)) : toJson(String(added));
            if (relationships) {
                const copy = copyOf(relationships);
                for (const relationship of relationshipsOf(copy)) {
                    const target = partOf(path, relationship, addedParts);
                    if (target !== undefined) {
                        const isShared = relationship.attributes!.Type === IMAGE;
                        relationship.attributes!.Target = relativeTarget(newPath, isShared ? target : copyPart(target, copies));
                    }
                }
                parts.set(relationshipsPathOf(newPath), copy);
            }
            /* eslint-enable functional/immutable-data */
            return newPath;
        };

        // The charts that are drawn already, in any part
        const drawn = new Set<string>();
        for (const withCharts of partsWithCharts(parts)) {
            const { path, relationships, charts } = withCharts;
            const usedIds = new Set<string>();
            let nextIndex = getNextRelationshipIndex(relationships);
            setChartIds(withCharts, (id) => {
                const relationship = charts.get(id)!;
                const chart = partOf(path, relationship, addedParts);
                if (chart === undefined || (drawings.get(chart) ?? 0) > 1) {
                    return undefined;
                }
                const isFirst = !usedIds.has(id);
                /* eslint-disable functional/immutable-data -- the relationships are changed in place */
                usedIds.add(id);
                if (!drawn.has(chart)) {
                    drawn.add(chart);
                    return undefined;
                }
                const copy = copyPart(chart, new Map());
                drawn.add(copy);
                const Target = relativeTarget(path, copy);
                if (isFirst) {
                    // The chart is drawn in another part, and nothing in this one refers to it by this relationship yet
                    relationship.attributes!.Target = Target;
                    return id;
                }
                const newId = `rId${nextIndex++}`;
                packageElementsOf(relationships, "Relationships").elements.push({
                    ...relationship,
                    attributes: { ...relationship.attributes, Id: newId, Target },
                });
                /* eslint-enable functional/immutable-data */
                return newId;
            });
        }
    };
};
