/**
 * Footnotes and endnotes for content inserted into an existing document.
 *
 * @module
 */

import { Formatter } from "@export/formatter";
import { EndnoteRefRun } from "@file/endnotes/endnote/run/endnote-ref-run";
import { Endnotes } from "@file/endnotes/endnotes";
import type { NoteContent, NoteReferenceOptions } from "@file/footnotes";
import { FootnoteRefRun } from "@file/footnotes/footnote/run/footnote-ref-run";
import { FootNotes } from "@file/footnotes/footnotes";
import type { RelationshipType } from "@file/relationships/relationship/relationship";
import {
    EndnoteReferenceStyle,
    EndnoteText,
    EndnoteTextChar,
    FootnoteReferenceStyle,
    FootnoteText,
    FootnoteTextChar,
} from "@file/styles/style/default-styles";
import type { IContext, XmlComponent } from "@file/xml-components";
import { uniqueId } from "@util/convenience-functions";
import { pathIn, relationshipsPathOf, relativeTarget, resolveTarget } from "@util/package-paths";
import { type XmlElement as Element, stringifyXmlable } from "@util/xml";

import type { RenumberBookmarks } from "./bookmark-ids";
import type { RenumberDrawings } from "./drawing-ids";
import type { RenumberObjects } from "./embedded-object-ids";
import type { RenumberFitText } from "./fit-text-ids";
import { documentPathOf, relationshipsOf, stylesPathOf } from "./relationship-manager";
import { withoutIds } from "./table-rows";
import type { RenumberTrackedChanges } from "./tracked-change-ids";
import { getFirstLevelElements, toJson } from "./util";
import { removeShapeTypesIn } from "./vml-shape-types";

const formatter = new Formatter();

/**
 * The notes of one kind that patches refer to, by the id their reference runs are given, such as 1 for
 * `new FootnoteReferenceRun(1)`.
 */
export type PatchNotes = Readonly<Record<string, NoteContent>>;

type Note = NoteReferenceOptions;

/**
 * How a kind of note, footnotes or endnotes, is written.
 */
type NoteKind = {
    /** Where the notes' part goes in a document that doesn't have one */
    readonly path: string;
    readonly rootName: string;
    readonly noteName: string;
    readonly referenceName: string;
    readonly contentType: string;
    readonly relationshipType: RelationshipType;
    readonly create: {
        /** The part, with the separator lines Word draws above the notes */
        readonly part: () => XmlComponent;
        /** The run a note starts with, which shows its number, or the mark given in its place */
        readonly mark: (customMark?: string) => XmlComponent;
        /** The styles a docx document has for these notes. A note's number is written in the reference style */
        readonly styles: () => readonly XmlComponent[];
    };
};

const FOOTNOTES: NoteKind = {
    path: "word/footnotes.xml",
    rootName: "w:footnotes",
    noteName: "w:footnote",
    referenceName: "w:footnoteReference",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml",
    relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes",
    create: {
        part: () => new FootNotes(),
        mark: (customMark) => new FootnoteRefRun(customMark),
        styles: () => [new FootnoteText({}), new FootnoteTextChar({}), new FootnoteReferenceStyle({})],
    },
};

const ENDNOTES: NoteKind = {
    path: "word/endnotes.xml",
    rootName: "w:endnotes",
    noteName: "w:endnote",
    referenceName: "w:endnoteReference",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml",
    relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes",
    create: {
        part: () => new Endnotes(),
        mark: (customMark) => new EndnoteRefRun(customMark),
        styles: () => [new EndnoteText({}), new EndnoteTextChar({}), new EndnoteReferenceStyle({})],
    },
};

/**
 * The patcher's helpers for what the notes' content refers to.
 */
export type NotesHelpers = {
    /** A context to format content for a part with, which records the relationships the content adds to the part */
    readonly createContext: (path: string) => IContext;
    readonly addContentTypeOverride: (contentType: string, partName: string) => void;
    /** Records that a part has changed, which saves comparing it with what was read to see that it has */
    readonly markChanged: (path: string) => void;
    readonly renumberBookmarks: RenumberBookmarks;
    readonly renumberTrackedChanges: RenumberTrackedChanges;
    /** Renumbers the tracked changes in a copy of elements that are in the document, such as a repeated row */
    readonly renumberCopiedTrackedChanges: RenumberTrackedChanges;
    /** An id for a new tracked change, which no other has */
    readonly createTrackedChangeId: () => number;
    /** An id for a new comment, which no other has */
    readonly createCommentId: () => number;
    readonly renumberDrawings: RenumberDrawings;
    /** Gives the embedded files in a copy of elements that are in the document, such as a repeated row, ids of their own */
    readonly renumberObjects: RenumberObjects;
    readonly renumberFitText: RenumberFitText;
    /** Gives the lists that the notes' paragraphs are in ids in the document */
    readonly renumberLists: (elements: readonly Element[]) => readonly Element[];
    /** Records the styles that the notes' paragraphs use, so those the document doesn't have are added to it */
    readonly useStyles: (elements: readonly Element[]) => readonly Element[];
};

