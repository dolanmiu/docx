import type { FileChild } from "@file/file-child";
import { elementOf } from "@file/xml-components";

import { Bookmark, type BookmarkEnd, type BookmarkStart } from "./links/bookmark";
import type { ParagraphChild } from "./paragraph";
import type { CommentReference } from "./run/comment-run";
import { TextRun } from "./run/text-run";

type Child = ParagraphChild | FileChild;
type ChildComponent = Child | BookmarkStart | BookmarkEnd;

// A comment reference is run content. Match its element so references from another copy of docx are wrapped too.
const inRunIfNeeded = (child: ChildComponent): ChildComponent =>
    elementOf(child) === "w:commentReference" ? new TextRun({ children: [child as CommentReference] }) : child;

// Expand bookmarks first so references inside them are written the same way as direct children.
export const paragraphChildComponents = (children: readonly Child[]): readonly ChildComponent[] =>
    children.flatMap((child) => (child instanceof Bookmark ? child.writtenAs.map(inRunIfNeeded) : [inRunIfNeeded(child)]));
