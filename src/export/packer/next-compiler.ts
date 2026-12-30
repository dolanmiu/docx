/**
 * Compiler module for converting File objects into OOXML ZIP archives.
 *
 * @module
 */
import type { File } from "@file/file";
import { obfuscate } from "@file/fonts/obfuscate-ttf-to-odttf";
import { Relationships } from "@file/relationships";
import { stringifyXmlable } from "@util/xml";
import type { ZipFileData } from "@util/zip";

import { Formatter } from "../formatter";
import { createBookmarkNumbering } from "./bookmark-ids";
import { createDrawingNumbering } from "./drawing-ids";
import { createFitTextNumbering } from "./fit-text-ids";
import { ImageReplacer } from "./image-replacer";
import { NumberingReplacer } from "./numbering-replacer";
import { type PackagePartFile, xmlifyPackageParts } from "./package-part-writer";
import type { PrettifyType } from "./packer";
import { copyRepeatedCharts } from "./repeated-charts";

/**
 * Represents a serialized XML file with its path in the OOXML package.
 *
 * @property data - The XML content as a string
 * @property path - The file path within the ZIP archive (e.g., "word/document.xml")
 */
export type IXmlifyedFile = {
    readonly data: string;
    readonly path: string;
};

/**
 * Complete mapping of all XML files in an OOXML document package.
 *
 * This type represents the full structure of a .docx file, including the main
 * document, styles, relationships, headers, footers, and metadata files.
 */
type IXmlifyedFileMapping = {
    /** Main document content (word/document.xml) */
    readonly Document: IXmlifyedFile;
    /** Style definitions (word/styles.xml) */
    readonly Styles: IXmlifyedFile;
    /** Core document properties (docProps/core.xml) */
    readonly Properties: IXmlifyedFile;
    /** Numbering definitions (word/numbering.xml) */
    readonly Numbering: IXmlifyedFile;
    /** Document relationships (word/_rels/document.xml.rels) */
    readonly Relationships: IXmlifyedFile;
    /** Package-level relationships (_rels/.rels) */
    readonly FileRelationships: IXmlifyedFile;
    /** Header content files */
    readonly Headers: readonly IXmlifyedFile[];
    /** Footer content files */
    readonly Footers: readonly IXmlifyedFile[];
    /** Header relationship files */
    readonly HeaderRelationships: readonly IXmlifyedFile[];
    /** Footer relationship files */
    readonly FooterRelationships: readonly IXmlifyedFile[];
    /** Content types mapping ([Content_Types].xml) */
    readonly ContentTypes: IXmlifyedFile;
    /** Custom document properties (docProps/custom.xml) */
    readonly CustomProperties: IXmlifyedFile;
    /** Application properties (docProps/app.xml) */
    readonly AppProperties: IXmlifyedFile;
    /** Footnotes content (word/footnotes.xml) */
    readonly FootNotes: IXmlifyedFile;
    /** Footnotes relationships (word/_rels/footnotes.xml.rels) */
    readonly FootNotesRelationships: IXmlifyedFile;
    /** Endnotes content (word/endnotes.xml) */
    readonly Endnotes: IXmlifyedFile;
    /** Endnotes relationships (word/_rels/endnotes.xml.rels) */
    readonly EndnotesRelationships: IXmlifyedFile;
    /** Document settings (word/settings.xml) */
    readonly Settings: IXmlifyedFile;
    /** Comments content (word/comments.xml) */
    readonly Comments?: IXmlifyedFile;
    /** Comments relationships (word/_rels/comments.xml.rels) */
    readonly CommentsRelationships?: IXmlifyedFile;
    /** Comments extended for reply threading (word/commentsExtended.xml) */
    readonly CommentsExtended?: IXmlifyedFile;
    /** Durable comment ids (word/commentsIds.xml) */
    readonly CommentsIds?: IXmlifyedFile;
    /** Font table (word/fontTable.xml) */
    readonly FontTable?: IXmlifyedFile;
    /** Font table relationships (word/_rels/fontTable.xml.rels) */
    readonly FontTableRelationships?: IXmlifyedFile;
    /** Theme (word/theme/theme1.xml) */
    readonly Theme: IXmlifyedFile;
    /** Parts added by the document's content, such as charts (word/charts/chart1.xml), and their relationships */
    readonly PackageParts: readonly PackagePartFile[];
    /** The events of the document its macros handle (word/vbaData.xml) */
    readonly MacroEvents?: IXmlifyedFile;
    /** The relationships of the macros' VBA project (word/_rels/vbaProject.bin.rels), to their events */
    readonly MacroRelationships?: IXmlifyedFile;
    /** The sources of the document's citations and bibliographies (customXml/item1.xml) */
    readonly BibliographySources?: IXmlifyedFile;
    /** The properties of the sources' part (customXml/itemProps1.xml) */
    readonly BibliographySourcesProperties?: IXmlifyedFile;
    /** The relationships of the sources' part (customXml/_rels/item1.xml.rels), to its properties */
    readonly BibliographySourcesRelationships?: IXmlifyedFile;
};

