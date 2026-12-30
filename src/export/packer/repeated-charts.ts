/**
 * Charts that a document has in more than one place, such as a `ChartRun` in its header and its body.
 *
 * @module
 */
import type { File } from "@file/file";
import { PackageParts } from "@file/package-part/package-part";
import { type XmlElement as Element, stringifyElement } from "@util/xml";
import type { ZipFileData } from "@util/zip";

import { copyChartsIn } from "../../patcher/chart-copies";
import { toJson } from "../../patcher/util";

// The chart of a drawing, with any prefixes, as XML that can be formatted over several lines
const DRAWN_CHART = /<(?:[\w.-]+:)?graphicData [^>]*>\s*<(?:[\w.-]+:)?chart [^>]*:id="([^"]+)"/g;

// A chart and the parts it refers to are XML or bytes. Pictures, which copies of a chart share, can be an ArrayBuffer
const isXmlOrBytes = (file: [string, ZipFileData]): file is [string, string | Uint8Array] =>
    typeof file[1] === "string" || file[1] instanceof Uint8Array;

/**
 * Gives each place that a document has a chart in, after the first, a copy of the chart's part and workbook, as
 * `patchDocument` does. A chart is added to the package once, however many times it is written, and Word can't open a
 * document with two drawings of one chart.
 *
 * The parts are only read again when a chart is in more than one place, so any other document is written as it was.
 *
 * @param files - The package's files, by their paths
 * @param contentTypes - The document's content types, which the package's have been written from
 * @returns The files, with the copies after them
 */
export const copyRepeatedCharts = (
    files: ReadonlyMap<string, ZipFileData>,
    contentTypes: File["ContentTypes"],
): ReadonlyMap<string, ZipFileData> => {
    const chartIdsIn = (data: ZipFileData): readonly string[] =>
        typeof data === "string" ? [...data.matchAll(DRAWN_CHART)].map(([, id]) => id) : [];
    const withCharts = [...files].filter(([, data]) => chartIdsIn(data).length > 0);
    // A chart has the same relationship id in every part it is in
    const ids = withCharts.flatMap(([, data]) => chartIdsIn(data));
    if (new Set(ids).size === ids.length) {
        return files;
    }

    const parts = new Map<string, Element>();
    const binaryParts = new Map<string, Uint8Array>();
    const packageParts = new PackageParts(
        contentTypes,
        new Set([...files.keys()].filter((path) => path.toLowerCase().startsWith("word/")).map((path) => path.slice("word/".length))),
    );
    // Made before there are any parts, as none of the drawings of a chart are a template's own
    const copyCharts = copyChartsIn({
        parts,
        binaryParts,
        takePath: (folder, name, extension) => packageParts.takePath(folder, name, extension),
    });
    const paths = [...files.keys()].filter((path) => path === "[Content_Types].xml" || path.startsWith("word/_rels/"));
    for (const path of [...withCharts.map(([withChart]) => withChart), ...paths]) {
        // eslint-disable-next-line functional/immutable-data
        parts.set(path, toJson(String(files.get(path))));
    }
    const before = new Map([...parts].map(([path, part]) => [path, stringifyElement(part)]));
    copyCharts(new Map([...files].filter(isXmlOrBytes)));

    const changed = [...parts]
        .map(([path, part]) => [path, stringifyElement(part)] as const)
        .filter(([path, xml]) => xml !== before.get(path));
    return new Map<string, ZipFileData>([...files, ...changed, ...binaryParts]);
};
