/**
 * Image locks module.
 *
 * @module
 */

/**
 * What a person can't do to a picture in Word, such as a logo that should stay where it is.
 *
 * Each lock is written as an attribute of the picture's `a:graphicFrameLocks` (`wp:cNvGraphicFramePr`) or `a:picLocks`
 * (`pic:cNvPicPr`), the one Word reads. Word for Mac ignores the other locks DrawingML has, such as `noMove`, so
 * there's no option for them.
 *
 * @example
 * ```typescript
 * new ImageRun({
 *   type: "png",
 *   data: logo,
 *   transformation: { width: 100, height: 100 },
 *   locks: { selection: true },
 * });
 * ```
 */
export type ImageLocksOptions = {
    /**
     * Stops the picture being selected with the mouse, so it can't be dragged, resized, rotated or formatted. It's
     * still deleted with the text around it, and an inline picture can still be selected with the keyboard.
     * `noSelect` on `a:graphicFrameLocks`.
     */
    readonly selection?: boolean;
    /**
     * Locks the picture's sizing handles, so dragging them doesn't resize it. Word's Height and Width boxes still do.
     * `noResize` on `a:graphicFrameLocks`.
     */
    readonly size?: boolean;
    /**
     * Keeps the picture's aspect ratio when it's resized, Word's "Lock aspect ratio" setting. On unless it's `false`.
     * `noChangeAspect` on `a:graphicFrameLocks` and `a:picLocks`.
     */
    readonly aspectRatio?: boolean;
    /** Takes away the picture's rotation handle. `noRot` on `a:picLocks`. */
    readonly rotation?: boolean;
    /** Turns off Word's Crop and Remove Background buttons for the picture. `noCrop` on `a:picLocks`. */
    readonly cropping?: boolean;
};
