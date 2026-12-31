/**
 * Parts that something in a document adds to the package when it is written, such as a chart and its embedded workbook.
 *
 * Reference: http://officeopenxml.com/anatomyofOOXML.php
 *
 * @module
 */
import type { ContentTypes } from "@file/content-types/content-types";
import { Relationships } from "@file/relationships";
import type { OleObjectRelationshipType, RelationshipType } from "@file/relationships/relationship/relationship";
import type { IContext, XmlComponent } from "@file/xml-components";
import { uniqueId } from "@util/convenience-functions";

/**
 * A file of a package that is embedded in the document, such as a sheet of an embedded workbook.
 */
export type EmbeddedPackageFile = {
    /** The file's path in the embedded package, such as "xl/workbook.xml" */
    readonly path: string;
    /** The file's XML, formatted as the document's parts are, or its bytes */
    readonly content: XmlComponent | Uint8Array;
};

/**
 * The types of the relationships to package parts: a {@link RelationshipType}, or an OLE object's.
 */
export type PackagePartRelationshipType = RelationshipType | OleObjectRelationshipType;

/**
 * Options for a {@link PackagePart}.
 *
 * @typeParam Relationship - The type of the relationship to the part. A part related as an OLE object, such as a file
 * docx/embedded-files embeds, gives it, so the options of a part made without it have a {@link RelationshipType}
 */
export type PackagePartOptions<Relationship extends PackagePartRelationshipType = RelationshipType> = {
    /** The folder under word/ the part is written in, such as "charts" */
    readonly folder: string;
    /** The start of the part's file name, which is numbered in the order parts are added: "chart" for word/charts/chart1.xml */
    readonly name: string;
    /** The extension of the part's file name, such as "xml" */
    readonly extension: string;
    /** The part's content type, such as "application/vnd.openxmlformats-officedocument.drawingml.chart+xml" */
    readonly contentType: string;
    /** The type of the relationship to the part from the part that refers to it, such as the chart relationship */
    readonly relationshipType: Relationship;
    /**
     * The part's content: XML, formatted as the document's parts are, its bytes, or the files of a package, such as an
     * embedded workbook, which are zipped. XML can refer to other parts by calling their {@link PackagePart.addTo} when
     * it is formatted, as a document does
     */
    readonly content: XmlComponent | Uint8Array | { readonly files: readonly EmbeddedPackageFile[] };
};

// A folder, name or extension is one part of a path, without a separator or dots
const PATH_PART = /^[\w-]+$/;

// The folders under word/ that docx writes parts of its own in. Its images are in media/ too, but take their numbered
// names from the same PackageParts as a part does, so a part can be an image there, as Word's are
const RESERVED_FOLDERS = new Set(["_rels", "fonts", "theme"]);

/**
 * A part that something in a document adds to the package when it is written, such as a chart, with the relationship to
 * it from the part it is used in: the document, a header, a footer, the footnotes, the endnotes or the comments.
 *
 * The part is added once, however many times it is written, and parts are numbered in the order they are added, such
 * as word/charts/chart1.xml and word/charts/chart2.xml. The XML that refers to the part calls {@link addTo} from its
 * `prepForXml`, and writes the relationship id it returns.
 *
 * A chart is the exception: Word can't open a document with two drawings of one, so each drawing after the first gets a
 * copy of the chart's part, and of the parts it refers to, once the document is written.
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * const chart = new PackagePart({
 *   folder: "charts",
 *   name: "chart",
 *   extension: "xml",
 *   contentType: "application/vnd.openxmlformats-officedocument.drawingml.chart+xml",
 *   relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart",
 *   content: chartSpace,
 * });
 *
 * class ChartReference extends XmlComponent {
 *   public prepForXml(context: IContext): IXmlableObject | undefined {
 *     const id = chart.addTo(context);
 *     return new BuilderElement({ name: "c:chart", attributes: { id: { key: "r:id", value: id } } }).prepForXml(context);
 *   }
 * }
 * ```
 */
export class PackagePart<Relationship extends PackagePartRelationshipType = RelationshipType> {
    private readonly id = uniqueId();
    /**
     * The id of the relationship to the part, such as a chart's `r:id` in the document, in the first package the part is
     * written to: a document, however many times it is packed, or the output of one `patchDocument` call. The part's
     * relationships in any other package have other ids, which {@link addTo} returns.
     */
    public readonly relationshipId = `rId${this.id}`;
    // The id of the part's relationships in each package it has been written to, by the package's parts
    private readonly ids = new WeakMap<object, string>();
    // Whether a package has the part's own id, relationshipId, which only the first one does
    private ownIdTaken = false;
    // The relationship lists the part has been added to, so writing a document twice doesn't add it twice
    private readonly addedTo = new WeakSet<object>();

    /**
     * @throws If the folder isn't a single folder name, or is one of the folders docx writes parts of its own in
     * @throws If the name or the extension isn't a single part of a file name, which could lead out of the folder
     */
    public constructor(public readonly options: PackagePartOptions<Relationship>) {
        if (!PATH_PART.test(options.folder) || RESERVED_FOLDERS.has(options.folder)) {
            throw new Error(`Invalid package part folder "${options.folder}". Expected a folder name docx doesn't use, such as "charts"`);
        }
        if (!PATH_PART.test(options.name)) {
            throw new Error(`Invalid package part name "${options.name}". Expected letters, digits, "_" and "-", such as "chart"`);
        }
        if (!PATH_PART.test(options.extension)) {
            throw new Error(`Invalid package part extension "${options.extension}". Expected letters, digits, "_" and "-", such as "xml"`);
        }
    }

