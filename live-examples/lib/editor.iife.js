var docxEditor = (function(exports, docx) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0@oxc-project+runtime@0.160.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/toPrimitive.js
	function toPrimitive(t, e) {
		if ("object" != _typeof(t) || !t) return t;
		var r;
		if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
			var i = r.call(t, e || "default");
			if ("object" != _typeof(i)) return i;
			throw new TypeError("@@toPrimitive must return a primitive value.");
		}
		return ("string" === e ? String : Number)(t);
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	// \0@oxc-project+runtime@0.160.0/helpers/esm/objectSpread2.js
	function ownKeys(e, r) {
		var t = Object.keys(e);
		if (Object.getOwnPropertySymbols) {
			var o = Object.getOwnPropertySymbols(e);
			r && (o = o.filter(function(r) {
				return Object.getOwnPropertyDescriptor(e, r).enumerable;
			})), t.push.apply(t, o);
		}
		return t;
	}
	function _objectSpread2(e) {
		for (var r = 1; r < arguments.length; r++) {
			var t = null != arguments[r] ? arguments[r] : {};
			r % 2 ? ownKeys(Object(t), !0).forEach(function(r) {
				_defineProperty(e, r, t[r]);
			}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function(r) {
				Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r));
			});
		}
		return e;
	}
	// src/editor/blocks.ts
	/**
	* What holds paragraphs, tables, rows and cells without being one: a content control, whose content is in its
	* `w:sdtContent`, and custom XML. What is in them is numbered as if they weren't there, as Word shows it.
	*/
	var WRAPPERS = /* @__PURE__ */ new Set([
		"w:sdt",
		"w:sdtContent",
		"w:customXml"
	]);
	/** The elements that hold paragraphs, tables, rows and cells */
	var HOLDERS = /* @__PURE__ */ new Set([
		...WRAPPERS,
		"w:tbl",
		"w:tr",
		"w:tc"
	]);
	/** What is in an element, which has nothing if it is empty, or not there */
	var childrenOf = (element) => {
		var _element$elements;
		return (_element$elements = element === null || element === void 0 ? void 0 : element.elements) !== null && _element$elements !== void 0 ? _element$elements : [];
	};
	var childOf = (element, name) => childrenOf(element).find((child) => child.name === name);
	/** The value (`w:val`) of a child element, such as a paragraph's style, as text */
	var valueOf = (element, name) => {
		var _childOf;
		const value = (_childOf = childOf(element, name)) === null || _childOf === void 0 || (_childOf = _childOf.attributes) === null || _childOf === void 0 ? void 0 : _childOf["w:val"];
		return value === void 0 ? void 0 : String(value);
	};
	/** The child elements with a name, such as a table's rows, through any wrappers, with the content controls each is in */
	var childrenIn = (holder, names, controls) => childrenOf(holder).flatMap((element) => {
		if (names.includes(String(element.name))) return [{
			element,
			controls
		}];
		return WRAPPERS.has(element.name) ? childrenIn(element, names, element.name === "w:sdt" ? [...controls, element] : controls) : [];
	});
	var cellAt = (at, element, controls) => ({
		type: "cell",
		at,
		element,
		controls,
		blocks: blocksIn(element, `${at}.`, controls)
	});
	var rowAt = (at, element, controls) => ({
		type: "row",
		at,
		element,
		controls,
		cells: childrenIn(element, ["w:tc"], controls).map((cell, index) => cellAt(`${at}.c${index + 1}`, cell.element, cell.controls))
	});
	var tableAt = (at, element, controls) => ({
		type: "table",
		at,
		element,
		controls,
		rows: childrenIn(element, ["w:tr"], controls).map((row, index) => rowAt(`${at}.r${index + 1}`, row.element, row.controls))
	});
	/**
	* The paragraphs and tables in the body or a cell, in order.
	*
	* @param holder - The body or the cell
	* @param prefix - What their addresses start with, such as "t1.r2.c1." in a cell
	* @param controls - The content controls the holder is in
	*/
	var blocksIn = (holder, prefix = "", controls = []) => {
		let paragraphs = 0;
		let tables = 0;
		return childrenIn(holder, ["w:p", "w:tbl"], controls).map((block) => block.element.name === "w:p" ? _objectSpread2({
			type: "paragraph",
			at: `${prefix}p${++paragraphs}`
		}, block) : tableAt(`${prefix}t${++tables}`, block.element, block.controls));
	};
	/** Something in the document, and everything with an address in it, in order */
	var withDescendants = (located) => [located, ...partsOf(located).flatMap(withDescendants)];
	var partsOf = (located) => {
		switch (located.type) {
			case "table": return located.rows;
			case "row": return located.cells;
			case "cell": return located.blocks;
			default: return [];
		}
	};
	// src/editor/paragraph-text.ts
	/**
	* The elements in a paragraph that hold runs of its text. A content control holds them in its `w:sdtContent`. Deleted
	* text, in `w:del` or `w:moveFrom`, isn't the paragraph's text, and a text box in a run has paragraphs of its own.
	*/
	var RUN_HOLDERS = /* @__PURE__ */ new Set([
		"w:hyperlink",
		"w:sdt",
		"w:sdtContent",
		"w:ins",
		"w:moveTo",
		"w:smartTag",
		"w:customXml",
		"w:fldSimple",
		"w:dir",
		"w:bdo"
	]);
	var PROPERTIES = /* @__PURE__ */ new Set([
		"w:rPr",
		"w:sdtPr",
		"w:sdtEndPr",
		"w:smartTagPr",
		"w:customXmlPr"
	]);
	var IN_TEXT = /* @__PURE__ */ new Set([
		"w:t",
		"w:lastRenderedPageBreak",
		"w:softHyphen"
	]);
	/** What an element of a run is in the paragraph's text. A page or column break isn't text, so replacing text keeps it */
	var textOf = (element) => {
		switch (element.name) {
			case "w:t": return childrenOf(element).map(({ text, cdata }) => String(text !== null && text !== void 0 ? text : cdata)).join("");
			case "w:tab":
			case "w:ptab": return "	";
			case "w:cr": return "\n";
			case "w:br":
				var _element$attributes;
				return ["page", "column"].includes(String((_element$attributes = element.attributes) === null || _element$attributes === void 0 ? void 0 : _element$attributes["w:type"])) ? "" : "\n";
			case "w:noBreakHyphen": return "‑";
			case "w16se:symEx": {
				var _element$attributes2;
				const code = parseInt(String((_element$attributes2 = element.attributes) === null || _element$attributes2 === void 0 ? void 0 : _element$attributes2["w16se:char"]), 16);
				return code > 0 && code <= 1114111 ? String.fromCodePoint(code) : "";
			}
			case "mc:AlternateContent": return childrenOf(childOf(element, "mc:Choice")).filter(({ name }) => name === "w16se:symEx").map(textOf).join("");
			default: return "";
		}
	};
	/** Which fields are open, the innermost last, and whether each is in its instruction rather than its result, after an element */
	var trackField = (fields, element) => {
		var _element$attributes3;
		if (element.name !== "w:fldChar") return;
		const type = (_element$attributes3 = element.attributes) === null || _element$attributes3 === void 0 ? void 0 : _element$attributes3["w:fldCharType"];
		if (type === "begin") fields.push(true);
		else {
			fields.pop();
			if (type === "separate") fields.push(false);
		}
	};
	/** The runs of the text under a phonetic guide, with the elements from the base to each */
	var baseRunsOf = (ruby) => childrenOf(ruby).filter(({ name }) => name === "w:rubyBase").flatMap((base) => runPathsIn([base]));
	/**
	* The text under a phonetic guide, read with the paragraph's own fields, as a field can start under a guide and end after
	* it. The text has to be the same before the guide is taken off as after, or the cuts made from one would land in the
	* wrong place in the other. The guide, which is in the `w:rt`, only says how to read the text
	*/
	var textOfBase = (ruby, fields) => baseRunsOf(ruby).flatMap((path) => childrenOf(path[path.length - 1])).map((element) => {
		trackField(fields, element);
		return fields.includes(true) ? "" : textOf(element);
	}).join("");
	/** The runs in a paragraph, or in what holds runs in it, with the elements from the paragraph to each */
	var runPathsIn = (path) => childrenOf(path[path.length - 1]).flatMap((element) => {
		if (element.name === "w:r") return [[...path, element]];
		return RUN_HOLDERS.has(element.name) ? runPathsIn([...path, element]) : [];
	});
	/**
	* What is in a paragraph's runs, in order. The text in a field's instruction, such as another field's result, isn't the
	* paragraph's text, as Word shows only a field's result.
	*/
	var piecesOf = (paragraph) => {
		const fields = [];
		let start = 0;
		return runPathsIn([paragraph]).flatMap((path) => childrenOf(path[path.length - 1]).flatMap((element) => {
			if (element.name === "w:rPr") return [];
			trackField(fields, element);
			const text = element.name === "w:ruby" ? textOfBase(element, fields) : fields.includes(true) ? "" : textOf(element);
			const piece = {
				path,
				element,
				start,
				text
			};
			start += text.length;
			return [piece];
		}));
	};
	/** The text of a paragraph, with a tab as "\t" and a line break as "\n" */
	var textOfParagraph = (paragraph) => piecesOf(paragraph).map(({ text }) => text).join("");
	/** Each place a paragraph's text, as {@link textOfParagraph} gives it, has some text, in order, without overlaps */
	var rangesOf = (text, find) => {
		const ranges = [];
		for (let start = text.indexOf(find); start !== -1; start = text.indexOf(find, start + find.length)) ranges.push({
			start,
			end: start + find.length
		});
		return ranges;
	};
	var textElement = (text, attributes = {}) => ({
		type: "element",
		name: "w:t",
		attributes: _objectSpread2(_objectSpread2({}, attributes), {}, { "xml:space": "preserve" }),
		elements: [{
			type: "text",
			text
		}]
	});
	/**
	* Text as a run has it: with its tabs and line breaks as elements between its text. The line endings are those a `TextRun`
	* writes a break for. One is \v, Word's character for a manual line break, which would be dropped, as XML can't have it
	*/
	var textElements = (text) => text.split(/(\t|\r\n|[\r\n\v])/).filter((part) => part !== "").map((part) => {
		if (part === "	") return {
			type: "element",
			name: "w:tab"
		};
		return /^[\r\n\v]/.test(part) ? {
			type: "element",
			name: "w:br"
		} : textElement(part);
	});
	var replaceIn = (holder, element, replacements) => {
		holder.elements = holder.elements.flatMap((child) => child === element ? replacements : [child]);
	};
	var runOf = ({ path }) => path[path.length - 1];
	/**
	* Takes the phonetic guides off the text under them that `isCut` says something is done to, from where it starts to where
	* it ends. The runs under a guide, which are formatted as they were, and whatever else is in the base, such as a footnote's
	* reference, take the place of the run that had the guide. Without the guide, which says how to read all of its text,
	* the text can be cut like any other. The base's own formatting is used, as the run with the guide only holds the guide.
	*/
	var unwrapRubies = (paragraph, isCut) => {
		const guided = piecesOf(paragraph).filter(({ element, start, text }) => element.name === "w:ruby" && text !== "" && isCut(start, start + text.length));
		const guidedIn = /* @__PURE__ */ new Map();
		for (const piece of guided) {
			var _guidedIn$get;
			const pieces = (_guidedIn$get = guidedIn.get(runOf(piece))) !== null && _guidedIn$get !== void 0 ? _guidedIn$get : [];
			pieces.push(piece);
			guidedIn.set(runOf(piece), pieces);
		}
		const replacements = /* @__PURE__ */ new Map();
		for (const [run, pieces] of guidedIn) {
			var _replacements$get;
			const content = childrenOf(run);
			const properties = content.filter(({ name }) => name === "w:rPr");
			const runWith = (elements) => elements.length > 0 ? [_objectSpread2(_objectSpread2({}, run), {}, { elements: [...properties, ...elements] })] : [];
			const baseOf = (ruby) => childrenOf(ruby).filter(({ name }) => name === "w:rubyBase").flatMap(childrenOf).map((element) => element.name === "w:r" && !childrenOf(element).some(({ name }) => name === "w:rPr") ? _objectSpread2(_objectSpread2({}, element), {}, { elements: [...properties, ...childrenOf(element)] }) : element);
			const unwrapped = new Set(pieces.map(({ element }) => element));
			const parts = [];
			let around = [];
			for (const element of content) if (unwrapped.has(element)) {
				parts.push(...runWith(around), ...baseOf(element));
				around = [];
			} else if (element.name !== "w:rPr") around.push(element);
			parts.push(...runWith(around));
			const holder = pieces[0].path[pieces[0].path.length - 2];
			const inHolder = (_replacements$get = replacements.get(holder)) !== null && _replacements$get !== void 0 ? _replacements$get : /* @__PURE__ */ new Map();
			replacements.set(holder, inHolder.set(run, parts));
		}
		for (const [holder, inHolder] of replacements) holder.elements = holder.elements.flatMap((child) => {
			var _inHolder$get;
			return (_inHolder$get = inHolder.get(child)) !== null && _inHolder$get !== void 0 ? _inHolder$get : [child];
		});
	};
	/**
	* Splits a paragraph's runs, in what holds them. Each piece of a run is formatted as the run was, and the run itself
	* stays, as the first of them. What isn't text, such as a picture, is left on the other side of a cut from the character.
	* Text that is cut under a phonetic guide loses the guide, which says how to read all of it.
	*/
	var splitRuns = (paragraph, { before, after }) => {
		unwrapRubies(paragraph, (start, end) => {
			for (let at = start + 1; at < end; at++) if (before.has(at) || after.has(at - 1)) return true;
			return false;
		});
		const contentOfRuns = /* @__PURE__ */ new Map();
		for (const { path, element, start, text } of piecesOf(paragraph)) {
			var _contentOfRuns$get;
			const parts = (_contentOfRuns$get = contentOfRuns.get(path)) !== null && _contentOfRuns$get !== void 0 ? _contentOfRuns$get : [[]];
			contentOfRuns.set(path, parts);
			let from = 0;
			for (let offset = 0; offset <= text.length; offset++) {
				const isCut = offset < text.length && before.has(start + offset) || offset > 0 && after.has(start + offset - 1);
				if (offset === text.length || isCut && offset > from) {
					const isWhole = from === 0 && offset === text.length;
					parts[parts.length - 1].push(isWhole ? element : textElement(text.slice(from, offset), element.attributes));
					from = offset;
				}
				if (isCut) parts.push([]);
			}
		}
		for (const [path, parts] of contentOfRuns) {
			const contents = parts.filter((content) => content.length > 0);
			if (contents.length > 1) {
				const run = path[path.length - 1];
				const properties = childrenOf(run).filter(({ name }) => name === "w:rPr");
				const [first, ...others] = contents.map((content) => [...properties, ...content]);
				run.elements = first;
				replaceIn(path[path.length - 2], run, [run, ...others.map((elements) => _objectSpread2(_objectSpread2({}, run), {}, { elements }))]);
			}
		}
	};
	/**
	* Splits the runs that stretches of a paragraph's text start and end in, so each stretch is in runs of its own. All of
	* them are split at once, as a paragraph can have the same text thousands of times.
	*
	* @returns What is in the runs of each stretch, in order. A stretch has at least one character, so there is always something
	*/
	var isolate = (paragraph, ranges) => {
		splitRuns(paragraph, {
			before: new Set(ranges.map(({ start }) => start)),
			after: new Set(ranges.map(({ end }) => end - 1))
		});
		const pieces = piecesOf(paragraph);
		const firstInRun = new Map([...pieces].reverse().map((piece, index) => [runOf(piece), pieces.length - 1 - index]));
		const lastInRun = new Map(pieces.map((piece, index) => [runOf(piece), index]));
		const texts = pieces.filter(({ text }) => text !== "");
		const runAt = new Map(texts.map((piece) => [piece.start, runOf(piece)]));
		const runBefore = new Map(texts.map((piece) => [piece.start + piece.text.length, runOf(piece)]));
		return ranges.map(({ start, end }) => pieces.slice(firstInRun.get(runAt.get(start)), lastInRun.get(runBefore.get(end)) + 1));
	};
	/** The pieces of the fields that start and end among the pieces given, which go with the text around them */
	var wholeFieldsIn = (pieces) => {
		const begins = [];
		const inFields = /* @__PURE__ */ new Set();
		pieces.forEach(({ element }, index) => {
			var _element$attributes4;
			const type = element.name === "w:fldChar" ? (_element$attributes4 = element.attributes) === null || _element$attributes4 === void 0 ? void 0 : _element$attributes4["w:fldCharType"] : void 0;
			if (type === "begin") begins.push(index);
			else if (type === "end") {
				const begin = begins.pop();
				if (begin !== void 0) pieces.slice(begin, index + 1).forEach((piece) => inFields.add(piece.element));
			}
		});
		return inFields;
	};
	/**
	* Removes the text of the pieces given, and the runs and what held them that have nothing left. What isn't text, such as
	* a picture or a footnote's reference, stays. So does a content control that all of the text was in, as a form's field
	* does when it is cleared.
	*/
	var removeText = (pieces) => {
		const inFields = wholeFieldsIn(pieces);
		const removed = new Set(pieces.filter(({ element, text }) => text !== "" || IN_TEXT.has(element.name) || inFields.has(element)).map(({ element }) => element));
		const paths = new Set(pieces.map(({ path }) => path));
		const isAround = (element) => [...paths].every((path) => path.includes(element));
		for (const path of paths) {
			const run = path[path.length - 1];
			run.elements = run.elements.filter((element) => !removed.has(element));
			for (let depth = path.length - 1; depth > 0; depth--) {
				const element = path[depth];
				if (childrenOf(element).some(({ name }) => !PROPERTIES.has(name))) break;
				if (element.name === "w:sdtContent" && isAround(element)) {
					element.elements = [{
						type: "element",
						name: "w:r"
					}];
					break;
				}
				replaceIn(path[depth - 1], element, []);
			}
		}
	};
	var isShowingPlaceholder = (control) => childOf(childOf(control, "w:sdtPr"), "w:showingPlcHdr") !== void 0;
	/** Whether an element is a plain text content control, which Word only opens with text in it */
	var isPlainTextControl = (element) => element.name === "w:sdt" && childOf(childOf(element, "w:sdtPr"), "w:text") !== void 0;
	/**
	* Makes content controls show what they hold as their own, once it has been changed. They no longer show their
	* placeholder, and those bound to custom XML or a document property no longer are, as Word fills those in from their
	* data when it opens the document, which would undo the change.
	*/
	var releaseControls = (controls) => {
		for (const control of controls) {
			const properties = childOf(control, "w:sdtPr");
			if (properties) properties.elements = childrenOf(properties).filter(({ name }) => !/^(w:showingPlcHdr|w\d*:dataBinding)$/.test(String(name)));
		}
	};
	var TRACKED_FORMATTING = /* @__PURE__ */ new Set([
		"w:ins",
		"w:del",
		"w:moveFrom",
		"w:moveTo",
		"w:rPrChange"
	]);
	/** The formatting of a run or of a paragraph's mark, for a new run, without what tracks changes to it */
	var formattingFrom = (properties) => {
		const elements = childrenOf(properties).filter(({ name }) => !TRACKED_FORMATTING.has(name));
		return elements.length > 0 ? [{
			type: "element",
			name: "w:rPr",
			elements
		}] : [];
	};
	/**
	* Leaves the words that the text found and its replacement start and end with as they are, so they keep their
	* formatting, and only the words that differ are changed.
	*/
	var withoutSharedWords = (find, replacement) => {
		const from = find.split(/(\s+)/);
		const to = replacement.split(/(\s+)/);
		const shortest = Math.min(from.length, to.length);
		let first = 0;
		while (first < shortest && from[first] === to[first]) first++;
		let last = 0;
		while (last < shortest - first && from[from.length - 1 - last] === to[to.length - 1 - last]) last++;
		return {
			start: from.slice(0, first).join("").length,
			end: from.slice(0, from.length - last).join("").length,
			text: to.slice(first, to.length - last).join("")
		};
	};
	/**
	* Replaces each place a paragraph has some text. The new text goes where the text starts, in what holds the run there,
	* such as a link, and is formatted as that run is.
	*
	* @param ranges - Where the text is, as {@link rangesOf} gives it, or all of the paragraph's text
	* @param controls - The content controls the paragraph is in
	*/
	var replaceText = (paragraph, ranges, replacement, controls) => {
		const [{ start, end }] = ranges;
		const difference = withoutSharedWords(textOfParagraph(paragraph).slice(start, end), replacement);
		const newRun = (properties, controlsAround) => {
			const placeholder = [...controlsAround].reverse().find(isShowingPlaceholder);
			const formatting = formattingFrom(placeholder ? childOf(childOf(placeholder, "w:sdtPr"), "w:rPr") : properties);
			const content = textElements(difference.text);
			return content.length > 0 ? [{
				type: "element",
				name: "w:r",
				elements: [...formatting, ...content]
			}] : [];
		};
		if (start === end) {
			const added = newRun(childOf(childOf(paragraph, "w:pPr"), "w:rPr"), controls);
			paragraph.elements = [...childrenOf(paragraph), ...added];
			releaseControls(added.length > 0 ? controls : []);
			return;
		}
		const changedControls = /* @__PURE__ */ new Set();
		const put = ({ path }, side) => {
			const run = path[path.length - 1];
			const controlsAround = [...controls, ...path.filter(({ name }) => name === "w:sdt")];
			const added = newRun(childOf(run, "w:rPr"), controlsAround);
			replaceIn(path[path.length - 2], run, side === "before" ? [...added, run] : [run, ...added]);
			controlsAround.forEach((control) => changedControls.add(control));
		};
		if (difference.start < difference.end) {
			const changed = ranges.map((range) => ({
				start: range.start + difference.start,
				end: range.start + difference.end
			}));
			unwrapRubies(paragraph, (from, to) => changed.some((range) => range.start < to && range.end > from));
			for (const pieces of isolate(paragraph, changed)) {
				put(pieces[0], "before");
				pieces.forEach(({ path }) => path.forEach((element) => changedControls.add(element)));
				removeText(pieces);
			}
		} else if (difference.text !== "") {
			const [side, index] = difference.start > 0 ? ["after", difference.start - 1] : ["before", 0];
			const cuts = new Set(ranges.map((range) => range.start + index));
			const none = /* @__PURE__ */ new Set();
			splitRuns(paragraph, side === "after" ? {
				before: none,
				after: cuts
			} : {
				before: cuts,
				after: none
			});
			piecesOf(paragraph).filter((piece) => piece.text !== "" && cuts.has(side === "after" ? piece.start + piece.text.length - 1 : piece.start)).forEach((piece) => put(piece, side));
		}
		releaseControls([...changedControls]);
	};
	/**
	* Puts elements before and after stretches of a paragraph's text, such as the marks of the comments on them. Word only
	* opens a plain text content control with text in it, so text in one has them before and after the whole control. Text
	* under a phonetic guide has them before and after all of the text under it, which keeps the guide.
	*/
	var surroundText = (paragraph, places) => {
		const put = ({ path }, around) => {
			const control = path.findIndex(isPlainTextControl);
			const depth = control === -1 ? path.length - 1 : control;
			replaceIn(path[depth - 1], path[depth], around(path[depth]));
		};
		const guided = piecesOf(paragraph).filter(({ element }) => element.name === "w:ruby").map(({ start, text }) => ({
			start,
			end: start + text.length
		}));
		const stretches = isolate(paragraph, places.map(({ range }) => {
			const around = guided.filter(({ start, end }) => start < range.end && end > range.start);
			return {
				start: Math.min(range.start, ...around.map(({ start }) => start)),
				end: Math.max(range.end, ...around.map(({ end }) => end))
			};
		}));
		places.forEach(({ before, after }, index) => {
			const pieces = stretches[index];
			put(pieces[0], (element) => [...before, element]);
			put(pieces[pieces.length - 1], (element) => [element, ...after]);
		});
	};
	// src/editor/structure.ts
	var BLOCKS = /* @__PURE__ */ new Set(["w:p", "w:tbl"]);
	var RANGE_END = /^(w:\w+)(Start|End)$/;
	/** What identifies an end of a range: the kind of range, its id and which end it is */
	var rangeKeyOf = ({ name, attributes }, isOther = false) => {
		var _RANGE_END$exec;
		const [, kind, end] = (_RANGE_END$exec = RANGE_END.exec(String(name))) !== null && _RANGE_END$exec !== void 0 ? _RANGE_END$exec : [];
		return kind && `${kind} ${attributes === null || attributes === void 0 ? void 0 : attributes["w:id"]} ${end === "Start" === isOther ? "End" : "Start"}`;
	};
	var COMMENT_END = "comment end";
	var partsOfCommentEnd = (element) => element.name === COMMENT_END ? childrenOf(element) : [element];
	/**
	* The ends of the ranges that are removed whole, by their keys: those that have both ends in what is removed, and no
	* paragraph left between them.
	*/
	var removedRangesIn = (body, removed) => {
		const keys = /* @__PURE__ */ new Set();
		const leftBefore = /* @__PURE__ */ new Map();
		let left = 0;
		const visit = (element, isRemoved) => {
			if (element.name === "w:p" && !isRemoved) {
				left++;
				return;
			}
			const key = isRemoved ? rangeKeyOf(element) : void 0;
			if (key) {
				const other = rangeKeyOf(element, true);
				if (leftBefore.get(other) === left) keys.add(key).add(other);
				leftBefore.set(key, left);
			}
			childrenOf(element).forEach((child) => visit(child, isRemoved || removed.has(child)));
		};
		visit(body, false);
		return keys;
	};
	var flatten = (element) => [element, ...childrenOf(element).flatMap(flatten)];
	/** The section a paragraph ends, which has its properties in the paragraph's (`w:sectPr`) */
	var sectionPropertiesOf = (element) => childOf(childOf(element, "w:pPr"), "w:sectPr");
	/** Whether a paragraph has nothing but the end of a section, so there is nothing to remove from it */
	var isOnlySectionBreak = (paragraph) => sectionPropertiesOf(paragraph) !== void 0 && childrenOf(paragraph).every(({ name }) => name === "w:pPr" || RANGE_END.test(String(name)));
	/**
	* The first field that would be left in part by removing blocks. A field, such as a table of contents, can go on over many
	* paragraphs. Word can't read one without its end, and takes its result for instructions without what separates the two.
	* The paragraphs between those only have some of its result, such as an entry of the table, so they can be removed.
	*/
	var findFieldLeftInPart = (paragraphs, isRemoved) => {
		const open = [];
		for (const paragraph of paragraphs) for (const { name, attributes } of flatten(paragraph.element)) {
			const type = name === "w:fldChar" ? attributes === null || attributes === void 0 ? void 0 : attributes["w:fldCharType"] : void 0;
			if (type === "begin") open.push({
				begin: paragraph,
				separator: paragraph
			});
			else if (type !== void 0) {
				const field = open.pop();
				if (field && type === "separate") open.push(_objectSpread2(_objectSpread2({}, field), {}, { separator: paragraph }));
				else if (field && [field.separator, paragraph].some((other) => isRemoved(other) !== isRemoved(field.begin))) return _objectSpread2(_objectSpread2({}, field), {}, { end: paragraph });
			}
		}
	};
	/** How many columns of the table's grid a cell is across */
	var columnSpanOf = (cell) => {
		var _valueOf;
		return Number((_valueOf = valueOf(childOf(cell.element, "w:tcPr"), "w:gridSpan")) !== null && _valueOf !== void 0 ? _valueOf : 1);
	};
	/** The cells of a row, by the column of the table's grid each starts in */
	var cellsByColumn = ({ element: row, cells }) => {
		var _valueOf2;
		let column = Number((_valueOf2 = valueOf(childOf(row, "w:trPr"), "w:gridBefore")) !== null && _valueOf2 !== void 0 ? _valueOf2 : 0);
		return new Map(cells.map((cell) => {
			const start = column;
			column += columnSpanOf(cell);
			return [start, cell];
		}));
	};
	/** How a cell is merged down: the first of the cells merged ("restart"), one below it ("continue"), or not at all */
	var mergeOf = (cell) => {
		var _merge$attributes;
		const merge = childOf(childOf(cell === null || cell === void 0 ? void 0 : cell.element, "w:tcPr"), "w:vMerge");
		return merge && (((_merge$attributes = merge.attributes) === null || _merge$attributes === void 0 ? void 0 : _merge$attributes["w:val"]) === "restart" ? "restart" : "continue");
	};
	/**
	* Starts each merged cell whose first row is removed in the first of its rows that isn't, as a cell that goes on from no
	* other is merged with whatever is above it.
	*/
	var restartMerges = ({ rows }, removed) => {
		rows.reduce((columns, row) => {
			const continued = [...cellsByColumn(row)].filter(([column, cell]) => columns.has(column) && mergeOf(cell) === "continue");
			if (removed.has(row.element)) {
				const started = [...cellsByColumn(row)].filter(([, cell]) => mergeOf(cell) === "restart");
				return new Set([...continued, ...started].map(([column]) => column));
			}
			continued.forEach(([, cell]) => {
				childOf(childOf(cell.element, "w:tcPr"), "w:vMerge").attributes = { "w:val": "restart" };
			});
			return /* @__PURE__ */ new Set();
		}, /* @__PURE__ */ new Set());
	};
	/**
	* The first cell that is merged down past a place between two rows, and that rows inserted there would cut in two, as they
	* have no cell that goes on from it across the same columns. Rows that are removed have nothing to cut.
	*
	* @param index - How many of the rows are above the place
	* @param inserted - The rows (`w:tr`) to insert, as docx writes them
	*/
	var findCellCutBy = (rows, index, inserted, isRemoved) => {
		const insertedCells = inserted.map((element) => cellsByColumn({
			element,
			cells: childrenOf(element).filter(({ name }) => name === "w:tc").map((cell) => ({ element: cell }))
		}));
		const cellAt = (row, column) => cellsByColumn(row).get(column);
		/** The first cell of a merge that is left, from the row above the place up. A merge can go on over thousands of rows */
		const firstLeft = (column) => {
			let first;
			for (let at = index - 1, merge = "continue"; at >= 0 && merge === "continue"; at--) {
				const cell = cellAt(rows[at], column);
				merge = mergeOf(cell);
				first = merge && !isRemoved(rows[at]) ? cell : first;
			}
			return first;
		};
		/** Whether a merge goes on in a row that is left, from the row below the place down */
		const isLeftBelow = (column) => {
			let at = index;
			while (at < rows.length && isRemoved(rows[at]) && mergeOf(cellAt(rows[at], column)) === "continue") at++;
			return at < rows.length && mergeOf(cellAt(rows[at], column)) === "continue";
		};
		return (index > 0 ? [...cellsByColumn(rows[index - 1])] : []).flatMap(([column, above]) => {
			const columnSpan = columnSpanOf(above);
			const goesOn = (cell) => cell !== void 0 && mergeOf(cell) === "continue" && columnSpanOf(cell) === columnSpan;
			const first = isLeftBelow(column) && !insertedCells.every((cells) => goesOn(cells.get(column))) ? firstLeft(column) : void 0;
			return first ? [{
				at: first.at,
				columnSpan
			}] : [];
		})[0];
	};
	/** Whether something in what holds blocks is one, or holds some, rather than its properties or an end of a range */
	var isContent = ({ name }) => BLOCKS.has(name) || HOLDERS.has(name);
	/** Whether the last block in a cell is a paragraph, which can be in a content control */
	var endsWithParagraph = (holder) => {
		const content = childrenOf(holder).filter(isContent);
		const last = content[content.length - 1];
		return last !== void 0 && (last.name === "w:p" || last.name !== "w:tbl" && endsWithParagraph(last));
	};
	/**
	* The last paragraph in some content that a comment can end in, or the start of the comment if that comes after it. The
	* paragraph can be in a table or a content control, but not in a plain text control, as Word can't open one with the end
	* of a comment in it.
	*/
	var lastPlaceIn = (elements, commentStart) => {
		for (const element of [...elements].reverse()) {
			const isPlace = element.name === "w:p" || rangeKeyOf(element) === commentStart;
			const isOpen = HOLDERS.has(element.name) && !isPlainTextControl(element);
			const place = isPlace ? element : isOpen ? lastPlaceIn(childrenOf(element), commentStart) : void 0;
			if (place) return place;
		}
	};
	/**
	* Makes changes to the structure of a document's body, in place.
	*
	* - An end of a range that isn't removed whole, such as a bookmark's, stays where it was. The end of a comment goes at
	*   the end of the paragraph before, which can be a table's last
	* - A paragraph that ends a section is emptied rather than removed, so the pages before it keep their size and margins
	* - A table without rows, and a content control without content, are removed
	* - A cell always ends with a paragraph, as Word can't open one that doesn't
	*/
	var changeStructure = (body, located, { before, after, removed }) => {
		const removedRanges = removedRangesIn(body, removed);
		located.forEach((block) => {
			if (block.type === "table") restartMerges(block, removed);
		});
		/**
		* What stays of an element that is removed: the ends of ranges that aren't removed whole. A comment's reference comes
		* after the end of its range, and the two are kept together until there is a paragraph to put them in.
		*/
		const leftOf = (element) => {
			const elements = flatten(element);
			/** A run with the reference to a comment, without anything else its run has, such as text */
			const referenceTo = (id) => {
				const isReference = ({ name, attributes }) => name === "w:commentReference" && (attributes === null || attributes === void 0 ? void 0 : attributes["w:id"]) === id;
				const run = elements.find((child) => child.name === "w:r" && childrenOf(child).some(isReference));
				return run && _objectSpread2(_objectSpread2({}, run), {}, { elements: childrenOf(run).filter((child) => child.name === "w:rPr" || isReference(child)) });
			};
			const left = elements.filter((child) => {
				const key = rangeKeyOf(child);
				return key !== void 0 && !removedRanges.has(key);
			}).map((end) => {
				var _end$attributes;
				const reference = end.name === "w:commentRangeEnd" ? referenceTo((_end$attributes = end.attributes) === null || _end$attributes === void 0 ? void 0 : _end$attributes["w:id"]) : void 0;
				return reference ? {
					name: COMMENT_END,
					elements: [end, reference]
				} : end;
			});
			const sectionProperties = sectionPropertiesOf(element);
			return sectionProperties ? [{
				type: "element",
				name: "w:p",
				elements: [{
					type: "element",
					name: "w:pPr",
					elements: [sectionProperties]
				}, ...left.flatMap(partsOfCommentEnd)]
			}] : left;
		};
		/**
		* Puts the ends of comments in the paragraphs before them, as a comment's reference can only be in a paragraph. One
		* with no paragraph before it in what holds it, such as a cell, stays as it is, to go in one before that. If the
		* comment starts after that paragraph, nothing it was on is left. Only the end of its range is kept, as without its
		* reference Word leaves out the comment.
		*/
		const withCommentEnds = (elements) => elements.flatMap((element, index) => {
			const [end] = partsOfCommentEnd(element);
			const place = end === element ? void 0 : lastPlaceIn(elements.slice(0, index), rangeKeyOf(end, true));
			if (!place) return [element];
			if (place.name !== "w:p") return [end];
			place.elements = [...childrenOf(place), ...childrenOf(element)];
			return [];
		});
		const change = (element) => {
			var _before$get, _after$get;
			return [
				...(_before$get = before.get(element)) !== null && _before$get !== void 0 ? _before$get : [],
				...removed.has(element) ? leftOf(element) : HOLDERS.has(element.name) ? changeHolder(element) : [element],
				...(_after$get = after.get(element)) !== null && _after$get !== void 0 ? _after$get : []
			];
		};
		const changedHolders = /* @__PURE__ */ new Set();
		const changeHolder = (holder) => {
			const original = childrenOf(holder);
			const changed = original.flatMap(change);
			const isSame = (element, index) => element === original[index] && !changedHolders.has(element);
			if (changed.length === original.length && changed.every(isSame)) return [holder];
			changedHolders.add(holder);
			const elements = withCommentEnds(changed);
			const commentEnds = elements.filter(({ name }) => name === COMMENT_END);
			holder.elements = elements.filter(({ name }) => name !== COMMENT_END);
			if (holder.name === "w:tc") {
				if (!endsWithParagraph(holder)) {
					const properties = childOf([...original].reverse().find(({ name }) => name === "w:p"), "w:pPr");
					holder.elements.push({
						type: "element",
						name: "w:p",
						elements: properties ? [properties] : []
					});
				}
				return [...commentEnds, holder];
			}
			const left = holder.elements.some(isContent) ? [holder] : holder.elements.filter(({ name }) => RANGE_END.test(String(name)));
			return [...commentEnds, ...left];
		};
		body.elements = withCommentEnds(childrenOf(body).flatMap(change)).map((element) => partsOfCommentEnd(element)[0]);
	};
	// \0@oxc-project+runtime@0.160.0/helpers/esm/asyncToGenerator.js
	function asyncGeneratorStep(n, t, e, r, o, a, c) {
		try {
			var i = n[a](c), u = i.value;
		} catch (n) {
			e(n);
			return;
		}
		i.done ? t(u) : Promise.resolve(u).then(r, o);
	}
	function _asyncToGenerator(n) {
		return function() {
			var t = this, e = arguments;
			return new Promise(function(r, o) {
				var a = n.apply(t, e);
				function _next(n) {
					asyncGeneratorStep(a, r, o, _next, _throw, "next", n);
				}
				function _throw(n) {
					asyncGeneratorStep(a, r, o, _next, _throw, "throw", n);
				}
				_next(void 0);
			});
		};
	}
	// src/editor/edit-document.ts
	/**
	* Edits an existing document, by the addresses that `readDocument` gives its paragraphs and tables.
	*
	* @module
	*/
	/** Adds elements to those that go at an element, after any that are there */
	var addAt = (elements, at, added) => {
		var _elements$get;
		elements.set(at, [...(_elements$get = elements.get(at)) !== null && _elements$get !== void 0 ? _elements$get : [], ...added]);
	};
	var quote = (text) => JSON.stringify(text.length > 200 ? `${text.slice(0, 200)}…` : text);
	var isParagraph = (located) => located.type === "paragraph";
	/** The marks of a comment, which go before and after what it is on */
	var commentMarks = (id) => {
		const mark = (name) => ({
			type: "element",
			name,
			attributes: { "w:id": String(id) }
		});
		return {
			start: [mark("w:commentRangeStart")],
			end: [mark("w:commentRangeEnd"), {
				type: "element",
				name: "w:r",
				elements: [mark("w:commentReference")]
			}]
		};
	};
	/** Whether content is a row, which has cells. One from another copy of docx isn't an instance of this one's `TableRow` */
	var isTableRow = (child) => "cells" in child;
	/** A copy of a row with the same cells, as a table adds the cells below one merged down several rows to the rows it is given */
	var copyOf = (row) => Object.assign(Object.create(Object.getPrototypeOf(row)), row, { root: [...row["root"]] });
	/**
	* Makes the edits to a document's body, in place.
	*/
	var makeEdits = ({ body, format, addComment }, edits) => {
		const located = blocksIn(body).flatMap(withDescendants);
		const locatedAt = new Map(located.map((block) => [block.at, block]));
		const paragraphs = located.filter(isParagraph);
		const fail = (index, message) => /* @__PURE__ */ new Error(`edits[${index}] (${edits[index].type}): ${message}`);
		const find = (index, at) => {
			const found = locatedAt.get(at);
			if (!found) throw fail(index, `the document has nothing at ${quote(at)}. Its addresses change when it is edited, so read it again`);
			return found;
		};
		const removals = /* @__PURE__ */ new Map();
		edits.forEach((edit, index) => {
			if (edit.type !== "remove") return;
			const { at, type, element } = find(index, edit.at);
			if (type === "cell") throw fail(index, `${at} is a cell, which its row can't be without. Remove what is in it, or the row`);
			if (type === "paragraph" && isOnlySectionBreak(element)) throw fail(index, `${at} has nothing in it but the end of a section, which keeps the size and margins of the pages before it`);
			removals.set(at, index);
		});
		/** The edit that removes something, or what it is in, such as a paragraph's table */
		const removalOf = (at) => {
			const parts = at.split(".");
			return parts.map((_, index) => removals.get(parts.slice(0, index + 1).join("."))).find((removal) => removal !== void 0);
		};
		const field = findFieldLeftInPart(paragraphs, ({ at }) => removalOf(at) !== void 0);
		if (field) {
			const { begin, separator, end } = field;
			const result = separator === begin || separator === end ? "" : `, has its result from ${separator.at}`;
			throw fail([
				begin,
				separator,
				end
			].map(({ at }) => removalOf(at)).find((removal) => removal !== void 0), `a field, such as a table of contents, starts in ${begin.at}${result} and ends in ${end.at}, so they can only be removed together`);
		}
		const isLeft = ({ at }) => removalOf(at) === void 0;
		const paragraphsLeft = paragraphs.filter(isLeft);
		const texts = /* @__PURE__ */ new Map();
		const textAt = ({ element }) => {
			var _texts$get;
			const text = (_texts$get = texts.get(element)) !== null && _texts$get !== void 0 ? _texts$get : textOfParagraph(element);
			texts.set(element, text);
			return text;
		};
		/** The paragraphs that an edit is made in, which none of the edits remove */
		const paragraphsAt = (index, at) => {
			const scope = at === void 0 ? void 0 : find(index, at);
			const removal = scope && removalOf(scope.at);
			if (removal !== void 0) throw fail(index, `edits[${removal}] removes ${at}`);
			const left = scope ? withDescendants(scope).filter(isParagraph).filter(isLeft) : paragraphsLeft;
			if (left.length === 0) throw fail(index, `the other edits remove all of ${at !== null && at !== void 0 ? at : "the document's paragraphs"}`);
			return left;
		};
		/** Each place the paragraphs have some text, which the document has to have somewhere */
		const placesOf = (index, text, at) => {
			if (text === "") throw fail(index, "find is empty. Give the text to find, or leave find out for all of the text at the address");
			const scope = paragraphsAt(index, at);
			const places = scope.map((paragraph) => ({
				paragraph,
				ranges: rangesOf(textAt(paragraph), text)
			})).filter(({ ranges }) => ranges.length > 0);
			if (places.length === 0) {
				const what = at !== void 0 && scope.length === 1 ? `. Its text is ${quote(textOfParagraph(scope[0].element))}` : "";
				throw fail(index, `${at === void 0 ? "no paragraph has" : `${at} doesn't have`} the text ${quote(text)}${what}`);
			}
			return places;
		};
		const before = /* @__PURE__ */ new Map();
		const after = /* @__PURE__ */ new Map();
		const makeReplacement = (index, { at, find: text, replacement }) => {
			if (text !== void 0) {
				placesOf(index, text, at).forEach(({ paragraph, ranges }) => {
					replaceText(paragraph.element, ranges, replacement, paragraph.controls);
					texts.delete(paragraph.element);
				});
				return;
			}
			const [whole] = at === void 0 ? [] : paragraphsAt(index, at);
			if (at === void 0 || (whole === null || whole === void 0 ? void 0 : whole.at) !== at) throw fail(index, "without find, at has to be the address of a paragraph, whose text is all replaced");
			replaceText(whole.element, [{
				start: 0,
				end: textOfParagraph(whole.element).length
			}], replacement, whole.controls);
			texts.delete(whole.element);
		};
		const formatFor = (index, children) => {
			try {
				return format(children);
			} catch (error) {
				throw fail(index, error.message);
			}
		};
		const makeInsertion = (index, { type, at, children }) => {
			const place = find(index, at);
			const removal = at.includes(".") ? removalOf(at.slice(0, at.lastIndexOf("."))) : void 0;
			if (removal !== void 0) throw fail(index, `edits[${removal}] removes what ${at} is in`);
			if (place.type === "cell") throw fail(index, `${at} is a cell. Give the address of one of the paragraphs or tables in it, such as ${at}.p1`);
			const isRow = place.type === "row";
			const rows = children.filter(isTableRow);
			const others = children.filter((child) => !isTableRow(child));
			if ((isRow ? others : rows).length > 0) throw fail(index, isRow ? `only rows can go next to a row, ${at}` : `only paragraphs and tables can go next to ${at}`);
			if (children.length === 0) return;
			const elements = formatFor(index, isRow ? [new docx.Table({ rows: rows.map(copyOf) })] : others).flatMap((element) => isRow ? childrenOf(element).filter(({ name }) => name === "w:tr") : [element]);
			if (elements.length < rows.length) throw fail(index, "a row without cells can't be in a table");
			if (isRow) {
				const { rows: tableRows } = find(index, at.slice(0, at.lastIndexOf(".")));
				const cut = findCellCutBy(tableRows, tableRows.findIndex((row) => row.at === at) + (type === "insertAfter" ? 1 : 0), elements, (row) => removalOf(row.at) !== void 0);
				if (cut) throw fail(index, `${cut.at} is merged down past here, so each row needs a cell with verticalMerge: VerticalMergeType.CONTINUE and columnSpan: ${cut.columnSpan} in its column`);
			}
			releaseControls(place.controls);
			addAt(type === "insertBefore" ? before : after, place.element, elements);
		};
		const canHaveComment = ({ controls }) => !controls.some(isPlainTextControl);
		const commentOnText = (index, text, at, comment) => {
			const places = placesOf(index, text, at);
			const place = places.find(({ paragraph }) => !canHaveComment(paragraph));
			if (place) throw fail(index, `the text is in a plain text content control at ${place.paragraph.at}, which Word can't open with a comment in it`);
			for (const { paragraph, ranges } of places) surroundText(paragraph.element, ranges.map((range) => {
				const { start, end } = commentMarks(addComment(comment));
				return {
					range,
					before: start,
					after: end
				};
			}));
		};
		const commentOnBlock = (index, at, comment) => {
			const scope = paragraphsAt(index, at);
			const ends = [scope[0], scope[scope.length - 1]];
			if (!ends.every(canHaveComment)) throw fail(index, `${at} is in a plain text content control, which Word can't open with a comment in it`);
			const [first, last] = ends.map(({ element }) => element);
			const { start, end } = commentMarks(addComment(comment));
			const [properties, content] = [true, false].map((wanted) => childrenOf(first).filter(({ name }) => name === "w:pPr" === wanted));
			first.elements = [
				...properties,
				...start,
				...content
			];
			last.elements = [...childrenOf(last), ...end];
		};
		const makeComment = (index, { at, find: text, children, author, initials, date }) => {
			const comment = {
				children,
				author,
				initials,
				date
			};
			if (text !== void 0) commentOnText(index, text, at, comment);
			else if (at !== void 0) commentOnBlock(index, at, comment);
			else throw fail(index, "a comment needs at or find, for what it is on");
		};
		edits.forEach((edit, index) => {
			switch (edit.type) {
				case "replaceText":
					makeReplacement(index, edit);
					break;
				case "insertBefore":
				case "insertAfter":
					makeInsertion(index, edit);
					break;
				case "comment":
					makeComment(index, edit);
					break;
				case "remove":
					releaseControls(find(index, edit.at).controls);
					break;
				default: throw fail(index, "there is no such type of edit");
			}
		});
		changeStructure(body, located, {
			before,
			after,
			removed: new Set([...removals.keys()].map((at) => locatedAt.get(at).element))
		});
	};
	/**
	* Edits an existing document, such as a contract saved from Word, and leaves everything the edits don't change as it was.
	* An edit is made at the address that `readDocument` gives a paragraph, table, row or cell.
	*
	* What is put in the document is docx's own content, such as `Paragraph` and `Table`. The lists, styles, pictures and
	* notes it uses are added to the document.
	*
	* @throws If an edit can't be made, such as one for text that isn't there. No document is given then, so a document that
	* is given has every edit
	*
	* @publicApi
	*
	* @example
	* ```typescript
	* const edited = await editDocument({
	*   outputType: "nodebuffer",
	*   data: fs.readFileSync("contract.docx"),
	*   edits: [
	*     { type: "replaceText", at: "p12", find: "30 days", replacement: "60 days" },
	*     { type: "insertAfter", at: "p12", children: [new Paragraph("Late payments bear interest.")] },
	*     { type: "remove", at: "p14" },
	*     { type: "comment", at: "p3", find: "Fees", author: "Legal", children: [new Paragraph("Is this capped?")] },
	*   ],
	* });
	* ```
	*/
	var editDocument = function() {
		var _ref = _asyncToGenerator(function* ({ outputType, data, edits, numbering }) {
			const documentPackage = yield (0, docx.openDocumentPackage)(data, { numbering });
			makeEdits(documentPackage, edits);
			return documentPackage.save(outputType);
		});
		return function editDocument(_x) {
			return _ref.apply(this, arguments);
		};
	}();
	// src/editor/paragraph-formats.ts
	var HEADING_NAME = /^heading ([1-9])$/i;
	/** The number a heading's outline level (`w:outlineLvl`) comes to, from 1. The level 9 is body text's */
	var headingLevelOf = (outlineLevel) => {
		const level = Number(outlineLevel);
		return level >= 0 && level < 9 ? level + 1 : void 0;
	};
	/**
	* Creates a function that reads a paragraph's format.
	*
	* @param styles - The document's styles, `w:styles`
	*/
	var paragraphFormatReader = (styles) => {
		var _find;
		const stylesById = new Map(childrenOf(styles).filter(({ name }) => name === "w:style").map((style) => {
			var _style$attributes;
			return [String((_style$attributes = style.attributes) === null || _style$attributes === void 0 ? void 0 : _style$attributes["w:styleId"]), style];
		}));
		const defaultStyle = (_find = [...stylesById].find(([, { attributes }]) => (attributes === null || attributes === void 0 ? void 0 : attributes["w:type"]) === "paragraph" && /^(1|true|on)$/.test(String(attributes["w:default"])))) === null || _find === void 0 ? void 0 : _find[0];
		/** A style and those it is based on, the nearest first. A style can't be based on itself, however far up */
		const chainOf = (id, seen = []) => {
			const style = id === void 0 ? void 0 : stylesById.get(id);
			return style === void 0 || seen.includes(style) ? seen : chainOf(valueOf(style, "w:basedOn"), [...seen, style]);
		};
		return (paragraph) => {
			var _chain$map$find, _first, _first2;
			const properties = childOf(paragraph, "w:pPr");
			const style = valueOf(properties, "w:pStyle");
			const chain = chainOf(style !== void 0 && stylesById.has(style) ? style : defaultStyle);
			const formats = [properties, ...chain.map((element) => childOf(element, "w:pPr"))];
			const first = (read) => formats.map(read).find((value) => value !== void 0);
			const outlineLevel = first((format) => valueOf(format, "w:outlineLvl"));
			const [, nameLevel] = (_chain$map$find = chain.map((element) => HEADING_NAME.exec(String(valueOf(element, "w:name")))).find((match) => match)) !== null && _chain$map$find !== void 0 ? _chain$map$find : [];
			const headingLevel = outlineLevel === void 0 && nameLevel ? Number(nameLevel) : headingLevelOf(outlineLevel);
			const listId = (_first = first((format) => valueOf(childOf(format, "w:numPr"), "w:numId"))) !== null && _first !== void 0 ? _first : "0";
			const listLevel = (_first2 = first((format) => valueOf(childOf(format, "w:numPr"), "w:ilvl"))) !== null && _first2 !== void 0 ? _first2 : "0";
			return _objectSpread2(_objectSpread2(_objectSpread2({}, style === void 0 ? {} : { style }), headingLevel === void 0 ? {} : { headingLevel }), listId === "0" ? {} : { list: { level: Number(listLevel) } });
		};
	};
	// src/editor/read-document.ts
	/**
	* Reads what is in an existing document's body: its paragraphs and tables, each with the address to edit it at.
	*
	* @module
	*/
	var readCell = ({ at, element, blocks }, readBlock) => {
		var _valueOf, _verticalMerge$attrib;
		const properties = childOf(element, "w:tcPr");
		const columnSpan = Number((_valueOf = valueOf(properties, "w:gridSpan")) !== null && _valueOf !== void 0 ? _valueOf : 1);
		const verticalMerge = childOf(properties, "w:vMerge");
		return _objectSpread2(_objectSpread2(_objectSpread2({ at }, columnSpan > 1 ? { columnSpan } : {}), verticalMerge ? { verticalMerge: ((_verticalMerge$attrib = verticalMerge.attributes) === null || _verticalMerge$attrib === void 0 ? void 0 : _verticalMerge$attrib["w:val"]) === "restart" ? "restart" : "continue" } : {}), {}, { blocks: blocks.map(readBlock) });
	};
	/** Reads the blocks of a document's body */
	var readBlocks = (body, styles) => {
		const readFormat = paragraphFormatReader(styles);
		const readBlock = (block) => {
			if (block.type === "paragraph") return _objectSpread2(_objectSpread2({
				type: block.type,
				at: block.at
			}, readFormat(block.element)), {}, { text: textOfParagraph(block.element) });
			const style = valueOf(childOf(block.element, "w:tblPr"), "w:tblStyle");
			return _objectSpread2(_objectSpread2({
				type: block.type,
				at: block.at
			}, style === void 0 ? {} : { style }), {}, { rows: block.rows.map(({ at, cells }) => ({
				at,
				cells: cells.map((cell) => readCell(cell, readBlock))
			})) });
		};
		return blocksIn(body).map(readBlock);
	};
	/**
	* Reads the paragraphs and tables of an existing document, such as a contract saved from Word. Each has an address, such
	* as "p3" or "t1.r2.c1.p1", which `editDocument` edits it at. The result is plain data, which can be written as JSON.
	*
	* It reads the document's body. Its headers, footers, notes and text boxes aren't read.
	*
	* @param data - The document, in any of the forms `patchDocument` takes it in, such as a `Buffer`
	* @throws If the file isn't a Word document
	*
	* @publicApi
	*
	* @example
	* ```typescript
	* const { blocks } = await readDocument(fs.readFileSync("contract.docx"));
	* // [
	* //   { type: "paragraph", at: "p1", style: "Heading1", headingLevel: 1, text: "Payment" },
	* //   { type: "paragraph", at: "p2", text: "Invoices are due within 30 days." },
	* // ]
	* ```
	*/
	var readDocument = function() {
		var _ref = _asyncToGenerator(function* (data) {
			const { body, styles } = yield (0, docx.openDocumentPackage)(data);
			return { blocks: readBlocks(body, styles) };
		});
		return function readDocument(_x) {
			return _ref.apply(this, arguments);
		};
	}();
	exports.editDocument = editDocument;
	exports.readDocument = readDocument;
	return exports;
})({}, docx);