/**
 * Writes the footnotes and endnotes that the content inserted by patches refers to.
 */
export type NotesPatcher = {
    /**
     * Gives the note that a reference run brings with it, such as `new FootnoteReferenceRun({ children })`, an id
     * among the notes given, which is renumbered as theirs are. A run has the same id each time it is written.
     */
    readonly carry: (kind: "footnotes" | "endnotes", reference: object, note: Note) => number;
    /**
     * Gives each reference to one of the notes, in content that is about to be inserted, a new id that no note of its
     * kind in the document has. Each reference gets a note of its own, so a patch that is inserted twice has two.
     */
    readonly renumber: (elements: readonly Element[]) => readonly Element[];
    /**
     * Gives each reference to a note in a copy of elements that are in the document, such as a repeated row, a new id too,
     * for a copy of its note, as when a row is copied in Word. Word can't open a document with two references to one note.
     */
    readonly copy: (elements: readonly Element[]) => readonly Element[];
    /**
     * Writes a note for each reference that was renumbered. A document without a part for the notes is given one, and
     * the notes' styles are added to the document's own if it doesn't have them.
     */
    readonly write: () => void;
};

/**
 * The element a component is written as, such as a note's paragraph, formatted for the part it goes in.
 */
export const formatElement = (component: XmlComponent, context: IContext): Element =>
    toJson(stringifyXmlable(formatter.format(component, context))).elements![0];

/**
 * The whole number ids (w:id) of the elements with the names given, such as the document's notes and the references to
 * them, in an element and everything in it.
 */
export const findIds = (element: Element, names: readonly string[]): readonly number[] => {
    const id = names.includes(element.name ?? "") ? Number(element.attributes?.["w:id"]) : NaN;
    return [...(Number.isInteger(id) ? [id] : []), ...(element.elements ?? []).flatMap((child) => findIds(child, names))];
};

// A note starts with its number, before the first paragraph's text, as in a Document. It is added to what the
// paragraph is written as, rather than to the Paragraph, so notes given to more than one patchDocument each have one. A
// note that starts with something else, such as a table, has its number in a paragraph of its own before it
const withMark = (content: readonly Element[], mark: Element): readonly Element[] => {
    if (content.length === 0) {
        return content;
    }
    const [first, ...rest] = content;
    if (first.name !== "w:p") {
        return [{ type: "element", name: "w:p", elements: [mark] }, ...content];
    }
    const elements = first.elements ?? [];
    const index = elements[0]?.name === "w:pPr" ? 1 : 0;
    return [{ ...first, elements: [...elements.slice(0, index), mark, ...elements.slice(index)] }, ...rest];
};

const relationshipOfType = (parts: ReadonlyMap<string, Element>, type: string): Element | undefined =>
    relationshipsOf(parts.get(pathIn(relationshipsPathOf(documentPathOf(parts)), parts))).find(
        ({ attributes }) => attributes?.Type === type,
    );

/**
 * What is in the root of one of the document's parts that its body refers to, such as its footnotes, which can be added to.
 * A document without the part has nothing, and what is added to it isn't kept.
 */
export const elementsOfPart = (parts: ReadonlyMap<string, Element>, relationshipType: string, rootName: string): Element[] => {
    const relationship = relationshipOfType(parts, relationshipType);
    const part = relationship && parts.get(pathIn(resolveTarget(documentPathOf(parts), String(relationship.attributes!.Target)), parts));
    return part ? getFirstLevelElements(part, rootName) : [];
};

/**
 * The path of one of the document's parts that its body refers to, such as its footnotes', which is added to the
 * document, with its relationship and its content type, if it has none.
 *
 * @param parts - The document's XML parts, parsed, by their paths
 * @param part - The part's relationship type, content type, where it goes in a document that doesn't have one, and its
 * root element, without content, for a document that doesn't have one
 * @param helpers - The patcher's helpers for the part's relationship and content type
 */