    /**
     * Adds the part to the package being written, once, and a relationship to it from the part being written.
     *
     * @returns The id of the relationship, for the XML that refers to the part to write. It is {@link relationshipId} in
     * the first package the part is written to, and a new id in each later one: a later package can be an earlier one's
     * output patched again, such as by a second `patchDocument` call, whose relationships already have the first id.
     */
    public addTo(context: IContext): string {
        const parts = context.file.PackageParts;
        const path = parts.add(this);
        const id = this.idIn(parts);
        const relationships = context.viewWrapper.Relationships;
        if (!this.addedTo.has(relationships)) {
            this.addedTo.add(relationships);
            relationships.addRelationship(id, this.options.relationshipType, parts.getTarget(relationships, path));
        }
        return `rId${id}`;
    }

    /**
     * The id, without its "rId", of the part's relationships in a package: the part's own in the first package it is
     * written to, and a new one in each later package. All of a package's relationships to the part, from each part it
     * is written in, share the id.
     */
    private idIn(parts: PackageParts): string {
        const taken = this.ids.get(parts);
        if (taken !== undefined) {
            return taken;
        }
        const id = this.ownIdTaken ? uniqueId() : this.id;
        // eslint-disable-next-line functional/immutable-data
        this.ownIdTaken = true;
        this.ids.set(parts, id);
        return id;
    }
}

/**
 * The parts added to a document's package when it is written, with their paths under word/, in the order they were
 * added. Not part of the public API: `File` holds one, and the compiler writes its parts, as `patchDocument` does.
 */
export class PackageParts {
    private readonly paths = new Map<PackagePart<PackagePartRelationshipType>, string>();
    // The paths under word/ that are taken: the package's own, and those given out by takePath. They are in lower case, as
    // part names that differ only in case are the same
    private readonly taken: Set<string>;
    // The number of the last path takePath gave out for each folder, name and extension, in lower case. All the lower
    // numbers are taken, and stay so, so the next search starts after it
    private readonly lastIndexes = new Map<string, number>();
    // The folders of the parts whose XML is being written, by the relationships the XML is formatted with
    private readonly folders = new WeakMap<Relationships, string>();

    /**
     * @param contentTypes - Where each part's content type is added
     * @param existingPaths - The paths under word/ of the parts the package already has, such as a template's charts
     * and images, which new parts don't take
     */
    public constructor(
        private readonly contentTypes: Pick<ContentTypes, "addOverride">,
        existingPaths: ReadonlySet<string> = new Set(),
    ) {
        this.taken = new Set([...existingPaths].map((path) => path.toLowerCase()));
    }

    /**
     * Adds a part, and its content type, once.
     *
     * @returns The part's path under word/, such as "charts/chart1.xml"
     */
    public add(part: PackagePart<PackagePartRelationshipType>): string {
        const added = this.paths.get(part);
        if (added !== undefined) {
            return added;
        }

        const { folder, name, extension, contentType } = part.options;
        const path = this.takePath(folder, name, extension);
        // eslint-disable-next-line functional/immutable-data
        this.paths.set(part, path);
        this.contentTypes.addOverride(contentType, `/word/${path}`);
        return path;
    }

    /**
     * Takes the lowest-numbered path in a folder that nothing has yet, so that nothing else is written there: the
     * package's own parts, the parts added, and the document's images, which `Media` names with this, as Word names
     * them: media/image1.png, media/image2.png and so on.
     *
     * @param folder - The folder under word/, such as "media"
     * @param name - The start of the file name, such as "image"
     * @param extension - The file name's extension, such as "png"
     * @returns The path under word/, such as "media/image1.png"
     */
    public takePath(folder: string, name: string, extension: string): string {
        const key = `${folder}/${name}.${extension}`.toLowerCase();
        let index = (this.lastIndexes.get(key) ?? 0) + 1;
        while (this.taken.has(`${folder}/${name}${index}.${extension}`.toLowerCase())) {
            index++;
        }
        const path = `${folder}/${name}${index}.${extension}`;
        // eslint-disable-next-line functional/immutable-data
        this.taken.add(path.toLowerCase());
        // eslint-disable-next-line functional/immutable-data
        this.lastIndexes.set(key, index);
        return path;
    }

    /**
     * Each part added, with its path under word/, in the order they were added.
     *
     * A part related as an OLE object is listed too, though the parts are typed as they were before a part could be:
     * `File`, whose type is public, has these parts, and the compiler only writes their content.
     */
    public get Array(): readonly { readonly part: PackagePart; readonly path: string }[] {
        return [...this.paths].map(([part, path]) => ({ part: part as PackagePart, path }));
    }

    /**
     * Creates the relationships of a part whose XML is being written, so the parts its XML refers to are found from its
     * folder.
     *
     * @param path - The part's path under word/
     */
    public createRelationships(path: string): Relationships {
        const relationships = new Relationships();
        this.folders.set(relationships, path.slice(0, path.indexOf("/")));
        return relationships;
    }

    /**
     * The target of a relationship to a part, relative to the part the relationships are from. The document, headers,
     * footers, footnotes, endnotes and comments are all in word/.
     *
     * @param path - The part's path under word/
     */
    public getTarget(relationships: Relationships, path: string): string {
        const from = this.folders.get(relationships);
        if (from === undefined) {
            return path;
        }
        return path.startsWith(`${from}/`) ? path.slice(from.length + 1) : `../${path}`;
    }
}