/**
 * Compiles File objects into the files of OOXML-compliant packages.
 *
 * The Compiler is responsible for converting the internal document representation
 * into the complete set of XML files required for a .docx document, managing
 * relationships, images, fonts, and all other document components.
 *
 * @example
 * ```typescript
 * const compiler = new Compiler();
 * const files = compiler.compile(file, PrettifyType.WITH_2_BLANKS);
 * ```
 */
export class Compiler {
    private readonly formatter: Formatter;
    private readonly imageReplacer: ImageReplacer;
    private readonly numberingReplacer: NumberingReplacer;

    /**
     * Creates a new Compiler instance.
     *
     * Initializes the formatter and replacer utilities used during compilation.
     */
    public constructor() {
        this.formatter = new Formatter();
        this.imageReplacer = new ImageReplacer();
        this.numberingReplacer = new NumberingReplacer();
    }

    /**
     * Compiles a File object into the files of the complete OOXML package, which the Packer zips.
     *
     * This method orchestrates the entire compilation process:
     * - Converts all document components to XML
     * - Manages image and numbering placeholder replacements
     * - Creates relationship files
     * - Packages fonts and media files
     *
     * @param file - The document to compile
     * @param prettifyXml - Optional XML formatting style
     * @param overrides - Optional custom XML file overrides
     * @returns The package's files by their paths, in the order they are zipped
     */
    public compile(
        file: File,
        prettifyXml?: (typeof PrettifyType)[keyof typeof PrettifyType],
        overrides: readonly IXmlifyedFile[] = [],
    ): ReadonlyMap<string, ZipFileData> {
        const { PackageParts: packageParts, ...xmlifiedFileMapping } = this.xmlifyFile(file, prettifyXml);
        const xmlifiedFiles = Object.values(xmlifiedFileMapping).flatMap((obj: IXmlifyedFile | readonly IXmlifyedFile[]) =>
            Array.isArray(obj) ? (obj as readonly IXmlifyedFile[]) : [obj as IXmlifyedFile],
        );

        // A path given again, such as by an override, keeps its place with the later data
        const files = new Map<string, ZipFileData>([
            ...xmlifiedFiles.map(({ path, data }) => [path, data] as const),
            ...packageParts.map(({ path, data }) => [path, data] as const),
            ...overrides.map(({ path, data }) => [path, data] as const),
            ...(file.Macros === undefined ? [] : [["word/vbaProject.bin", file.Macros.project] as const]),
            // An SVG image's fallback is added to the media as an image of its own, so it is written with the others
            ...file.Media.Array.map((data) => [`word/media/${data.fileName}`, data.data] as const),
            // Sequential filenames (font1.odttf, font2.odttf, …) — must match the
            // Target paths set in FontWrapper. Word rejects embedded-font paths
            // containing spaces or non-ASCII when those characters appear in the
            // package zip entry; see https://github.com/dolanmiu/docx/issues/3019.
            ...file.FontTable.files.map(
                ({ data: buffer, fontKey }, i) => [`word/fonts/font${i + 1}.odttf`, obfuscate(buffer, fontKey)] as const,
            ),
        ]);
        return copyRepeatedCharts(files, file.ContentTypes);
    }