export const findOrAddPart = (
    parts: Map<string, Element>,
    {
        path: defaultPath,
        relationshipType,
        contentType,
        create,
    }: {
        readonly path: string;
        readonly relationshipType: RelationshipType;
        readonly contentType: string;
        readonly create: () => XmlComponent;
    },
    { createContext, addContentTypeOverride }: Pick<NotesHelpers, "createContext" | "addContentTypeOverride">,
): string => {
    const documentPath = documentPathOf(parts);
    const relationship = relationshipOfType(parts, relationshipType);
    const target = relationship ? resolveTarget(documentPath, String(relationship.attributes!.Target)) : defaultPath;
    // Part names are compared without regard to case, so the relationship can name the part with other case than its own
    const path = pathIn(target, parts);

    if (!parts.has(path)) {
        // eslint-disable-next-line functional/immutable-data
        parts.set(path, {
            declaration: { attributes: { version: "1.0", encoding: "UTF-8", standalone: "yes" } },
            elements: [formatElement(create(), createContext(path))],
        });
        addContentTypeOverride(contentType, `/${path}`);
    }
    if (!relationship) {
        createContext(documentPath).viewWrapper.Relationships.addRelationship(
            uniqueId(),
            relationshipType,
            relativeTarget(documentPath, path),
        );
    }
    return path;
};

/** The helpers, with one that makes what is in a copy of a note ready to put in the document */
type NotesPatcherHelpers = NotesHelpers & { readonly prepareCopy: (elements: readonly Element[]) => readonly Element[] };

const patchNotesOfKind = (
    kind: NoteKind,
    notes: PatchNotes,
    parts: Map<string, Element>,
    {
        createContext,
        addContentTypeOverride,
        renumberBookmarks,
        renumberTrackedChanges,
        renumberDrawings,
        renumberObjects,
        renumberFitText,
        renumberLists,
        useStyles,
        prepareCopy,
    }: NotesPatcherHelpers,
): Omit<NotesPatcher, "carry"> & { readonly carry: (reference: object, note: Note) => number } => {
    const givenNotes = new Map(Object.entries(notes).map(([id, note]) => [Number(id), note]));
    // The ids of the notes that reference runs bring with them, by their runs, after the ids of the notes given
    const carriedIds = new Map<object, number>();
    let highestGivenId = [...givenNotes.keys()].filter(Number.isFinite).reduce((highest, id) => Math.max(highest, Math.floor(id)), 0);
    // The note each new id is for, in the order the ids were given
    const noteOfId = new Map<number, Note>();
    // Always the highest id in use, so the one after it is free. The document is only searched for its notes' ids when
    // a patch inserts a reference to one of the given notes
    let highestId: number | undefined;
    const createId = (): number => {
        highestId =
            (highestId ??
                [...parts.values()]
                    .flatMap((part) => findIds(part, [kind.noteName, kind.referenceName]))
                    .reduce((highest, id) => Math.max(highest, id), 0)) + 1;
        return highestId;
    };
    // The id of the document's note that each copy is of, by the copy's id, in the order the ids were given
    const originalIds = new Map<number, number>();
    // The ids of the copies of notes that patches inserted, which are written with those notes
    const copiedPatchNotes = new Set<number>();

    const copy = (element: Element): Element => {
        if (element.name !== kind.referenceName) {
            return element.elements === undefined ? element : { ...element, elements: element.elements.map(copy) };
        }
        const copiedId = Number(element.attributes?.["w:id"]);
        const id = createId();
        // A row that is repeated can have a reference that a patch inserted, when rows are repeated for a field of its own
        const note = noteOfId.get(copiedId);
        if (note) {
            // eslint-disable-next-line functional/immutable-data
            noteOfId.set(id, note);
            // eslint-disable-next-line functional/immutable-data
            copiedPatchNotes.add(id);
        } else {
            // eslint-disable-next-line functional/immutable-data
            originalIds.set(id, originalIds.get(copiedId) ?? copiedId);
        }
        return { ...element, attributes: { ...element.attributes, "w:id": String(id) } };
    };

    const writeCopies = (): void => {
        const notesInDocument = elementsOfPart(parts, kind.relationshipType, kind.rootName);
        const noteWithId = new Map(notesInDocument.map((note) => [Number(note.attributes?.["w:id"]), note]));
        const removeShapeTypes = removeShapeTypesIn({ elements: notesInDocument });
        for (const [id, originalId] of originalIds) {
            const note = noteWithId.get(originalId);
            if (note) {
                // eslint-disable-next-line functional/immutable-data
                notesInDocument.push({
                    ...note,
                    attributes: { ...note.attributes, "w:id": String(id) },
                    elements: [...removeShapeTypes(prepareCopy(withoutIds(note.elements ?? [])))],
                });
            }
        }
    };

    const renumber = (element: Element): Element => {
        const note = element.name === kind.referenceName ? givenNotes.get(Number(element.attributes?.["w:id"])) : undefined;
        if (note === undefined) {
            return element.elements === undefined ? element : { ...element, elements: element.elements.map(renumber) };
        }

        const id = createId();
        // eslint-disable-next-line functional/immutable-data
        noteOfId.set(id, note);
        return { ...element, attributes: { ...element.attributes, "w:id": String(id) } };
    };

    const write = (): void => {
        if (originalIds.size > 0) {
            writeCopies();
        }
        if (noteOfId.size === 0) {
            return;
        }

        const path = findOrAddPart(parts, { ...kind, create: kind.create.part }, { createContext, addContentTypeOverride });
        const context = createContext(path);
        // A note is written once for each reference to it, but formatted once, so its relationships are only added once
        const contentOfNote = new Map(
            [...new Set(noteOfId.values())].map((note) => {
                const mark = formatElement(kind.create.mark(note.customMark), context);
                const content = note.children.map((child) => formatElement(child, context));
                return [note, useStyles(renumberLists(renumberFitText(withMark(content, mark))))];
            }),
        );

        const removeShapeTypes = removeShapeTypesIn(parts.get(path)!);
        // eslint-disable-next-line functional/immutable-data
        getFirstLevelElements(parts.get(path)!, kind.rootName).push(
            ...[...noteOfId].map(([id, note]) => {
                const content = contentOfNote.get(note)!;
                const written = removeShapeTypes(copiedPatchNotes.has(id) ? withoutIds(content) : content);
                return {
                    type: "element",
                    name: kind.noteName,
                    attributes: { "w:id": String(id) },
                    // Each copy of a note gets bookmarks, tracked changes, drawings and embedded files of its own, as they
                    // can't share an id
                    elements: [...renumberBookmarks(renumberTrackedChanges(renumberObjects(renumberDrawings(written))))],
                };
            }),
        );

        const stylesPart = parts.get(stylesPathOf(parts));
        if (stylesPart) {
            const styles = getFirstLevelElements(stylesPart, "w:styles");
            const styleIds = new Set(styles.map((style) => style.attributes?.["w:styleId"]));
            // eslint-disable-next-line functional/immutable-data
            styles.push(
                ...kind.create
                    .styles()
                    .map((style) => formatElement(style, context))
                    .filter((style) => !styleIds.has(style.attributes?.["w:styleId"])),
            );
        }
    };

    const carry = (reference: object, note: Note): number => {
        const existing = carriedIds.get(reference);
        if (existing !== undefined) {
            return existing;
        }
        highestGivenId++;
        // eslint-disable-next-line functional/immutable-data
        givenNotes.set(highestGivenId, note);
        // eslint-disable-next-line functional/immutable-data
        carriedIds.set(reference, highestGivenId);
        return highestGivenId;
    };

    return { renumber: (elements) => elements.map(renumber), copy: (elements) => elements.map(copy), write, carry };
};

