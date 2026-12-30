/**
 * Copies of the charts and SmartArt that a document has more than once, such as in each copy of a row that a patch repeats.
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

/** Gives the relationship id for a drawing to refer to a part by, for the one it has, or undefined if it keeps that */
type IdOf = (id: string) => string | undefined;

/**
 * A part with drawings of charts or SmartArt, such as the document's body, and its relationships to the charts, by their
 * ids. SmartArt is in several parts, and each of those its drawing refers to is copied as a chart is
 */
type PartWithCharts = {
    readonly path: string;
    readonly part: Element;
    readonly relationships: Element;
    readonly charts: ReadonlyMap<string, Element>;
};

const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const SMART_ART_DATA = `${OFFICE}/diagramData`;
// Charts, and those of the kinds Office 2016 added, such as waterfall charts, which are parts of another type, and the
// parts of SmartArt
const CHARTS: ReadonlySet<unknown> = new Set([
    `${OFFICE}/chart`,
    "http://schemas.microsoft.com/office/2014/relationships/chartEx",
    SMART_ART_DATA,
    `${OFFICE}/diagramLayout`,
    `${OFFICE}/diagramQuickStyle`,
    `${OFFICE}/diagramColors`,
]);
const IMAGE = `${OFFICE}/image`;

// The attributes that a drawing refers to its parts by, by the name of the element they are on: a chart's id, and the ids
// of SmartArt's data, layout, quick style and colors
const REFERENCES: ReadonlyMap<string | undefined, RegExp> = new Map([
    ["chart", /:id$/],
    ["relIds", /:(dm|lo|qs|cs)$/],
]);

const copyOf = (element: Element): Element => JSON.parse(JSON.stringify(element)) as Element;

/** The first element in an element with a name, whatever its prefix */
const findElement = (element: Element, name: string): Element | undefined => {
    if (localName(element) === name) {
        return element;
    }
    for (const child of element.elements ?? []) {
        const found = findElement(child, name);
        if (found) {
            return found;
        }
    }
    return undefined;
};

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
        const reference = REFERENCES.get(localName({ name }));
        for (const key of reference ? Object.keys(attributes) : []) {
            const id = String(attributes[key]);
            if (reference!.test(key) && charts.has(id)) {
                // eslint-disable-next-line functional/immutable-data
                attributes[key] = idOf(id) ?? id;
            }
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
 * Creates a function that gives each drawing of a chart that content added, when the package has one of it already, a chart
 * of its own: a copy of the chart's part and of those it refers to, such as its workbook, style and colors, with their
 * content types and relationships. Only images are shared. SmartArt is given its own parts in the same way.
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
            /** Adds a relationship to a copy of what another refers to, and returns its id */
            const addRelationshipTo = (copy: string, { attributes, ...relationship }: Element): string => {
                const Id = `rId${nextIndex++}`;
                // eslint-disable-next-line functional/immutable-data
                packageElementsOf(relationships, "Relationships").elements.push({
                    ...relationship,
                    attributes: { ...attributes, Id, Target: relativeTarget(path, copy) },
                });
                return Id;
            };
            /**
             * Gives a copy of SmartArt's data a copy of the picture Word keeps of the SmartArt, for applications that can't
             * lay it out. The data names it by the id of a relationship of the part the SmartArt is in, not of its own.
             */
            const copyPictureOf = (data: string): void => {
                const extension = findElement(readPart(parts, binaryParts, data)!, "dataModelExt");
                const relationship =
                    extension && relationshipsOf(relationships).find(({ attributes }) => attributes?.Id === extension.attributes?.relId);
                const picture = relationship && partOf(path, relationship, addedParts);
                if (picture !== undefined) {
                    // eslint-disable-next-line functional/immutable-data
                    extension!.attributes!.relId = addRelationshipTo(copyPart(picture, new Map()), relationship!);
                }
            };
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
                if (relationship.attributes!.Type === SMART_ART_DATA) {
                    copyPictureOf(copy);
                }
                if (isFirst) {
                    // The chart is drawn in another part, and nothing in this one refers to it by this relationship yet
                    relationship.attributes!.Target = relativeTarget(path, copy);
                    return id;
                }
                /* eslint-enable functional/immutable-data */
                return addRelationshipTo(copy, relationship);
            });
        }
    };
};
