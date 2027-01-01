/**
 * Patch detector for discovering placeholders in document templates.
 *
 * @module
 */
import { altTextOf, findDrawings } from "./drawing-patch";
import type { InputDataType, PatchDocumentOptions } from "./from-docx";
import { loadZip } from "./load-zip";
import { isTextSplit, textSegments } from "./run-renderer";
import { traverse } from "./traverser";
import { checkPlaceholderDelimiters, decodeUtf8, toJson } from "./util";

/**
 * Options for patch detection.
 *
 * @property data - The document template to scan for placeholders
 * @property placeholderDelimiters - Custom delimiter characters for placeholders, as given to `patchDocument`
 * @property trimPlaceholders - Whether to give the key of a placeholder with spaces inside its delimiters without them
 */
type PatchDetectorOptions = {
    readonly data: InputDataType;
    /** Custom placeholder delimiters, the same as `patchDocument`'s (default: {{ and }}) */
    readonly placeholderDelimiters?: PatchDocumentOptions["placeholderDelimiters"];
    /**
     * Give the key of a placeholder with spaces inside its delimiters without them, such as "name" for `{{ name }}`, as
     * `patchDocument`'s `trimPlaceholders` patches it (default: false)
     */
    readonly trimPlaceholders?: boolean;
};

// The parts placeholders are looked for in: those in word/ that are XML, other than their relationships
const isSearched = (path: string): boolean => path.startsWith("word/") && /\.(xml|rels)$/.test(path) && !path.endsWith(".xml.rels");

/**
 * Detects all placeholders present in a document template.
 *
 * Scans through all XML content in a .docx file to find placeholder text
 * enclosed in delimiters (default: {{placeholder}}, or `placeholderDelimiters`), and placeholders in the
 * alt text of drawings, such as a chart for `docx/charts`' `ChartDataPatch`.
 * This is useful for discovering what patches a template expects before
 * performing replacement.
 *
 * @param options - Patch detector configuration
 * @returns Array of placeholder keys found in the document
 *
 * @example
 * ```typescript
 * const placeholders = await patchDetector({ data: templateBuffer });
 * // Returns: ["name", "date", "address"] if template contains {{name}}, {{date}}, {{address}}
 *
 * // With the delimiters given to patchDocument, such as for <<name>>
 * const keys = await patchDetector({ data: templateBuffer, placeholderDelimiters: { start: "<<", end: ">>" } });
 *
 * // Use detected placeholders to create patches
 * const patches = {};
 * placeholders.forEach(key => {
 *   patches[key] = {
 *     type: PatchType.PARAGRAPH,
 *     children: [new TextRun(getUserData(key))],
 *   };
 * });
 * ```
 */
export const patchDetector = async ({
    data,
    placeholderDelimiters = { start: "{{", end: "}}" },
    trimPlaceholders = false,
}: PatchDetectorOptions): Promise<readonly string[]> => {
    checkPlaceholderDelimiters(placeholderDelimiters);
    const { start, end } = placeholderDelimiters;
    const sameDelimiters = start === end;
    const pattern = placeholderPattern(placeholderDelimiters);
    const keysInText = (text: string): readonly string[] => text.match(pattern) ?? [];
    // Only the parts placeholders can be in are inflated, not a template's images or embedded files
    const zipContent = await loadZip(data, isSearched);
    const patches = new Set<string>();

    for (const [, value] of zipContent) {
        const json = toJson(decodeUtf8(value));
        const paragraphKeys = traverse(json).flatMap((paragraph) =>
            sameDelimiters
                ? keysBetween(paragraph.text, start)
                      .filter(({ key, offset }) => !isTextSplit(paragraph, offset - start.length, offset + key.length + start.length))
                      .map(({ key }) => key)
                : textSegments(paragraph).flatMap(({ text }) => keysInText(text)),
        );
        const drawingKeys = findDrawings(json).flatMap(({ properties }) =>
            altTextOf(properties).flatMap((text) => (sameDelimiters ? keysBetween(text, start).map(({ key }) => key) : keysInText(text))),
        );
        const keys = [...paragraphKeys, ...drawingKeys]
            .map((patch) => (trimPlaceholders ? patch.trim() : patch))
            // A placeholder of only spaces has no key
            .filter((patch) => patch !== "");
        // eslint-disable-next-line functional/immutable-data
        keys.forEach((patch) => patches.add(patch));
    }
    return Array.from(patches);
};

// Characters a regular expression gives a meaning to, so delimiters such as [[ and ]] are looked for as they are
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The pattern of the keys of placeholders: the text between the delimiters, without them. A key has no start delimiter
 * in it, so a start delimiter before a placeholder, such as in `<<unfinished <<name>>` or `a < b and <name>`, doesn't
 * hide it, and the search from a start delimiter with no end after it stops at the next start delimiter.
 *
 * @param delimiters - The delimiters, such as `{{` and `}}`
 * @returns A pattern that matches every key in a text
 */
const placeholderPattern = ({ start, end }: { readonly start: string; readonly end: string }): RegExp => {
    const open = escapeRegExp(start);
    const close = escapeRegExp(end);
    return new RegExp(`(?<=${open})(?:(?!${open}|${close}).)+(?=${close})`, "gs");
};

/**
 * The keys in a text whose placeholders start and end with the same delimiter, such as `%name%`. The delimiters are
 * paired off from the first, so the text between two placeholders isn't a key. If that leaves one over, or gives a key
 * that doesn't start and end with a letter, a number or a `_`, one may only be text, as in `Save 50% on %name%`. Which one
 * can't be told, so the text between every two is a key then, as an extra key does less harm than a missing one.
 */
const keysBetween = (text: string, delimiter: string): readonly { readonly key: string; readonly offset: number }[] => {
    // Two delimiters with nothing between them aren't a placeholder, so the text either side of them is paired on its own
    const groups: { readonly key: string; readonly offset: number }[][] = [[]];
    const split = text.split(delimiter);
    let offset = split[0].length + delimiter.length;
    for (const key of split.slice(1, -1)) {
        if (key === "") {
            // eslint-disable-next-line functional/immutable-data
            groups.push([]);
        } else {
            // eslint-disable-next-line functional/immutable-data
            groups[groups.length - 1].push({ key, offset });
        }
        offset += key.length + delimiter.length;
    }
    return groups.flatMap((pieces) => {
        const keys = pieces.filter((_, index) => index % 2 === 0);
        return pieces.length % 2 === 1 && keys.every(({ key }) => /^[\p{L}\p{N}_](?:.*[\p{L}\p{N}_])?$/su.test(key)) ? keys : pieces;
    });
};