    private xmlifyFile(file: File, prettify?: (typeof PrettifyType)[keyof typeof PrettifyType]): IXmlifyedFileMapping {
        const documentXmlData = stringifyXmlable(
            this.formatter.format(file.Document.View, {
                viewWrapper: file.Document,
                file,
                stack: [],
            }),
            {
                indent: prettify,
                declaration: {
                    standalone: "yes",
                    encoding: "UTF-8",
                },
            },
        );

        const commentXmlData = stringifyXmlable(
            this.formatter.format(file.Comments, {
                viewWrapper: {
                    View: file.Comments,
                    Relationships: file.Comments.Relationships,
                },
                file,
                stack: [],
            }),
            {
                indent: prettify,
                declaration: {
                    standalone: "yes",
                    encoding: "UTF-8",
                },
            },
        );

        const footnoteXmlData = stringifyXmlable(
            this.formatter.format(file.FootNotes.View, {
                viewWrapper: file.FootNotes,
                file,
                stack: [],
            }),
            {
                indent: prettify,
                declaration: {
                    standalone: "yes",
                    encoding: "UTF-8",
                },
            },
        );

        const endnoteXmlData = stringifyXmlable(
            this.formatter.format(file.Endnotes.View, {
                viewWrapper: file.Endnotes,
                file,
                stack: [],
            }),
            {
                indent: prettify,
                declaration: {
                    encoding: "UTF-8",
                },
            },
        );

        // The relationships to images come after the ones the XML added, such as to hyperlinks. Those are added only
        // the first time the document is packed, so counted after the XML, the images have the same ids every time
        const documentRelationshipCount = file.Document.Relationships.RelationshipCount + 1;
        const commentRelationshipCount = file.Comments.Relationships.RelationshipCount + 1;
        const footnoteRelationshipCount = file.FootNotes.Relationships.RelationshipCount + 1;
        const endnoteRelationshipCount = file.Endnotes.Relationships.RelationshipCount + 1;

        // The drawings, bookmarks and runs fitted on their own are numbered in the order the parts are written below, so
        // their ids don't depend on the ones made before the document
        const numberDrawings = createDrawingNumbering();
        const numberBookmarks = createBookmarkNumbering();
        const numberFitText = createFitTextNumbering();
        const numberIds = (xml: string): string => numberFitText(numberBookmarks(numberDrawings(xml)));

        const documentMediaDatas = this.imageReplacer.getMediaData(documentXmlData, file.Media);
        const commentMediaDatas = this.imageReplacer.getMediaData(commentXmlData, file.Media);
        const footnoteMediaDatas = this.imageReplacer.getMediaData(footnoteXmlData, file.Media);
        const endnoteMediaDatas = this.imageReplacer.getMediaData(endnoteXmlData, file.Media);

        return {
            Relationships: {
                data: (() => {
                    // Added to a copy, so packing the document again doesn't add them a second time
                    const relationships = Relationships.copy(file.Document.Relationships);
                    documentMediaDatas.forEach((mediaData, i) => {
                        relationships.addRelationship(
                            documentRelationshipCount + i,
                            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                            `media/${mediaData.fileName}`,
                        );
                    });

                    relationships.addRelationship(
                        relationships.RelationshipCount + 1,
                        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable",
                        "fontTable.xml",
                    );

                    return stringifyXmlable(
                        this.formatter.format(relationships, {
                            viewWrapper: file.Document,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                encoding: "UTF-8",
                            },
                        },
                    );
                })(),
                path: "word/_rels/document.xml.rels",
            },
            Document: {
                data: (() => {
                    const xmlData = this.imageReplacer.replace(numberIds(documentXmlData), documentMediaDatas, documentRelationshipCount);
                    const referenedXmlData = this.numberingReplacer.replace(xmlData, file.Numbering.ConcreteNumbering);
                    return referenedXmlData;
                })(),
                path: "word/document.xml",
            },
            Styles: {
                data: (() => {
                    const xmlStyles = stringifyXmlable(
                        this.formatter.format(file.Styles, {
                            viewWrapper: file.Document,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                standalone: "yes",
                                encoding: "UTF-8",
                            },
                        },
                    );
                    const referencedXmlStyles = this.numberingReplacer.replace(numberFitText(xmlStyles), file.Numbering.ConcreteNumbering);
                    return referencedXmlStyles;
                })(),
                path: "word/styles.xml",
            },
            Properties: {
                data: stringifyXmlable(
                    this.formatter.format(file.CoreProperties, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            standalone: "yes",
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "docProps/core.xml",
            },
            FileRelationships: {
                data: stringifyXmlable(
                    this.formatter.format(file.FileRelationships, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "_rels/.rels",
            },
            HeaderRelationships: file.Headers.map((headerWrapper, index) => {
                const xmlData = stringifyXmlable(
                    this.formatter.format(headerWrapper.View, {
                        viewWrapper: headerWrapper,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            encoding: "UTF-8",
                        },
                    },
                );
                const mediaDatas = this.imageReplacer.getMediaData(xmlData, file.Media);

                // Added to a copy, so packing the document again doesn't add them a second time
                const relationships = Relationships.copy(headerWrapper.Relationships);
                mediaDatas.forEach((mediaData, i) => {
                    relationships.addRelationship(
                        i,
                        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                        `media/${mediaData.fileName}`,
                    );
                });

                return {
                    data: stringifyXmlable(
                        this.formatter.format(relationships, {
                            viewWrapper: headerWrapper,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                encoding: "UTF-8",
                            },
                        },
                    ),
                    path: `word/_rels/header${index + 1}.xml.rels`,
                };
            }),
            FooterRelationships: file.Footers.map((footerWrapper, index) => {
                const xmlData = stringifyXmlable(
                    this.formatter.format(footerWrapper.View, {
                        viewWrapper: footerWrapper,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            encoding: "UTF-8",
                        },
                    },
                );
                const mediaDatas = this.imageReplacer.getMediaData(xmlData, file.Media);

                // Added to a copy, so packing the document again doesn't add them a second time
                const relationships = Relationships.copy(footerWrapper.Relationships);
                mediaDatas.forEach((mediaData, i) => {
                    relationships.addRelationship(
                        i,
                        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                        `media/${mediaData.fileName}`,
                    );
                });

                return {
                    data: stringifyXmlable(
                        this.formatter.format(relationships, {
                            viewWrapper: footerWrapper,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                encoding: "UTF-8",
                            },
                        },
                    ),
                    path: `word/_rels/footer${index + 1}.xml.rels`,
                };
            }),
            Headers: file.Headers.map((headerWrapper, index) => {
                const tempXmlData = stringifyXmlable(
                    this.formatter.format(headerWrapper.View, {
                        viewWrapper: headerWrapper,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            encoding: "UTF-8",
                        },
                    },
                );
                const mediaDatas = this.imageReplacer.getMediaData(tempXmlData, file.Media);
                // TODO: 0 needs to be changed when headers get relationships of their own
                const xmlData = this.imageReplacer.replace(numberIds(tempXmlData), mediaDatas, 0);

                const referenedXmlData = this.numberingReplacer.replace(xmlData, file.Numbering.ConcreteNumbering);

                return {
                    data: referenedXmlData,
                    path: `word/header${index + 1}.xml`,
                };
            }),
            Footers: file.Footers.map((footerWrapper, index) => {
                const tempXmlData = stringifyXmlable(
                    this.formatter.format(footerWrapper.View, {
                        viewWrapper: footerWrapper,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            encoding: "UTF-8",
                        },
                    },
                );
                const mediaDatas = this.imageReplacer.getMediaData(tempXmlData, file.Media);
                // TODO: 0 needs to be changed when headers get relationships of their own
                const xmlData = this.imageReplacer.replace(numberIds(tempXmlData), mediaDatas, 0);

                const referenedXmlData = this.numberingReplacer.replace(xmlData, file.Numbering.ConcreteNumbering);

                return {
                    data: referenedXmlData,
                    path: `word/footer${index + 1}.xml`,
                };
            }),
            CustomProperties: {
                data: stringifyXmlable(
                    this.formatter.format(file.CustomProperties, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            standalone: "yes",
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "docProps/custom.xml",
            },
            AppProperties: {
                data: stringifyXmlable(
                    this.formatter.format(file.AppProperties, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            standalone: "yes",
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "docProps/app.xml",
            },
            FootNotes: {
                data: (() => {
                    const xmlData = this.imageReplacer.replace(numberIds(footnoteXmlData), footnoteMediaDatas, footnoteRelationshipCount);
                    const referenedXmlData = this.numberingReplacer.replace(xmlData, file.Numbering.ConcreteNumbering);
                    return referenedXmlData;
                })(),
                path: "word/footnotes.xml",
            },
            FootNotesRelationships: {
                data: (() => {
                    // Added to a copy, so packing the document again doesn't add them a second time
                    const relationships = Relationships.copy(file.FootNotes.Relationships);
                    footnoteMediaDatas.forEach((mediaData, i) => {
                        relationships.addRelationship(
                            footnoteRelationshipCount + i,
                            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                            `media/${mediaData.fileName}`,
                        );
                    });
                    return stringifyXmlable(
                        this.formatter.format(relationships, {
                            viewWrapper: file.FootNotes,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                encoding: "UTF-8",
                            },
                        },
                    );
                })(),
                path: "word/_rels/footnotes.xml.rels",
            },
            Endnotes: {
                data: (() => {
                    const xmlData = this.imageReplacer.replace(numberIds(endnoteXmlData), endnoteMediaDatas, endnoteRelationshipCount);
                    const referenedXmlData = this.numberingReplacer.replace(xmlData, file.Numbering.ConcreteNumbering);
                    return referenedXmlData;
                })(),
                path: "word/endnotes.xml",
            },
            EndnotesRelationships: {
                data: (() => {
                    // Added to a copy, so packing the document again doesn't add them a second time
                    const relationships = Relationships.copy(file.Endnotes.Relationships);
                    endnoteMediaDatas.forEach((mediaData, i) => {
                        relationships.addRelationship(
                            endnoteRelationshipCount + i,
                            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                            `media/${mediaData.fileName}`,
                        );
                    });
                    return stringifyXmlable(
                        this.formatter.format(relationships, {
                            viewWrapper: file.Endnotes,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                encoding: "UTF-8",
                            },
                        },
                    );
                })(),
                path: "word/_rels/endnotes.xml.rels",
            },
            Settings: {
                data: stringifyXmlable(
                    this.formatter.format(file.Settings, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            standalone: "yes",
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "word/settings.xml",
            },
            ...(file.Comments.IsEmpty
                ? {}
                : {
                      Comments: {
                          data: (() => {
                              const xmlData = this.imageReplacer.replace(
                                  numberIds(commentXmlData),
                                  commentMediaDatas,
                                  commentRelationshipCount,
                              );
                              const referenedXmlData = this.numberingReplacer.replace(xmlData, file.Numbering.ConcreteNumbering);
                              return referenedXmlData;
                          })(),
                          path: "word/comments.xml",
                      },
                      CommentsRelationships: {
                          data: (() => {
                              // Added to a copy, so packing the document again doesn't add them a second time
                              const relationships = Relationships.copy(file.Comments.Relationships);
                              commentMediaDatas.forEach((mediaData, i) => {
                                  relationships.addRelationship(
                                      commentRelationshipCount + i,
                                      "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                                      `media/${mediaData.fileName}`,
                                  );
                              });
                              return stringifyXmlable(
                                  this.formatter.format(relationships, {
                                      viewWrapper: {
                                          View: file.Comments,
                                          Relationships: file.Comments.Relationships,
                                      },
                                      file,
                                      stack: [],
                                  }),
                                  {
                                      indent: prettify,
                                      declaration: {
                                          encoding: "UTF-8",
                                      },
                                  },
                              );
                          })(),
                          path: "word/_rels/comments.xml.rels",
                      },
                  }),
            ...(file.CommentsExtended
                ? {
                      CommentsExtended: {
                          data: stringifyXmlable(
                              this.formatter.format(file.CommentsExtended, {
                                  viewWrapper: {
                                      View: file.CommentsExtended,
                                      Relationships: file.Comments.Relationships,
                                  },
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      standalone: "yes",
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "word/commentsExtended.xml",
                      },
                  }
                : {}),
            ...(file.CommentsIds
                ? {
                      CommentsIds: {
                          data: stringifyXmlable(
                              this.formatter.format(file.CommentsIds, {
                                  viewWrapper: {
                                      View: file.CommentsIds,
                                      Relationships: file.Comments.Relationships,
                                  },
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      standalone: "yes",
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "word/commentsIds.xml",
                      },
                  }
                : {}),
            FontTable: {
                data: stringifyXmlable(
                    this.formatter.format(file.FontTable.View, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            standalone: "yes",
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "word/fontTable.xml",
            },
            FontTableRelationships: {
                data: (() =>
                    stringifyXmlable(
                        this.formatter.format(file.FontTable.Relationships, {
                            viewWrapper: file.Document,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                encoding: "UTF-8",
                            },
                        },
                    ))(),
                path: "word/_rels/fontTable.xml.rels",
            },
            Theme: {
                data: stringifyXmlable(
                    this.formatter.format(file.Theme, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            standalone: "yes",
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "word/theme/theme1.xml",
            },
            ...(file.Macros?.events
                ? {
                      MacroEvents: {
                          data: stringifyXmlable(
                              this.formatter.format(file.Macros.events, {
                                  viewWrapper: file.Document,
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      standalone: "yes",
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "word/vbaData.xml",
                      },
                      MacroRelationships: {
                          data: stringifyXmlable(
                              this.formatter.format(file.Macros.relationships, {
                                  viewWrapper: file.Document,
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "word/_rels/vbaProject.bin.rels",
                      },
                  }
                : {}),
            ...(file.Bibliography
                ? {
                      BibliographySources: {
                          data: stringifyXmlable(
                              this.formatter.format(file.Bibliography.sources, {
                                  viewWrapper: file.Document,
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      standalone: "yes",
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "customXml/item1.xml",
                      },
                      BibliographySourcesProperties: {
                          data: stringifyXmlable(
                              this.formatter.format(file.Bibliography.properties, {
                                  viewWrapper: file.Document,
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      standalone: "no",
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "customXml/itemProps1.xml",
                      },
                      BibliographySourcesRelationships: {
                          data: stringifyXmlable(
                              this.formatter.format(file.Bibliography.relationships, {
                                  viewWrapper: file.Document,
                                  file,
                                  stack: [],
                              }),
                              {
                                  indent: prettify,
                                  declaration: {
                                      standalone: "yes",
                                      encoding: "UTF-8",
                                  },
                              },
                          ),
                          path: "customXml/_rels/item1.xml.rels",
                      },
                  }
                : {}),
            // After every part that can refer to them, which adds them to the package as it is written
            PackageParts: xmlifyPackageParts(file, prettify),
            // After every part that can have lists, such as headers and footers, as the lists they use are added to the
            // numbering while they're written
            Numbering: {
                data: numberFitText(
                    stringifyXmlable(
                        this.formatter.format(file.Numbering, {
                            viewWrapper: file.Document,
                            file,
                            stack: [],
                        }),
                        {
                            indent: prettify,
                            declaration: {
                                standalone: "yes",
                                encoding: "UTF-8",
                            },
                        },
                    ),
                ),
                path: "word/numbering.xml",
            },
            // Last, as parts are added to the package, with their content types, while the others are written
            ContentTypes: {
                data: stringifyXmlable(
                    this.formatter.format(file.ContentTypes, {
                        viewWrapper: file.Document,
                        file,
                        stack: [],
                    }),
                    {
                        indent: prettify,
                        declaration: {
                            encoding: "UTF-8",
                        },
                    },
                ),
                path: "[Content_Types].xml",
            },
        };
    }
}