/**
 * Creates the writer of the footnotes and endnotes that patches refer to.
 *
 * A patch refers to a note with a reference run, such as `new FootnoteReferenceRun(1)`, whose id is the note's in
 * `footnotes`, or with a run that brings its note with it, such as `new FootnoteReferenceRun({ children })`, which is
 * given an id with `carry` as it is written. Only references to these notes are renumbered, and only the notes that
 * are referred to are written.
 *
 * @param notes - The footnotes and endnotes, by the id the patches' reference runs are given
 * @param parts - The document's XML parts, parsed, by their paths, which the notes are written to
 * @param helpers - The patcher's helpers for what the notes refer to
 */
export const patchNotes = (
    { footnotes = {}, endnotes = {} }: { readonly footnotes?: PatchNotes; readonly endnotes?: PatchNotes },
    parts: Map<string, Element>,
    helpers: NotesPatcherHelpers,
): NotesPatcher => {
    const patchers = {
        footnotes: patchNotesOfKind(FOOTNOTES, footnotes, parts, helpers),
        endnotes: patchNotesOfKind(ENDNOTES, endnotes, parts, helpers),
    };

    return {
        carry: (kind, reference, note) => patchers[kind].carry(reference, note),
        renumber: (elements) => Object.values(patchers).reduce((renumbered, patcher) => patcher.renumber(renumbered), elements),
        copy: (elements) => Object.values(patchers).reduce((copied, patcher) => patcher.copy(copied), elements),
        write: () => {
            for (const patcher of Object.values(patchers)) {
                patcher.write();
            }
        },
    };
};
