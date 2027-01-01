var docxHtml = (function(exports, docx, docx_math) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// \0rolldown/runtime.js
	var __defProp = Object.defineProperty;
	var __exportAll = (all, flags) => {
		let target = Object.setPrototypeOf({}, null);
		for (var name in all) __defProp(target, name, {
			get: all[name],
			enumerable: true
		});
		if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
		return flags & 2 ? target : Object.preventExtensions(target);
	};
	// src/html/content.ts
	/** Whether content is a block, rather than content of a paragraph */
	var isBlock = (content) => content.type === "paragraph" || content.type === "table" || content.type === "block-break" || content.type === "empty-block";
	// node_modules/parse5/dist/common/unicode.js
	var UNDEFINED_CODE_POINTS = /* @__PURE__ */ new Set([
		65534,
		65535,
		131070,
		131071,
		196606,
		196607,
		262142,
		262143,
		327678,
		327679,
		393214,
		393215,
		458750,
		458751,
		524286,
		524287,
		589822,
		589823,
		655358,
		655359,
		720894,
		720895,
		786430,
		786431,
		851966,
		851967,
		917502,
		917503,
		983038,
		983039,
		0xffffe,
		0xfffff,
		1114110,
		1114111
	]);
	var CODE_POINTS;
	(function(CODE_POINTS) {
		CODE_POINTS[CODE_POINTS["EOF"] = -1] = "EOF";
		CODE_POINTS[CODE_POINTS["NULL"] = 0] = "NULL";
		CODE_POINTS[CODE_POINTS["TABULATION"] = 9] = "TABULATION";
		CODE_POINTS[CODE_POINTS["CARRIAGE_RETURN"] = 13] = "CARRIAGE_RETURN";
		CODE_POINTS[CODE_POINTS["LINE_FEED"] = 10] = "LINE_FEED";
		CODE_POINTS[CODE_POINTS["FORM_FEED"] = 12] = "FORM_FEED";
		CODE_POINTS[CODE_POINTS["SPACE"] = 32] = "SPACE";
		CODE_POINTS[CODE_POINTS["EXCLAMATION_MARK"] = 33] = "EXCLAMATION_MARK";
		CODE_POINTS[CODE_POINTS["QUOTATION_MARK"] = 34] = "QUOTATION_MARK";
		CODE_POINTS[CODE_POINTS["AMPERSAND"] = 38] = "AMPERSAND";
		CODE_POINTS[CODE_POINTS["APOSTROPHE"] = 39] = "APOSTROPHE";
		CODE_POINTS[CODE_POINTS["HYPHEN_MINUS"] = 45] = "HYPHEN_MINUS";
		CODE_POINTS[CODE_POINTS["SOLIDUS"] = 47] = "SOLIDUS";
		CODE_POINTS[CODE_POINTS["DIGIT_0"] = 48] = "DIGIT_0";
		CODE_POINTS[CODE_POINTS["DIGIT_9"] = 57] = "DIGIT_9";
		CODE_POINTS[CODE_POINTS["SEMICOLON"] = 59] = "SEMICOLON";
		CODE_POINTS[CODE_POINTS["LESS_THAN_SIGN"] = 60] = "LESS_THAN_SIGN";
		CODE_POINTS[CODE_POINTS["EQUALS_SIGN"] = 61] = "EQUALS_SIGN";
		CODE_POINTS[CODE_POINTS["GREATER_THAN_SIGN"] = 62] = "GREATER_THAN_SIGN";
		CODE_POINTS[CODE_POINTS["QUESTION_MARK"] = 63] = "QUESTION_MARK";
		CODE_POINTS[CODE_POINTS["LATIN_CAPITAL_A"] = 65] = "LATIN_CAPITAL_A";
		CODE_POINTS[CODE_POINTS["LATIN_CAPITAL_Z"] = 90] = "LATIN_CAPITAL_Z";
		CODE_POINTS[CODE_POINTS["RIGHT_SQUARE_BRACKET"] = 93] = "RIGHT_SQUARE_BRACKET";
		CODE_POINTS[CODE_POINTS["GRAVE_ACCENT"] = 96] = "GRAVE_ACCENT";
		CODE_POINTS[CODE_POINTS["LATIN_SMALL_A"] = 97] = "LATIN_SMALL_A";
		CODE_POINTS[CODE_POINTS["LATIN_SMALL_Z"] = 122] = "LATIN_SMALL_Z";
	})(CODE_POINTS || (CODE_POINTS = {}));
	var SEQUENCES = {
		DASH_DASH: "--",
		CDATA_START: "[CDATA[",
		DOCTYPE: "doctype",
		SCRIPT: "script",
		PUBLIC: "public",
		SYSTEM: "system"
	};
	function isSurrogate(cp) {
		return cp >= 55296 && cp <= 57343;
	}
	function isSurrogatePair(cp) {
		return cp >= 56320 && cp <= 57343;
	}
	function getSurrogatePairCodePoint(cp1, cp2) {
		return (cp1 - 55296) * 1024 + 9216 + cp2;
	}
	function isControlCodePoint(cp) {
		return cp !== 32 && cp !== 10 && cp !== 13 && cp !== 9 && cp !== 12 && cp >= 1 && cp <= 31 || cp >= 127 && cp <= 159;
	}
	function isUndefinedCodePoint(cp) {
		return cp >= 64976 && cp <= 65007 || UNDEFINED_CODE_POINTS.has(cp);
	}
	// node_modules/parse5/dist/common/error-codes.js
	var ERR;
	(function(ERR) {
		ERR["controlCharacterInInputStream"] = "control-character-in-input-stream";
		ERR["noncharacterInInputStream"] = "noncharacter-in-input-stream";
		ERR["surrogateInInputStream"] = "surrogate-in-input-stream";
		ERR["nonVoidHtmlElementStartTagWithTrailingSolidus"] = "non-void-html-element-start-tag-with-trailing-solidus";
		ERR["endTagWithAttributes"] = "end-tag-with-attributes";
		ERR["endTagWithTrailingSolidus"] = "end-tag-with-trailing-solidus";
		ERR["unexpectedSolidusInTag"] = "unexpected-solidus-in-tag";
		ERR["unexpectedNullCharacter"] = "unexpected-null-character";
		ERR["unexpectedQuestionMarkInsteadOfTagName"] = "unexpected-question-mark-instead-of-tag-name";
		ERR["invalidFirstCharacterOfTagName"] = "invalid-first-character-of-tag-name";
		ERR["unexpectedEqualsSignBeforeAttributeName"] = "unexpected-equals-sign-before-attribute-name";
		ERR["missingEndTagName"] = "missing-end-tag-name";
		ERR["unexpectedCharacterInAttributeName"] = "unexpected-character-in-attribute-name";
		ERR["unknownNamedCharacterReference"] = "unknown-named-character-reference";
		ERR["missingSemicolonAfterCharacterReference"] = "missing-semicolon-after-character-reference";
		ERR["unexpectedCharacterAfterDoctypeSystemIdentifier"] = "unexpected-character-after-doctype-system-identifier";
		ERR["unexpectedCharacterInUnquotedAttributeValue"] = "unexpected-character-in-unquoted-attribute-value";
		ERR["eofBeforeTagName"] = "eof-before-tag-name";
		ERR["eofInTag"] = "eof-in-tag";
		ERR["missingAttributeValue"] = "missing-attribute-value";
		ERR["missingWhitespaceBetweenAttributes"] = "missing-whitespace-between-attributes";
		ERR["missingWhitespaceAfterDoctypePublicKeyword"] = "missing-whitespace-after-doctype-public-keyword";
		ERR["missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers"] = "missing-whitespace-between-doctype-public-and-system-identifiers";
		ERR["missingWhitespaceAfterDoctypeSystemKeyword"] = "missing-whitespace-after-doctype-system-keyword";
		ERR["missingQuoteBeforeDoctypePublicIdentifier"] = "missing-quote-before-doctype-public-identifier";
		ERR["missingQuoteBeforeDoctypeSystemIdentifier"] = "missing-quote-before-doctype-system-identifier";
		ERR["missingDoctypePublicIdentifier"] = "missing-doctype-public-identifier";
		ERR["missingDoctypeSystemIdentifier"] = "missing-doctype-system-identifier";
		ERR["abruptDoctypePublicIdentifier"] = "abrupt-doctype-public-identifier";
		ERR["abruptDoctypeSystemIdentifier"] = "abrupt-doctype-system-identifier";
		ERR["cdataInHtmlContent"] = "cdata-in-html-content";
		ERR["incorrectlyOpenedComment"] = "incorrectly-opened-comment";
		ERR["eofInScriptHtmlCommentLikeText"] = "eof-in-script-html-comment-like-text";
		ERR["eofInDoctype"] = "eof-in-doctype";
		ERR["nestedComment"] = "nested-comment";
		ERR["abruptClosingOfEmptyComment"] = "abrupt-closing-of-empty-comment";
		ERR["eofInComment"] = "eof-in-comment";
		ERR["incorrectlyClosedComment"] = "incorrectly-closed-comment";
		ERR["eofInCdata"] = "eof-in-cdata";
		ERR["absenceOfDigitsInNumericCharacterReference"] = "absence-of-digits-in-numeric-character-reference";
		ERR["nullCharacterReference"] = "null-character-reference";
		ERR["surrogateCharacterReference"] = "surrogate-character-reference";
		ERR["characterReferenceOutsideUnicodeRange"] = "character-reference-outside-unicode-range";
		ERR["controlCharacterReference"] = "control-character-reference";
		ERR["noncharacterCharacterReference"] = "noncharacter-character-reference";
		ERR["missingWhitespaceBeforeDoctypeName"] = "missing-whitespace-before-doctype-name";
		ERR["missingDoctypeName"] = "missing-doctype-name";
		ERR["invalidCharacterSequenceAfterDoctypeName"] = "invalid-character-sequence-after-doctype-name";
		ERR["duplicateAttribute"] = "duplicate-attribute";
		ERR["nonConformingDoctype"] = "non-conforming-doctype";
		ERR["missingDoctype"] = "missing-doctype";
		ERR["misplacedDoctype"] = "misplaced-doctype";
		ERR["endTagWithoutMatchingOpenElement"] = "end-tag-without-matching-open-element";
		ERR["closingOfElementWithOpenChildElements"] = "closing-of-element-with-open-child-elements";
		ERR["disallowedContentInNoscriptInHead"] = "disallowed-content-in-noscript-in-head";
		ERR["openElementsLeftAfterEof"] = "open-elements-left-after-eof";
		ERR["abandonedHeadElementChild"] = "abandoned-head-element-child";
		ERR["misplacedStartTagForHeadElement"] = "misplaced-start-tag-for-head-element";
		ERR["nestedNoscriptInHead"] = "nested-noscript-in-head";
		ERR["eofInElementThatCanContainOnlyText"] = "eof-in-element-that-can-contain-only-text";
	})(ERR || (ERR = {}));
	// node_modules/parse5/dist/tokenizer/preprocessor.js
	var DEFAULT_BUFFER_WATERLINE = 65536;
	var Preprocessor = class {
		constructor(handler) {
			this.handler = handler;
			this.html = "";
			this.pos = -1;
			this.lastGapPos = -2;
			this.gapStack = [];
			this.skipNextNewLine = false;
			this.lastChunkWritten = false;
			this.endOfChunkHit = false;
			this.bufferWaterline = DEFAULT_BUFFER_WATERLINE;
			this.isEol = false;
			this.lineStartPos = 0;
			this.droppedBufferSize = 0;
			this.line = 1;
			this.lastErrOffset = -1;
		}
		/** The column on the current line. If we just saw a gap (eg. a surrogate pair), return the index before. */
		get col() {
			return this.pos - this.lineStartPos + Number(this.lastGapPos !== this.pos);
		}
		/** The index in `html` at which the current code point starts (the high surrogate of a pair). */
		get codePointStart() {
			return this.pos - Number(this.lastGapPos === this.pos);
		}
		/** The offset of the current code point, before the second unit of a surrogate pair. */
		get offset() {
			return this.droppedBufferSize + this.codePointStart;
		}
		getError(code, cpOffset) {
			const { line, col, offset } = this;
			const startCol = col + cpOffset;
			const startOffset = offset + cpOffset;
			return {
				code,
				startLine: line,
				endLine: line,
				startCol,
				endCol: startCol,
				startOffset,
				endOffset: startOffset
			};
		}
		_err(code) {
			if (this.handler.onParseError && this.lastErrOffset !== this.offset) {
				this.lastErrOffset = this.offset;
				this.handler.onParseError(this.getError(code, 0));
			}
		}
		_addGap() {
			this.gapStack.push(this.lastGapPos);
			this.lastGapPos = this.pos;
		}
		_processSurrogate(cp) {
			if (this.pos !== this.html.length - 1) {
				const nextCp = this.html.charCodeAt(this.pos + 1);
				if (!isSurrogatePair(cp) && isSurrogatePair(nextCp)) {
					this.pos++;
					this._addGap();
					return getSurrogatePairCodePoint(cp, nextCp);
				}
			} else if (!this.lastChunkWritten) {
				this.endOfChunkHit = true;
				return CODE_POINTS.EOF;
			}
			this._err(ERR.surrogateInInputStream);
			return cp;
		}
		willDropParsedChunk() {
			return this.pos > this.bufferWaterline;
		}
		/**
		* Drop the parsed input, except for the current code point and the `keep` code units before it. The gap history is
		* reset, so the kept units must contain no preprocessing gap.
		*/
		dropParsedChunk(keep = 0) {
			if (this.willDropParsedChunk()) {
				const droppedSize = this.offset - this.droppedBufferSize - keep;
				this.html = this.html.substring(droppedSize);
				this.lineStartPos -= droppedSize;
				this.droppedBufferSize += droppedSize;
				this.pos -= droppedSize;
				this.lastGapPos = -2;
				this.gapStack.length = 0;
				if (this.pos > keep) this._addGap();
			}
		}
		write(chunk, isLastChunk) {
			if (this.html.length > 0) this.html += chunk;
			else this.html = chunk;
			this.endOfChunkHit = false;
			this.lastChunkWritten = isLastChunk;
		}
		insertHtmlAtCurrentPos(chunk) {
			this.html = this.html.substring(0, this.pos + 1) + chunk + this.html.substring(this.pos + 1);
			this.endOfChunkHit = false;
		}
		startsWith(pattern, caseSensitive) {
			if (this.pos + pattern.length > this.html.length) {
				this.endOfChunkHit = !this.lastChunkWritten;
				return false;
			}
			if (caseSensitive) return this.html.startsWith(pattern, this.pos);
			for (let i = 0; i < pattern.length; i++) if ((this.html.charCodeAt(this.pos + i) | 32) !== pattern.charCodeAt(i)) return false;
			return true;
		}
		peek(offset) {
			const pos = this.pos + offset;
			if (pos >= this.html.length) {
				this.endOfChunkHit = !this.lastChunkWritten;
				return CODE_POINTS.EOF;
			}
			const code = this.html.charCodeAt(pos);
			return code === CODE_POINTS.CARRIAGE_RETURN ? CODE_POINTS.LINE_FEED : code;
		}
		advance() {
			this.pos++;
			if (this.isEol) {
				this.isEol = false;
				this.line++;
				this.lineStartPos = this.pos;
			}
			if (this.pos >= this.html.length) {
				this.endOfChunkHit = !this.lastChunkWritten;
				return CODE_POINTS.EOF;
			}
			let cp = this.html.charCodeAt(this.pos);
			if (cp === CODE_POINTS.CARRIAGE_RETURN) {
				this.isEol = true;
				this.skipNextNewLine = true;
				return CODE_POINTS.LINE_FEED;
			}
			if (cp === CODE_POINTS.LINE_FEED) {
				this.isEol = true;
				if (this.skipNextNewLine) {
					this.line--;
					this.skipNextNewLine = false;
					this._addGap();
					return this.advance();
				}
			}
			this.skipNextNewLine = false;
			if (isSurrogate(cp)) cp = this._processSurrogate(cp);
			if (!(this.handler.onParseError === null || cp > 31 && cp < 127 || cp === CODE_POINTS.LINE_FEED || cp === CODE_POINTS.CARRIAGE_RETURN || cp > 159 && cp < 64976)) this._checkForProblematicCharacters(cp);
			return cp;
		}
		_checkForProblematicCharacters(cp) {
			if (isControlCodePoint(cp)) this._err(ERR.controlCharacterInInputStream);
			else if (isUndefinedCodePoint(cp)) this._err(ERR.noncharacterInInputStream);
		}
		retreat(count) {
			this.pos -= count;
			while (this.pos < this.lastGapPos) {
				this.lastGapPos = this.gapStack.pop();
				this.pos--;
			}
			this.isEol = false;
		}
	};
	// node_modules/parse5/dist/common/token.js
	var TokenType;
	(function(TokenType) {
		TokenType[TokenType["CHARACTER"] = 0] = "CHARACTER";
		TokenType[TokenType["NULL_CHARACTER"] = 1] = "NULL_CHARACTER";
		TokenType[TokenType["WHITESPACE_CHARACTER"] = 2] = "WHITESPACE_CHARACTER";
		TokenType[TokenType["START_TAG"] = 3] = "START_TAG";
		TokenType[TokenType["END_TAG"] = 4] = "END_TAG";
		TokenType[TokenType["COMMENT"] = 5] = "COMMENT";
		TokenType[TokenType["DOCTYPE"] = 6] = "DOCTYPE";
		TokenType[TokenType["EOF"] = 7] = "EOF";
		TokenType[TokenType["HIBERNATION"] = 8] = "HIBERNATION";
	})(TokenType || (TokenType = {}));
	function getTokenAttr(token, attrName) {
		for (let i = token.attrs.length - 1; i >= 0; i--) if (token.attrs[i].name === attrName) return token.attrs[i].value;
		return null;
	}
	// node_modules/parse5/node_modules/entities/dist/decode-codepoint.js
	/**
	* C1 Unicode control character reference replacements (code points 128-159).
	* Index i gives the replacement for code point 128+i; 0 means "no replacement".
	*/
	var c1$1 = [
		8364,
		0,
		8218,
		402,
		8222,
		8230,
		8224,
		8225,
		710,
		8240,
		352,
		8249,
		338,
		0,
		381,
		0,
		0,
		8216,
		8217,
		8220,
		8221,
		8226,
		8211,
		8212,
		732,
		8482,
		353,
		8250,
		339,
		0,
		382,
		376
	];
	/**
	* True for NUL, UTF-16 surrogates, and values past U+10FFFF.
	* @param codePoint Unicode code point to check.
	*/
	function isInvalidCodePoint$1(codePoint) {
		return codePoint === 0 || codePoint >= 55296 && codePoint <= 57343 || codePoint > 1114111;
	}
	/**
	* Replace the given code point with U+FFFD if it is NUL (0), a surrogate, or
	* outside the valid Unicode range. Code points in the C1 controls range
	* (128-159) are remapped to their Windows-1252 equivalents, following the
	* HTML spec. All other code points are returned unchanged.
	* @param codePoint Unicode code point to convert.
	*/
	function replaceCodePoint$1(codePoint) {
		if (isInvalidCodePoint$1(codePoint)) return 65533;
		if (codePoint >= 128 && codePoint <= 159) return c1$1[codePoint - 128] || codePoint;
		return codePoint;
	}
	// node_modules/parse5/node_modules/entities/dist/generated/decode-data-html.js
	/**
	* Serialized decode data; the format is documented in
	* `src/internal/decode-data-format.ts`. `[0]` is one-byte data (all char
	* codes <= 0xFF: header, front-coded name suffixes, per-name metadata,
	* cuckoo choice bits); `[1]` holds the replacement values.
	*/
	var htmlDecodeData$1 = ["Q=¨`p0AEligMPacutebrevecircyfrgravelphamacrndogonpfpplyFunctionringscrsigntildeumlBackslashrvwedcyecausernoullistafropfrevescrumpeqCHcyOPYacutepitalDifferentialDyleyscaronedilirconintdotedillanterDotfrhiircleDotMinusPlusTimeslockwiseContourIntegralseCurlyDoubleQuoteQuoteolonengruentinttourIntegralpfroductunterClockwiseContourIntegralrossscrupCapDDotrahdJcyScyZcyaggerrrshvcaronyeltafriacriticalAcuteDotubleAcuteGraveTildemondfferentialDopftDotEqualubleContourIntegralDotwnArrowLeftArrowRightArrowTeeongLeftArrowRightArrowRightArrowRightArrowTeeUpArrowDownArrowVerticalBarwnArrowBarUpArrowBreveLeftRightVectorTeeVectorVectorBarRightTeeVectorVectorBarTeeArrowarrowscrtrokENGTHacutecaronircydotfrgravelementmacrptySmallSquareVerySmallSquareogonpfpsilonqualTildeilibriumscrimtaumlxistsponentialEFcyfrilledSmallSquareVerySmallSquareopfrAlluriertrfscrGJcyTammadbrevecedilircydotfrgopfreaterEqualLessFullEqualGreaterLessSlantEqualTildescrtHARDcyacektcircfrilbertSpaceopfrizontalLinescrtrokumpDownHumpEqualIEcyJligOcyacutecircydotfrgravemacrginaryIpliesntegralrsectionvisibleCommaTimesogonpftascrtildeukcymlJcircyfropfscrercyukcyKHcyJcyappacedilyfropfscrLJcyTacutembdangplacetrfrrcaronedilyeftAngleBracketrrowBarRightArrowCeilingDoubleBracketwnTeeVectorVectorBarFloorRightArrowVectorTeeArrowVectorriangleBarEqualUpDownVectorTeeVectorVectorBarVectorBararrowrightarrowssEqualGreaterFullEqualGreaterLessSlantEqualTildefrleftarrowmidotongLeftArrowRightArrowRightArrowleftarrowrightarrowrightarrowpfwerLeftArrowRightArrowscrhtroktMapcyediumSpacellintrffrinusPlusopfscruNJcyacutecaronedilyegativeMediumSpaceThickSpacenSpaceVeryThinSpacestedGreaterGreaterLessLesswLinefroBreaknBreakingSpacepftCongruentupCapDoubleVerticalBarElementqualTildexistsGreaterEqualFullEqualGreaterLessSlantEqualTildeHumpDownHumpEqualLeftTriangleBarEqualssEqualGreaterLessSlantEqualTildeNestedGreaterGreaterLessLessPrecedesEqualSlantEqualReverseElementightTriangleBarEqualSquareSubsetEqualpersetEqualubsetEqualcceedsEqualSlantEqualTildepersetEqualTildeEqualFullEqualTildeVerticalBarscrtildeuOEligacutecircydblacfrgravemacregaicronopfpenCurlyDoubleQuoteQuoterscrlashtildemesumlverBarraceketParenthesisPartialDcyfrhiilusMinusoincareplanepfrecedesEqualSlantEqualTildeimeoductportionalscriQUOTfropfscrRBarrEGacutengrrtlcaronedilyeverseElementquilibriumUpEquilibriumfrhoightAngleBracketrrowBarLeftArrowCeilingDoubleBracketwnTeeVectorVectorBarFloorTeeArrowVectorriangleBarEqualUpDownVectorTeeVectorVectorBarVectorBararrowopfundImpliesrightarrowscrhuleDelayedSHCHcycyOFTcyacutecaronedilircyfrhortDownArrowLeftArrowRightArrowUpArrowigmamallCircleopfqrtuareIntersectionSubsetEqualpersetEqualUnionscrtarubsetEqualcceedsEqualSlantEqualTildehThatmpersetEqualsetTHORNRADESHcycyabucaronedilyfrhereforetaickSpacenSpaceildeEqualFullEqualTildeopfripleDotscrtrokUacuterrocirbrcyevecircydblacfrgravemacrnderBarraceketParenthesisionPlusogonpfpArrowBarDownArrowDownArrowEquilibriumTeeArrowarrowdownarrowperLeftArrowRightArrowsilonringscrtildeumlVDashbarcydashleerbarticalBarLineSeparatorTildeyThinSpacefropfscrvdashWcircedgefropfscrXfriopfscrYAcyIcyUcyacutecircyfropfscrumlZHcyacutecaronydoteroWidthSpacetafropfscraacutebrevecEdircuteyeligfrgravelefsymphphamacrlgpndanddslopevgelemsdaabcdefghrtvbdsphtzarrogonpfpEacireidosproxeqringscrtympeqtildeumlwconintintbNotackcongepsilonprimesimeqrveewedgebrktbrkcongydquoecausemptyvpsirnoutahweenfrigcapircupodotplustimessqcuptartriangledownupuplusveewedgekarowlacklozengesquaretriangledownleftrightnkk12434ocknequivotopfttomwtiexDLRlrHDUduULRlrVHLRhlrboxdLRlrhDUduminusplustimesuLRlrvHLRhlrprimerevevbarscremiimeolbhsubulletmpEeqcacutepandbrcupcapupdotsretoncapsronedilircupssmdotedilmptyvnterdotfrhcyeckmarkiirEceqlearrowleftrightdRSastcircdashefnintmidscirlubsuitoloneqmmatpfnlementxesngdotintpfrodysrrarrossscrubepetdotudarrlreprsclarrppbrcapcapupdotorsrarrmlyeqprecsuccveewedgerenvearrowleftrightveewedwconintintylctydArrHaraggerlethrrshvbkarowlaccaronydaggerrrotseqegltamptyvfishtrharlriamondsuitsegammasinvideontimesonxjcylcornropollarpfteqdotminusplussquareublebarwedgewnarrowdownarrowsharpoonleftrightrbkarowcornropscryoltroktdotrifuarrharwanglezcyigrarreDDototacutestercaronircolonydotefDotrgravesdotlinterslsdotmacrptysetvsp134ngspogonpfparsllussilonvqcircolonsimlantgtrlessualsestivDDvparslrDotarrscrdotimtahumlroxclistpectationonentialefallingdotseqcyemalefiligligligriligjliglatligtnsnofopfrallkvpartintrac123456823534584556878slownscrgElacutemmadpbrevecircydotelqqslantsccdotollesfrggimeljcylEajnEapproxeqqsimopfravescrimeltccirdotlParquestrapproxrrdoteqlessqlesslesssimvertneqqnEhArrairsplfmiltrdcyrcirwbarcirceartsuitlliprconfrksearowwarowoarrmthtokleftarrowrightarrowpfrbarscrlashtrokybullpheniacutecircyecyxclffrgraveiiintntnfinotajligmacrgelinepartthofpedncarefintieodottcalegersrcallarhkprodocygonpftaprodquestscrinEdotsvvtildeukcymljcircyfrmathopfscrercyukcykappavcedilyfrgreenhcyjcyopfscrlAarrrrtailBarrEgHaracuteemptyvgranmbdangdlepquorrbfsfshklpplsimtltailesbarrbrkracekkeslducaronedililubydcaquorrdharusharsheftarrowtailharpoondownupleftarrowsrightarrowsharpoonssquigarrowthreetimesgqqslantsccdotorgessapproxdoteqgtrqgtrgtrsimfishtloorrgEhardulblkjcylarrcornerhardtrimidotoustachenEapproxeqqsimoangrrbrkngleftarrowrightarrowmapstorightarrowoparrowleftrightparflustimeswastbarzengefparltrarrcornerhardmtrisaquocrhimegqbuortroktccirdothreeimeslarrquestrPariefurdsharuharvertneqqnEmDDotacrletesepstodownleftuprkercommaydasheasuredanglefrhoicrodastcirdotnusbdulcpdrnplusodelspfpscrtposultimapmapnGgtvLeftarrowrightarrowltvRightarrowVDashdashablacutengpEidosproxturalsbspumpecapronedilongdotupydasheArrarhkrowdotquivsearimxistsfrgEeqqslantssimtrhArrarrparisdvjcylArrEarrdreftarrowrightarrowqqslantsssimtriemidopftinEdotvabcnivabcparallelsltolintrcueeceqrArrarrcwightarrowtriesccueerhortmidparallelimeqmidparqsubepeubEeseteqqcceqpEeseteqqtglildelgrianglelefteqrightequmerospvDashHarrapdashgetinfinlArretrierArrtriesimwArrarhkrownearoSacutestcircydashblacivotsoldeligfcirrgonravethbarmintlarrcirrossinetmacregaicrondnusopfparerplusrarrderoffmigoforslopevscrlasholtildemesasumlvbarparallelsimltcyercntiodmilptenkfrhivmmatoneitchforkvlanckhkvusacirbcirdouemnsimtwomointintpfundrEapcueecapproxcurlyeqeqnapproxeqqsimsimimesnEapsimodfalarlinesurfptosimurelscriuncspqfrintopfprimescruaternionsintesteqotrAarrrrtailBarrHaraceutedicemptyvngdelequorrapbfscfshklpplsimtlwtailionalsbarrbrkracekkeslducaronedililubydcaldharquorshealinepartsctgfishtloorrhardulovightarrowtailharpoondownupleftarrowsharpoonsrightarrowssquigarrowthreetimesngsingdotseqlarrharmmoustachenmidoangrrbrkparflustimespargtpolintrarrsaquocrhqbuorthreeimesriefltriuluharxsacutebquocEaproncueedilircnEapsimpolintsimydotbeeArrarhkrowctmiswartminusnxtfrownharpchcyyortmidparallelyigmafvmdoteqgElEneplusrarrlarrmallsetminusshpeparslidletesoftcylbarpfpadesuitrqcapsupssubeseteqpesetequareffrarrscretmnmiletarftarfraightepsilonphinsubEdotedotmultnEeplusrarrseteqqneqqimubpccapproxcurlyeqeqnapproxeqqsimsimmngp123EdotsubedothsolublarrmultnEeplusseteqqneqqimubpwArrarhkrownwarzligtargetubrkcaronedilydotelrecfrhere4foretasymvickapproxsimnspkapsimornildemesbardntoeapbotcirforksaprimeradeiangledownlefteqqrighteqdoteminusplussbtimepeziumscryhcytrokwixtoheadleftarrowrightarrowuArrHaracuterrbrcyevecircydarrblacharfishtrgraveharlrblklcornerroptrimacrlogonpfparrowdownarrowharpoonleftrightlussihlonuparrowsrcornerropingtriscrtdotilderifuarrmlwanglevArrBarvDashangrtrepsilonkappanothingphiiroptorhosigmaubsetneqqpsetneqqthetariangleleftrightcydasheebareqlliprbartfrltrinsubpopfproprtriscrubnEepnEezigzagwcircedbargeqierpfropfpreathscrxcapircupdtrifrhArrarrilArrarrmapnisodotpflustimerArrarrscrqcupuplustriveewedgeyacuteycircyenfricyopfscrucymlzacutecaronydoteetrftafrhcyigrarropfscrwjnjC(D%D($(D'%$$ED($'$'$%$'%E$/D'$F%'D(D&#,%%&&$%$)%+%%$E$F$'$&$(#'D&$(%$&4%($(E'%&%($&$)%*$%$%$+)()')($:&5-($'($%*&&&/%%&)%@$'$F$%&&#%%)$&$&$&$(%%%&$(%$$%&%$E$2.&0,.(.(&'%.$F%$&&&(%6)&+*),---&*/1---)-.&)*+,).%*,&,*'('2+,+)1&'1,)2&'&*('($F%'#&D%D($(E&%$$&$ED($)$'%1(2$'%E$)$'((&+$&%%$%D&$(%-#&$E$3)2$F%'%+$&#'D$$'($$($(%&%$$&$E$$$F$./'*,***'*-*($F$$#)$'%$$'$%$.$&%/$&%'$.'(#'$'$&D(D'%$$&$%D($$%&&*%($%&('+%/,($'%E%%$&$($'E%#(%$$E$F$F%'$'#'$&$'$(%$$E$F$F#'D$$(%'%%%+%%$(%'%$$2(',&,-'*'0).+)1&'('-,)'&*(*)(*/&/('/),))/&')-&'('-%1','*'''-'($E$$%+$($/+-'-',+-'-%E%/(-$&%$%'$$#&$%$-%*$E$+$F$&$$#'$($(%'%$$5+-.)+0%5)+%($E$)%1%%%$&,'(&4&*''+H'(&*-(-L-J-'-M-(&O*H&/2F2((%*(***G*M*(&W,K&+.H.-&1'/3F3(&O2(.I4('H,(().H.-.H(I.(&(+(+,+(&.$FD($$#(D(D'%$$($ED($'%&%($F$6,($$$FE'D(&&D&$)('+&'.#+$%$E$%$$$+$/%%$$%)+(+-+(%&%(&*-%$F%$C'$E$&$F#(D%$(%%%%'%$(%'%$$$%/+-*0$%$%$3)'-&-,(*(0*.,)2&(((&+(+))*0&0((/*,*)0&().&(($&%-$-$&%$$-#)%%$($($$%'%'%&%$$E$0(,(-(*$'$-$F$&%')/))/(+)1()($F$&$%&&)(%)+(+-+(&(%$%$&(+(&&C($'$'%%$%%$$(%'%$$E$+&%%K&)$'(((,(($F$+$F%'C)%%''$'&&D'%$$($ED($'$*)',&(.%&('$'%E$)*&*,%,%.%&((%(%,%/(-%%'&$'$F$(D&#($&$%$'($$%%'&$'*+'+,+(&-$E$F$F$(#($'$E$F$F#F$$$F$F#'$&$&D($'%$$E$F$F$&#'$($(%$$&$0%%$%$&$FC)$($$%D%$E&E&%$D'$$%DD($)&%%&$'&%E$$%&&&$&(&$%$&$&%&&)%*$*$*$*$*$*$*$&%(%*$&&'$&'$'%E$$%$%'%$%%%%%')%D'$F%$%&(%D(D&$*%&#'$*'*'('&*%%'&&)%$&''$'%$$'$()$%(%&%'%%&$&'$E$('&'%&''''(&('&&/.%&(&&&($($.()(+0'0'0(&%%&'$&%%&$E&G%%$F%$&&%'%&'$'$'$&$'$'$'$'$&%'$'$'$&$'$'$'$'$'$'$&&&%'$'$'$&$'$'$'$'$&(&'&(&%'$'$'$&$'$'$'$'$'$'$$($'E'$F%&%%'$%%'$''$&'%%%'$'$($#)%$&&&(&&'%&&&D%&&%$'&&E'%&%&(%$&D'%(E%'($E$&%&('%$$%&$&$'%'..()%*$*&*'*'&$&(&&&'$'(&$'($)$%&($&$'%'))&%%'&&&%E&&F$'%$'%&$F%%'$&$'$$'$))$%&&%%')$%$&(&&'%&&&%&D%')$&+*'(&((F&&.-(%&%&$*%&$(#'$&$(%'%%%%'$$)%&$(%$$$%(&%%(D%%&%($(%D$''$$&'&*''$%$%(%&%$F&)*&&$&$(&&$(%E%$&%(&&(&'&)%/%*'-'..($*%'&&$F&$%%%'$'%%'$$'%&$)$&%)#(%%D(%'$(%%G$%'%$$&$$$'%D$$E'%$&&$$%)%$%$&&$'%&(&($%%'%($$%%%$'%E$&'%%&%%'&'$$(&'%&&**'%'&&&%(%%)$'%&$&%&%%$%E$D&%%$&%&%,&,#0$%$($(%&&&%D$'$G$&%&%&$&$F%'&$'$$*D(($H$($($($'%($G%($($'%'%($'%&%%&$F#%%$$(%&($%$$($'%$$&$$%$%$&$&(%$&%&&)$*$&D'%$E$$%$$'$&$$%$%$%$$%%%''%$&$'$%&$F$'$&%%'$'$D$%%&%%&%'%(%*'%&&&)((&'&&$K%E#'$(%%%'%'&$'&'$$&$'$()&%'%'$E$*&($'%'%.'-%E%'$F%'%'$(%'C)$$E&%$$&E&$%%DD($$%'&%%'%&$'$'&%''''&%%%%&$$%'%&(&%'%$&&&(''&(&'$&%&%E%%$'D($F%%'$'&'$($'$$$%'$'E%#(%$$E$'$F$F%'$'#(($$(%$$E$($&$&$F$F#(%%%'$'$$%$$&$(%)%'%'%%'$'%%$E&%%'$(%'%'%'%'%'&'%%$&&&$'D$'%&%'($&%'&)$$(%'&%%%%$$&%&($%(&(%%$$%*,''..%'-'-1$,+,-'-%$%$&$&(%$&%&&)$*$&D'%&*'&'()''&'&$(%'%D$$%$$''$($%&$&$$%&%)%'%&$(%')'$%%%''%$&$'$%&$'&%%&%.+-')'-%.,(%&&D&&%(%'&&%$&'&$$&'%$'%)%&($%$%&$(%E%$%%'$'$%%&%($%'D$%%&%%&%'%'%'%(%'&$'$'$$*&'$K%E#(D&%%&$'&%$&&)')')%%'$(%$$'$/$E$%D'%$&&&&F&%&($($)$$&%%$($(%E$$$F%'$$%)%&#F%D&D$,(-%D%D&D$-$(%'$'%'%E%$&D&E&%&'%&(%*$D&%F(D$&&&%'%&(F%%%$$'$$%&%''$(%%F%'%'&E%')$$E$E%$&$'D'H&D%&%$&$$'%&%&$$%$&$%$$&$'%D%&%%%$&*(-&$'D'H&D'$%&%$&%($$&$FE$&%(D(F(%)$)$&%(%)$)$$&'('E'D%(%$&&&D'$(E$'%&(D(D%,%&($$%&&&D&D%*)+%%'$($%&%&%((%%%'D'$'F*%,D&%(E&$'D'$'F*%,D$&E'%%%.0%,(1%$$%$&&&%$(%'%E%'%E&D%(%'&D&D'F%'&G%F$'%''$(%%'#%D(%%$&G$%$$'%'%%%%%'$'$'%D$&E'%$$'%$$&$'%&&'%&%$$'%&%(&$&&$F$&%&%&$$%&%$&%(%F$F$%'%%%(%$$&E'%%D(&&)%D&$'#&F$''&&'$&$$%$(&&&&&$&'$E$%&$%'%&$$%*%$$()$'%%%'''$'&'%($'$G%'&'&$$$*%EE&$$%$%%%&%$&$')'*'%'*(&(&'&%&($%%&%&&%%&(''''&$'%%&%'$F%$$(#F$&$F$($F$-'&%&(%E%#(%%%'$'$&$F&&%&%)%%'$'$'%E&%%'%'$(%'$'%'%'%'%'&'%'$%'&%('$'%&%'($&%'&)$$(%'&%%%%$$&%(%&($%%$&'&'''$%%E$$(%'%D$''$($%$&$$,-'(./%(-,+(.(-(-%%%-$'%&%$$()'$'$'&%%&%&&D&&%($&'%%)$'$(%E%$%%&%($$(%'%%'$'$''$)$$#)$'$$%$%%&&%&%$&&%&%%&%&&%)%&%$$&'$'$$'%''$(%E%%%%'%)'$%%$E&&$'%'&$%)(+E$$'($($%$&&&$'$&$'$&$'$&%&'&'$'$/&&%)%%&%%$&$'D$(%$&$'%%E$()&&$$'(D&%(D%&($(&+%'$($(&+%%$&&($&$$'$F%'%'%'$&'$%0+&&%$%&$&&&$'&&'&%'$&'&'&&)%+$)&,$'%'%($%%')'*'%'*(&(&'&%$%%%$F$F$F$&$&&'&&$'&&'(%&'&'&%'$&'&&)%+$)&,$'%'%($$'%''$(%%'D'#)%$$&$(%'%$$&$($E$(('&%(&($%,(&&&%&&&E&$'E&($)%($%%$&%$&&&&&D'&%%$($'%)+'+'/%+$+(0%&&&$&(&'&%&'%)$F&$%&%'$'%1*-#'$&D(%%$'&&D'%$$'%'%&$(%DD($''$%&$()%&&%&$'E$$'%E$)%,%.,(%&%%'$'&%+$()%&&%&%&$F$'%'%%'$$'E%$)#'$&'$$'$(%+&(&*&&'$'(&$'%&('K/D(J/D&('..($%$'$%&&&%%'%'&$$E$'$G'D$F$'$'$F%G(D&F(D$)#($(&%($%'$E$F$$$$%'$F#'%&%%$'$E$'%&$$$'%&$&$&$'%E&&%'$'%&$F%'$(%&$&$(C)&$$'%$D%$E$&$F$F$&E%#)$(%$$&$(%%$E$&$)$F$F$%%%0@0000H8H40H000047P00P@001000@0B0HP@:H9T8P000LB8d@800@I0<110000QQ8400P10030005940@410020000Q02000@0200000@P0101@8000440400000000808000000000@00000000P`0000000040400@0004<000000000008000030000000000P020T400020@0@00000000000000000000000000P0000000400400000400220080000100000000000000000P000000000000P000000@00402000000000@00000000000000000000040000000000000", "Æ&ÁĂÂА𝔄ÀΑĀ⩓Ą𝔸⁡Å𝒜≔ÃÄ∖⫧⌆Б∵ℬΒ𝔅𝔹˘ℬ≎Ч©Ć⋒ⅅℭČÇĈ∰Ċ¸·ℭΧ⊙⊖⊕⊗∲”’∷⩴≡∯∮ℂ∐∳⨯𝒞⋓≍ⅅ⤑ЂЅЏ‡↡⫤ĎД∇Δ𝔇´˙˝`˜⋄ⅆ𝔻¨⃜≐∯¨⇓⇐⇔⫤⟸⟺⟹⇒⊨⇑⇕∥↓⤓⇵̑⥐⥞↽⥖⥟⇁⥗⊤↧⇓𝒟ĐŊÐÉĚÊЭĖ𝔈È∈Ē◻▫Ę𝔼Ε⩵≂⇌ℰ⩳ΗË∃ⅇФ𝔉◼▪𝔽∀ℱℱЃ>ΓϜĞĢĜГĠ𝔊⋙𝔾≥⋛≧⪢≷⩾≳𝒢≫Ъˇ^Ĥℌℋℍ─ℋĦ≎≏ЕĲЁÍÎИİℑÌℑĪⅈ⇒∬∫⋂⁣⁢Į𝕀ΙℐĨІÏĴЙ𝔍𝕁𝒥ЈЄХЌΚĶК𝔎𝕂𝒦Љ<ĹΛ⟪ℒ↞ĽĻЛ⟨←⇤⇆⌈⟦⥡⇃⥙⌊↔⥎⊣↤⥚⊲⧏⊴⥑⥠↿⥘↼⥒⇐⇔⋚≦≶⪡⩽≲𝔏⋘⇚Ŀ⟵⟷⟶⟸⟺⟹𝕃↙↘ℒ↰Ł≪⤅М ℳ𝔐∓𝕄ℳΜЊŃŇŅН​​​​≫≪\n𝔑⁠\xA0ℕ⫬≢≭∦∉≠≂̸∄≯≱≧̸≫̸≹⩾̸≵≎̸≏̸⋪⧏̸⋬≮≰≸≪̸⩽̸≴⪢̸⪡̸⊀⪯̸⋠∌⋫⧐̸⋭⊏̸⋢⊐̸⋣⊂⃒⊈⊁⪰̸⋡≿̸⊃⃒⊉≁≄≇≉∤𝒩ÑΝŒÓÔОŐ𝔒ÒŌΩΟ𝕆“‘⩔𝒪ØÕ⨷Ö‾⏞⎴⏜∂П𝔓ΦΠ±ℌℙ⪻≺⪯≼≾″∏∷∝𝒫Ψ\"𝔔ℚ𝒬⤐®Ŕ⟫↠⤖ŘŖРℜ∋⇋⥯ℜΡ⟩→⇥⇄⌉⟧⥝⇂⥕⌋⊢↦⥛⊳⧐⊵⥏⥜↾⥔⇀⥓⇒ℝ⥰⇛ℛ↱⧴ЩШЬŚ⪼ŠŞŜС𝔖↓←→↑Σ∘𝕊√□⊓⊏⊑⊐⊒⊔𝒮⋆⋐⋐⊆≻⪰≽≿∋∑⋑⊃⊇⋑Þ™ЋЦ	ΤŤŢТ𝔗∴Θ   ∼≃≅≈𝕋⃛𝒯ŦÚ↟⥉ЎŬÛУŰ𝔘ÙŪ_⏟⎵⏝⋃⊎Ų𝕌↑⤒⇅↕⥮⊥↥⇑⇕↖↗ϒΥŮ𝒰ŨÜ⊫⫫В⊩⫦⋁‖‖∣|❘≀ 𝔙𝕍𝒱⊪Ŵ⋀𝔚𝕎𝒲𝔛Ξ𝕏𝒳ЯЇЮÝŶЫ𝔜𝕐𝒴ŸЖŹŽЗŻ​Ζℨℤ𝒵áă∾∾̳∿â´аæ⁡𝔞àℵℵαā⨿&∧⩕⩜⩘⩚∠⦤∠∡⦨⦩⦪⦫⦬⦭⦮⦯∟⊾⦝∢Å⍼ą𝕒≈⩰⩯≊≋'≈≊å𝒶*≈≍ãä∳⨑⫭≌϶‵∽⋍⊽⌅⌅⎵⎶≌б„∵∵⦰϶ℬβℶ≬𝔟⋂◯⋃⨀⨁⨂⨆★▽△⨄⋁⋀⤍⧫▪▴▾◂▸␣▒░▓█=⃥≡⃥⌐𝕓⊥⊥⋈╗╔╖╓═╦╩╤╧╝╚╜╙║╬╣╠╫╢╟⧉╕╒┐┌─╥╨┬┴⊟⊞⊠╛╘┘└│╪╡╞┼┤├‵˘¦𝒷⁏∽⋍\\⧅⟈••≎⪮≏≏ć∩⩄⩉⩋⩇⩀∩︀⁁ˇ⩍čçĉ⩌⩐ċ¸⦲¢·𝔠ч✓✓χ○⧃ˆ≗↺↻®Ⓢ⊛⊚⊝≗⨐⫯⧂♣♣:≔≔,@∁∘∁ℂ≅⩭∮𝕔∐©℗↵✗𝒸⫏⫑⫐⫒⋯⤸⤵⋞⋟↶⤽∪⩈⩆⩊⊍⩅∪︀↷⤼⋞⋟⋎⋏¤↶↷⋎⋏∲∱⌭⇓⥥†ℸ↓‐⊣⤏˝ďдⅆ‡⇊⩷°δ⦱⥿𝔡⇃⇂⋄⋄♦♦¨ϝ⋲÷÷⋇⋇ђ⌞⌍$𝕕˙≐≑∸∔⊡⌆↓⇊⇃⇂⤐⌟⌌𝒹ѕ⧶đ⋱▿▾⇵⥯⦦џ⟿⩷≑é⩮ě≖ê≕эėⅇ≒𝔢⪚è⪖⪘⪙⏧ℓ⪕⪗ē∅∅∅   ŋ ę𝕖⋕⧣⩱εεϵ≖≕≂⪖⪕=≟≡⩸⧥≓⥱ℯ≐≂ηðë€!∃ℰⅇ≒ф♀ﬃﬀﬄ𝔣ﬁfj♭ﬂ▱ƒ𝕗∀⋔⫙⨍½⅓¼⅕⅙⅛⅔⅖¾⅗⅜⅘⅚⅝⅞⁄⌢𝒻≧⪌ǵγϝ⪆ğĝгġ≥⋛≥≧⩾⩾⪩⪀⪂⪄⋛︀⪔𝔤≫⋙ℷѓ≷⪒⪥⪤≩⪊⪊⪈⪈≩⋧𝕘`ℊ≳⪎⪐>⪧⩺⋗⦕⩼⪆⥸⋗⋛⪌≷≳≩︀≩︀⇔ ½ℋъ↔⥈↭ℏĥ♥♥…⊹𝔥⤥⤦⇿∻↩↪𝕙―𝒽ℏħ⁃‐í⁣îие¡⇔𝔦ìⅈ⨌∭⧜℩ĳīℑℐℑı⊷Ƶ∈℅∞⧝ı∫⊺ℤ⊺⨗⨼ёį𝕚ι⨼¿𝒾∈⋹⋵⋴⋳∈⁢ĩіïĵй𝔧ȷ𝕛𝒿јєκϰķк𝔨ĸхќ𝕜𝓀⇚⇐⤛⤎≦⪋⥢ĺ⦴ℒλ⟨⦑⟨⪅«←⇤⤟⤝↩↫⤹⥳↢⪫⤙⪭⪭︀⤌❲{[⦋⦏⦍ľļ⌈{л⤶“„⥧⥋↲≤←↢↽↼⇇↔⇆⇋↭⋋⋚≤≦⩽⩽⪨⩿⪁⪃⋚︀⪓⪅⋖⋚⪋≶≲⥼⌊𝔩≶⪑↽↼⥪▄љ≪⇇⌞⥫◺ŀ⎰⎰≨⪉⪉⪇⪇≨⋦⟬⇽⟦⟵⟷⟼⟶↫↬⦅𝕝⨭⨴∗_◊◊⧫(⦓⇆⌟⇋⥭‎⊿‹𝓁↰≲⪍⪏[‘‚ł<⪦⩹⋖⋋⋉⥶⩻⦖◃⊴◂⥊⥦≨︀≨︀∺¯♂✠✠↦↦↧↤↥▮⨩м—∡𝔪℧µ∣*⫰·−⊟∸⨪⫛…∓⊧𝕞∓𝓂∾μ⊸⊸⋙̸≫⃒≫̸⇍⇎⋘̸≪⃒≪̸⇏⊯⊮∇ń∠⃒≉⩰̸≋̸ŉ≉♮♮ℕ\xA0≎̸≏̸⩃ňņ≇⩭̸⩂н–≠⇗⤤↗↗≐̸≢⤨≂̸∄∄𝔫≧̸≱≱≧̸⩾̸⩾̸≵≯≯⇎↮⫲∋⋼⋺∋њ⇍≦̸↚‥≰↚↮≰≦̸⩽̸⩽̸≮≴≮⋪⋬∤𝕟¬∉⋹̸⋵̸∉⋷⋶∌∌⋾⋽∦∦⫽⃥∂̸⨔⊀⋠⪯̸⊀⪯̸⇏↛⤳̸↝̸↛⋫⋭⊁⋡⪰̸𝓃∤∦≁≄≄∤∦⋢⋣⊄⫅̸⊈⊂⃒⊈⫅̸⊁⪰̸⊅⫆̸⊉⊃⃒⊉⫆̸≹ñ≸⋪⋬⋫⋭ν#№ ⊭⤄≍⃒⊬≥⃒>⃒⧞⤂≤⃒<⃒⊴⃒⤃⊵⃒∼⃒⇖⤣↖↖⤧Ⓢó⊛⊚ôо⊝ő⨸⊙⦼œ⦿𝔬˛ò⧁⦵Ω∮↺⦾⦻‾⧀ōωο⦶⊖𝕠⦷⦹⊕∨↻⩝ℴℴªº⊶⩖⩗⩛ℴø⊘õ⊗⨶ö⌽∥¶∥⫳⫽∂п%.‰⊥‱𝔭φϕℳ☎π⋔ϖℏℎℏ+⨣⊞⨢∔⨥⩲±⨦⨧±⨕𝕡£≺⪳⪷≼⪯≺⪷≼⪯⪹⪵⋨≾′ℙ⪵⪹⋨∏⌮⌒⌓∝∝≾⊰𝓅ψ 𝔮⨌𝕢⁗𝓆ℍ⨖?≟\"⇛⇒⤜⤏⥤∽̱ŕ√⦳⟩⦒⦥⟩»→⥵⇥⤠⤳⤞↪↬⥅⥴↣↝⤚∶ℚ⤍❳}]⦌⦎⦐řŗ⌉}р⤷⥩””↳ℜℛℜℝ▭®⥽⌋𝔯⇁⇀⥬ρϱ→↣⇁⇀⇄⇌⇉↝⋌˚≓⇄⇌‏⎱⎱⫮⟭⇾⟧⦆𝕣⨮⨵)⦔⨒⇉›𝓇↱]’’⋌⋊▹⊵▸⧎⥨℞ś‚≻⪴⪸š≽⪰şŝ⪶⪺⋩⨓≿с⋅⊡⩦⇘⤥↘↘§;⤩∖∖✶𝔰⌢♯щш∣∥­σςς∼⩪≃≃⪞⪠⪝⪟≆⨤⥲←∖⨳⧤∣⌣⪪⪬⪬︀ь/⧄⌿𝕤♠♠∥⊓⊓︀⊔⊔︀⊏⊑⊏⊑⊐⊒⊐⊒□□▪▪→𝓈∖⌣⋆☆★ϵϕ¯⊂⫅⪽⊆⫃⫁⫋⊊⪿⥹⊂⊆⫅⊊⫋⫇⫕⫓≻⪸≽⪰⪺⪶⋩≿∑♪⊃¹²³⫆⪾⫘⊇⫄⟉⫗⥻⫂⫌⊋⫀⊃⊇⫆⊋⫌⫈⫔⫖⇙⤦↙↙⤪ß⌖τ⎴ťţт⃛⌕𝔱∴∴θϑϑ≈∼ ≈∼þ˜×⊠⨱⨰∭⤨⊤⌶⫱𝕥⫚⤩‴™▵▿◃⊴≜▹⊵◬≜⨺⨹⧍⨻⏢𝓉цћŧ≬↞↠⇑⥣ú↑ўŭûу⇅ű⥮⥾𝔲ù↿↾▀⌜⌜⌏◸ū¨ų𝕦↑↕↿↾⊎υϒυ⇈⌝⌝⌎ů◹𝓊⋰ũ▵▴⇈ü⦧⇕⫨⫩⊨⦜ϵϰ∅ϕϖ∝↕ϱς⊊︀⫋︀⊋︀⫌︀ϑ⊲⊳в⊢∨⊻≚⋮||𝔳⊲⊂⃒⊃⃒𝕧∝⊳𝓋⫋︀⊊︀⫌︀⊋︀⦚ŵ⩟∧≙℘𝔴𝕨℘≀≀𝓌⋂◯⋃▽𝔵⟺⟷ξ⟸⟵⟼⋻⨀𝕩⨁⨂⟹⟶𝓍⨆⨄△⋁⋀ýяŷы¥𝔶ї𝕪𝓎юÿźžзżℨζ𝔷ж⇝𝕫𝓏‍‌"];
	/** Multiplier deriving the first candidate bucket from a key. */
	var BUCKET_HASH_1$1 = 0x9e3779b1;
	/** Multiplier deriving the second candidate bucket from a key. */
	var BUCKET_HASH_2$1 = 0x85ebca6b;
	/** Size of the (c0,c1) class table (10-bit index). */
	var PAIR_TABLE_SIZE$1 = 1024;
	/**
	* Map an alphanumeric char code to 6 bits (1..62); 0 = not alphanumeric.
	* Used for the key's last-character field.
	*/
	var CHAR_REMAP$1 = (() => {
		const remap = /* @__PURE__ */ new Uint8Array(128);
		for (let code = 48; code <= 57; code++) remap[code] = code - 47;
		for (let code = 65; code <= 90; code++) remap[code] = code - 54;
		for (let code = 97; code <= 122; code++) remap[code] = code - 60;
		return remap;
	})();
	/**
	* The exact 32-bit key for a name occurring at `nameStart` with `length`
	* chars. Covers the first two and last two characters plus the length;
	* middle characters are verified separately against the names blob.
	*
	* The hot decoder inlines this computation; tests assert both stay in sync
	* by looking every entity up through the public API.
	* @param text Text containing the name.
	* @param nameStart Index of the name's first character.
	* @param length Length of the name.
	*/
	function exactKey$1(text, nameStart, length) {
		return text.charCodeAt(nameStart) << 25 | text.charCodeAt(nameStart + 1) << 18 | text.charCodeAt(nameStart + length - 2) << 11 | CHAR_REMAP$1[text.charCodeAt(nameStart + length - 1)] << 5 | length;
	}
	/**
	* The 10-bit (c0,c1) class index used by the probe front end. The function
	* was chosen by exhaustive search over load-free mixers for minimal
	* candidate-set collisions on the real entity set.
	* @param c0 First char code of the candidate name.
	* @param c1 Second char code.
	*/
	function pairIndex$1(c0, c1) {
		return (c0 * 3 << 3 ^ c1) & 1023;
	}
	/**
	* First candidate bucket for a key in a table of `buckets` buckets.
	* @param key Exact key.
	* @param buckets Bucket count.
	*/
	function bucketOne$1(key, buckets) {
		return (Math.imul(key, BUCKET_HASH_1$1) >>> 16) * buckets >>> 16;
	}
	/**
	* Second candidate bucket for a key.
	* @param key Exact key.
	* @param buckets Bucket count.
	*/
	function bucketTwo$1(key, buckets) {
		return (Math.imul(key, BUCKET_HASH_2$1) >>> 16) * buckets >>> 16;
	}
	/**
	* Build the lookup structures from a serialized dataset.
	* @param packed Serialized decode data, see `decode-data-format.ts`.
	*/
	function initDecodeData$1(packed) {
		const [data, values] = packed;
		const nameCount = data.charCodeAt(0) - 48 << 6 | data.charCodeAt(1) - 48;
		const suffixesLength = data.charCodeAt(2) - 48 << 6 | data.charCodeAt(3) - 48;
		const buckets = data.charCodeAt(4) - 48 << 6 | data.charCodeAt(5) - 48;
		const metaStart = 6 + suffixesLength;
		const choicesStart = metaStart + 2 * nameCount;
		const slotCount = 2 * buckets;
		const keys = new Int32Array(slotCount);
		const slotMidOff = new Uint16Array(slotCount);
		const slotValue = new Uint16Array(slotCount);
		const lengthBits = new Uint32Array(PAIR_TABLE_SIZE$1);
		const middleOffsets = /* @__PURE__ */ new Map();
		const middles = [];
		let name = "";
		let suffixOffset = 6;
		let valueOffset = 0;
		for (let index = 0; index < nameCount; index++) {
			const meta0 = data.charCodeAt(metaStart + 2 * index) - 35;
			const meta1 = data.charCodeAt(metaStart + 2 * index + 1) - 35;
			const prefixLength = meta0 & 31;
			const length = prefixLength + (meta1 & 31);
			const valueLength = (meta1 >> 5) + 1;
			name = name.slice(0, prefixLength) + data.slice(suffixOffset, suffixOffset + length - prefixLength);
			suffixOffset += length - prefixLength;
			const key = exactKey$1(name, 0, length);
			let slot = 2 * ((data.charCodeAt(choicesStart + Math.floor(index / 6)) - 48 & 1 << index % 6) === 0 ? bucketOne$1 : bucketTwo$1)(key, buckets);
			if (keys[slot] !== 0) slot += 1;
			keys[slot] = key;
			if (length > 4) {
				const middle = name.slice(2, length - 2);
				const existing = middleOffsets.get(middle);
				if (existing === void 0) {
					middleOffsets.set(middle, middles.length);
					slotMidOff[slot] = middles.length;
					for (let middleIndex = 0; middleIndex < middle.length; middleIndex += 2) middles.push(middle.charCodeAt(middleIndex) | middle.charCodeAt(middleIndex + 1) << 16);
				} else slotMidOff[slot] = existing;
			}
			const pair = pairIndex$1(name.charCodeAt(0), name.charCodeAt(1));
			lengthBits[pair] |= length <= 16 ? 1 << length - 2 : 32768;
			if ((meta0 & 32) !== 0) lengthBits[pair] |= 1 << length - 2 + 16;
			slotValue[slot] = valueOffset << 2 | valueLength - 1 | (meta0 & 32) >> 4;
			valueOffset += valueLength;
		}
		return {
			keys,
			buckets,
			slotMidOff,
			slotValue,
			values,
			lengthBits,
			middles: new Uint32Array(middles)
		};
	}
	// \0@oxc-project+runtime@0.164.0/helpers/esm/typeof.js
	function _typeof(o) {
		"@babel/helpers - typeof";
		return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
			return typeof o;
		} : function(o) {
			return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
		}, _typeof(o);
	}
	// \0@oxc-project+runtime@0.164.0/helpers/esm/toPrimitive.js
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
	// \0@oxc-project+runtime@0.164.0/helpers/esm/toPropertyKey.js
	function toPropertyKey(t) {
		var i = toPrimitive(t, "string");
		return "symbol" == _typeof(i) ? i : i + "";
	}
	// \0@oxc-project+runtime@0.164.0/helpers/esm/defineProperty.js
	function _defineProperty(e, r, t) {
		return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
			value: t,
			enumerable: !0,
			configurable: !0,
			writable: !0
		}) : e[r] = t, e;
	}
	// node_modules/parse5/node_modules/entities/dist/decode.js
	var CHAR_NUM$1 = 35;
	var CHAR_SEMI$1 = 59;
	var CHAR_EQUALS$1 = 61;
	var CHAR_ZERO$1 = 48;
	var CHAR_LOWER_A$1 = 97;
	var CHAR_LOWER_X$1 = 120;
	var CHAR_UPPER_A$1 = 65;
	/** Bit that needs to be set to convert an upper case ASCII character to lower case */
	var TO_LOWER_BIT$1 = 32;
	/**
	* Unsigned subtraction trick: (code - lo) >>> 0 wraps negatives to large
	* values, so a single `<=` covers the entire [lo..hi] range check.
	* @param code Code point to check.
	*/
	function isNumber$1(code) {
		return code - CHAR_ZERO$1 >>> 0 <= 9;
	}
	function isAlphaNumeric$1(code) {
		return isNumber$1(code) || (code | TO_LOWER_BIT$1) - CHAR_LOWER_A$1 >>> 0 <= 25;
	}
	/**
	* Checks if the given character is a valid end character for an entity in an attribute.
	*
	* Attribute values that aren't terminated properly aren't parsed, and shouldn't lead to a parser error.
	* See the example in https://html.spec.whatwg.org/multipage/parsing.html#named-character-reference-state
	* @param code Code point to check.
	*/
	function isEntityInAttributeInvalidEnd$1(code) {
		return code === CHAR_EQUALS$1 || isAlphaNumeric$1(code);
	}
	/**
	* Decoding mode for named entities.
	*/
	var DecodingMode$1;
	(function(DecodingMode) {
		/** Entities in text nodes that can end with any character. */
		DecodingMode[DecodingMode["Legacy"] = 0] = "Legacy";
		/** Only allow entities terminated with a semicolon. */
		DecodingMode[DecodingMode["Strict"] = 1] = "Strict";
		/** Entities in attributes have limitations on ending characters. */
		DecodingMode[DecodingMode["Attribute"] = 2] = "Attribute";
	})(DecodingMode$1 || (DecodingMode$1 = {}));
	/** Decode data for HTML entities. */
	var htmlDecode$1 = /* #__PURE__ */ initDecodeData$1(htmlDecodeData$1);
	var htmlKeys$1 = /* #__PURE__ */ (() => htmlDecode$1.keys)();
	var htmlBuckets$1 = /* #__PURE__ */ (() => htmlDecode$1.buckets)();
	var htmlSlotMidOff$1 = /* #__PURE__ */ (() => htmlDecode$1.slotMidOff)();
	var htmlLengthBits$1 = /* #__PURE__ */ (() => htmlDecode$1.lengthBits)();
	var htmlMiddles$1 = /* #__PURE__ */ (() => htmlDecode$1.middles)();
	/** Hoisted for the specialized HTML cores; see `emitHtmlValue`. */
	var htmlSlotValue$1 = /* #__PURE__ */ (() => htmlDecode$1.slotValue)();
	var htmlValues$1 = /* #__PURE__ */ (() => htmlDecode$1.values)();
	/**
	* Find the slot matching `text[start..start+length)`, or -1. A match proves
	* every character of the span (exact key + middle comparison).
	* @param text Input text.
	* @param start Start of the span in `text`.
	* @param length Length of the span.
	*/
	function findSlotHtml$1(text, start, length) {
		const c0 = text.charCodeAt(start);
		const c1 = text.charCodeAt(start + 1);
		const c2 = text.charCodeAt(start + length - 2);
		const c3 = text.charCodeAt(start + length - 1);
		if ((c0 | c1 | c2 | c3) > 127) return -1;
		const key = c0 << 25 | c1 << 18 | c2 << 11 | CHAR_REMAP$1[c3] << 5 | length;
		let slot = 2 * ((Math.imul(key, BUCKET_HASH_1$1) >>> 16) * htmlBuckets$1 >>> 16);
		for (let attempt = 0;; attempt++) {
			if (htmlKeys$1[slot] === key && (length <= 4 || isMidMatchHtml$1(slot, text, start, length))) return slot;
			if (htmlKeys$1[slot + 1] === key && (length <= 4 || isMidMatchHtml$1(slot + 1, text, start, length))) return slot + 1;
			if (attempt === 1) return -1;
			slot = 2 * ((Math.imul(key, BUCKET_HASH_2$1) >>> 16) * htmlBuckets$1 >>> 16);
		}
	}
	/**
	* Compare the middle characters (positions 2..length-3) of the candidate at
	* `slot` against the input. The key already proves the outer characters and
	* the length. Names of length at most four are accepted by the caller.
	* @param slot Slot of the candidate.
	* @param text Input text.
	* @param start Start of the span in `text`.
	* @param length Length of the span.
	*/
	function isMidMatchHtml$1(slot, text, start, length) {
		let wordIndex = htmlSlotMidOff$1[slot];
		let index = start + 2;
		const end = start + length - 2;
		while (index + 1 < end) {
			if ((text.charCodeAt(index) | text.charCodeAt(index + 1) << 16) !== htmlMiddles$1[wordIndex++]) return false;
			index += 2;
		}
		return index === end || text.charCodeAt(index) === (htmlMiddles$1[wordIndex] & 65535);
	}
	/** ASCII digit values; 0xff marks characters outside the hexadecimal range. */
	var numericDigits$1 = /* #__PURE__ */ (() => {
		const digits = (/* @__PURE__ */ new Uint8Array(128)).fill(255);
		for (let digit = 0; digit < 10; digit++) digits[CHAR_ZERO$1 + digit] = digit;
		for (let digit = 0; digit < 6; digit++) {
			digits[CHAR_UPPER_A$1 + digit] = digit + 10;
			digits[CHAR_LOWER_A$1 + digit] = digit + 10;
		}
		return digits;
	})();
	/**
	* Find the longest legacy (semicolon-less) match for the name starting at
	* `start`, using the per-class legacy length bits. Returns
	* `slot << 3 | matchLength`, or -1 if there is no match. Only called after
	* the exact probes failed (the miss path).
	* @param input Input text.
	* @param start Start of the name.
	* @param maxLength Number of available run characters.
	*/
	function findLegacySlot$1(input, start, maxLength) {
		let legacy = htmlLengthBits$1[pairIndex$1(input.charCodeAt(start), input.charCodeAt(start + 1))] >>> 16 & 31;
		while (legacy !== 0) {
			const top = 31 - Math.clz32(legacy);
			legacy ^= 1 << top;
			if (top + 2 > maxLength) continue;
			const slot = findSlotHtml$1(input, start, top + 2);
			if (slot >= 0 && (htmlSlotValue$1[slot] & 2) !== 0) return slot << 3 | top + 2;
		}
		return -1;
	}
	/**
	* Match a class containing long names without probing all its shorter lengths.
	* The 32-character window bounds the scan even for invalid or unterminated runs.
	* Returns `(slot << 6) | consumed`, excluding the `&`, or -1 on a miss.
	* @param input Input containing the candidate name.
	* @param start Start of the name.
	* @param mode Decoding mode, including the rules for legacy matches.
	*/
	function findLongClassMatch$1(input, start, mode) {
		const length = input.slice(start, start + 32).indexOf(";");
		if (length - 2 >>> 0 <= 29) {
			const slot = findSlotHtml$1(input, start, length);
			if (slot >= 0) return slot << 6 | length + 1;
		}
		if (mode !== DecodingMode$1.Strict) {
			const packed = findLegacySlot$1(input, start, Math.min(31, input.length - start));
			if (packed >= 0) {
				const length = packed & 7;
				if (mode !== DecodingMode$1.Attribute || start + length >= input.length || !isEntityInAttributeInvalidEnd$1(input.charCodeAt(start + length))) return packed >> 3 << 6 | length;
			}
		}
		return -1;
	}
	var STATE_ENTITY_START = 0;
	var STATE_NUMERIC_START = 1;
	var STATE_NUMERIC_DECIMAL = 2;
	var STATE_NUMERIC_HEX = 3;
	var STATE_NAMED_ENTITY = 4;
	/**
	* Token decoder with support of writing partial entities; the shared base
	* of `HtmlEntityDecoder` and `XmlEntityDecoder`. Numeric entities are
	* identical in both document types and are handled here; named entities are
	* left to the subclasses.
	*
	* The decoder is driven by a tokenizer: after a `&`, write the following
	* input (possibly in chunks). `write` returns the number of characters
	* consumed once the entity is decided, or -1 while more input is needed.
	* Rejection may surface later than strictly possible (the decoder buffers
	* until a terminator or the name-length limit), but emitted code points,
	* consumed counts, and final return values are exact.
	*/
	var EntityDecoderBase = class {
		constructor(
		/**
		* The function that is called when a codepoint is decoded.
		*
		* For multi-byte named entities, this will be called multiple times,
		* with the second codepoint, and the same `consumed` value.
		* @param codepoint The decoded codepoint.
		* @param consumed The number of bytes consumed by the decoder.
		*/
		emitCodePoint, 
		/** An object that is used to produce errors. */
		errors) {
			_defineProperty(this, "emitCodePoint", void 0);
			_defineProperty(this, "errors", void 0);
			_defineProperty(this, "state", STATE_ENTITY_START);
			_defineProperty(this, "consumed", 1);
			_defineProperty(this, "result", 0);
			_defineProperty(this, "decodeMode", DecodingMode$1.Strict);
			_defineProperty(this, "replaceNumericCodePoint", replaceCodePoint$1);
			this.emitCodePoint = emitCodePoint;
			this.errors = errors;
		}
		/**
		* Switches between the numeric decimal and hexadecimal states.
		*
		* Equivalent to the `Numeric character reference state` in the HTML spec.
		* @param input The string containing the entity (or a continuation of the entity).
		* @param offset The current offset.
		* @returns The number of characters that were consumed, or -1 if the entity is incomplete.
		*/
		stateNumericStart(input, offset) {
			if (offset >= input.length) return -1;
			if ((input.charCodeAt(offset) | TO_LOWER_BIT$1) === CHAR_LOWER_X$1) {
				this.state = STATE_NUMERIC_HEX;
				this.consumed += 1;
				return this.stateNumericHex(input, offset + 1);
			}
			this.state = STATE_NUMERIC_DECIMAL;
			return this.stateNumericDecimal(input, offset);
		}
		/**
		* Parses a hexadecimal numeric entity.
		*
		* Equivalent to the `Hexadecimal character reference state` in the HTML spec.
		* @param input The string containing the entity (or a continuation of the entity).
		* @param offset The current offset.
		* @returns The number of characters that were consumed, or -1 if the entity is incomplete.
		*/
		stateNumericHex(input, offset) {
			const inputLength = input.length;
			let { result, consumed } = this;
			let index = offset;
			while (index < inputLength) {
				const char = input.charCodeAt(index);
				const digit = numericDigits$1[char];
				if (digit <= 15) result = result * 16 + digit;
				else {
					this.result = result;
					this.consumed = consumed;
					return this.emitNumericEntity(char, 3);
				}
				consumed += 1;
				index += 1;
			}
			this.result = result;
			this.consumed = consumed;
			return -1;
		}
		/**
		* Parses a decimal numeric entity.
		*
		* Equivalent to the `Decimal character reference state` in the HTML spec.
		* @param input The string containing the entity (or a continuation of the entity).
		* @param offset The current offset.
		* @returns The number of characters that were consumed, or -1 if the entity is incomplete.
		*/
		stateNumericDecimal(input, offset) {
			const inputLength = input.length;
			let { result, consumed } = this;
			let index = offset;
			while (index < inputLength) {
				const digit = input.charCodeAt(index) - CHAR_ZERO$1;
				if (digit >>> 0 > 9) {
					this.result = result;
					this.consumed = consumed;
					return this.emitNumericEntity(digit + CHAR_ZERO$1, 2);
				}
				result = result * 10 + digit;
				consumed += 1;
				index += 1;
			}
			this.result = result;
			this.consumed = consumed;
			return -1;
		}
		/**
		* Validate and emit a numeric entity.
		*
		* Implements the logic from the `Hexadecimal character reference start
		* state` and `Numeric character reference end state` in the HTML spec.
		* @param lastCp The last code point of the entity. Used to see if the
		*               entity was terminated with a semicolon.
		* @param expectedLength The minimum number of characters that should be
		*                       consumed. Used to validate that at least one digit
		*                       was consumed.
		* @returns The number of characters that were consumed.
		*/
		emitNumericEntity(lastCp, expectedLength) {
			if (this.consumed <= expectedLength) {
				var _this$errors;
				(_this$errors = this.errors) === null || _this$errors === void 0 || _this$errors.absenceOfDigitsInNumericCharacterReference(this.consumed);
				return 0;
			}
			if (lastCp === CHAR_SEMI$1) this.consumed += 1;
			else if (this.decodeMode === DecodingMode$1.Strict) return 0;
			this.emitCodePoint(this.replaceNumericCodePoint(this.result), this.consumed);
			if (this.errors) {
				if (lastCp !== CHAR_SEMI$1) this.errors.missingSemicolonAfterCharacterReference();
				this.errors.validateNumericCharacterReference(this.result);
			}
			return this.consumed;
		}
		/**
		* Resets the instance to make it reusable.
		* @param decodeMode Entity decoding mode to use.
		*/
		startEntity(decodeMode) {
			this.decodeMode = decodeMode;
			this.state = STATE_ENTITY_START;
			this.result = 0;
			this.consumed = 1;
		}
		/**
		* Write an entity to the decoder. This can be called multiple times with partial entities.
		* If the entity is incomplete, the decoder will return -1.
		* @param input The string containing the entity (or a continuation of the entity).
		* @param offset The offset at which the entity begins. Should be 0 if this is not the first call.
		* @returns The number of characters that were consumed, or -1 if the entity is incomplete.
		*/
		write(input, offset) {
			switch (this.state) {
				case STATE_ENTITY_START:
					if (input.charCodeAt(offset) === CHAR_NUM$1) {
						this.state = STATE_NUMERIC_START;
						this.consumed += 1;
						return this.stateNumericStart(input, offset + 1);
					}
					this.state = STATE_NAMED_ENTITY;
					return this.stateNamedEntity(input, offset);
				case STATE_NUMERIC_START: return this.stateNumericStart(input, offset);
				case STATE_NUMERIC_DECIMAL: return this.stateNumericDecimal(input, offset);
				case STATE_NUMERIC_HEX: return this.stateNumericHex(input, offset);
				default: return this.stateNamedEntity(input, offset);
			}
		}
		/**
		* Signal to the parser that the end of the input was reached.
		*
		* Remaining data will be emitted and relevant errors will be produced.
		* @returns The number of characters consumed.
		*/
		end() {
			switch (this.state) {
				case STATE_NAMED_ENTITY: return this.endNamedEntity();
				case STATE_NUMERIC_DECIMAL: return this.emitNumericEntity(0, 2);
				case STATE_NUMERIC_HEX: return this.emitNumericEntity(0, 3);
				case STATE_NUMERIC_START:
					var _this$errors2;
					(_this$errors2 = this.errors) === null || _this$errors2 === void 0 || _this$errors2.absenceOfDigitsInNumericCharacterReference(this.consumed);
					return 0;
				default: return 0;
			}
		}
	};
	/**
	* Streaming decoder for HTML entities.
	*
	* When the entity fits inside the current chunk (the common case), the
	* lookup runs directly on the chunk via the same length-probe scheme as the
	* synchronous decoder; chunk-boundary runs use a reusable character buffer.
	*/
	var HtmlEntityDecoder = class extends EntityDecoderBase {
		constructor(..._args) {
			super(..._args);
			_defineProperty(this, "runLength", 0);
			_defineProperty(this, "nameBuffer", /* @__PURE__ */ new Uint8Array(32));
		}
		/**
		* Emit the replacement for a matched slot. Values are at most two
		* UTF-16 code units; like previous versions, each unit is emitted as
		* its own callback (surrogate halves included).
		* @param slot The matched slot.
		*/
		emitSlot(slot) {
			const packed = htmlSlotValue$1[slot];
			const off = packed >> 2;
			this.emitCodePoint(htmlValues$1.charCodeAt(off), this.consumed);
			if ((packed & 1) !== 0) this.emitCodePoint(htmlValues$1.charCodeAt(off + 1), this.consumed);
		}
		startEntity(decodeMode) {
			super.startEntity(decodeMode);
			this.runLength = 0;
		}
		stateNamedEntity(input, offset) {
			const inputLength = input.length;
			if (this.runLength === 0 && offset + 17 <= inputLength) {
				const bits = htmlLengthBits$1[pairIndex$1(input.charCodeAt(offset), input.charCodeAt(offset + 1))];
				if ((bits & 32768) !== 0 && offset + 32 <= inputLength) {
					const packed = findLongClassMatch$1(input, offset, this.decodeMode);
					if (packed >= 0) {
						const length = packed & 63;
						this.consumed = length + 1;
						this.emitSlot(packed >> 6);
						if (input.charCodeAt(offset + length - 1) !== CHAR_SEMI$1) {
							var _this$errors3;
							(_this$errors3 = this.errors) === null || _this$errors3 === void 0 || _this$errors3.missingSemicolonAfterCharacterReference();
						}
						return this.consumed;
					}
					return 0;
				}
				let probed = bits & 32767;
				while (probed !== 0) {
					const low = probed & -probed;
					probed ^= low;
					const length = 33 - Math.clz32(low);
					if (input.charCodeAt(offset + length) === CHAR_SEMI$1) {
						const slot = findSlotHtml$1(input, offset, length);
						if (slot >= 0) {
							this.consumed = length + 2;
							this.emitSlot(slot);
							return this.consumed;
						}
					}
				}
				if ((bits & 32768) === 0) {
					if (this.decodeMode !== DecodingMode$1.Strict) {
						const packed = findLegacySlot$1(input, offset, 31);
						if (packed >= 0) {
							var _this$errors4;
							const matchLength = packed & 7;
							const next = input.charCodeAt(offset + matchLength);
							if (this.decodeMode === DecodingMode$1.Attribute && isEntityInAttributeInvalidEnd$1(next)) return 0;
							this.consumed = matchLength + 1;
							this.emitSlot(packed >> 3);
							(_this$errors4 = this.errors) === null || _this$errors4 === void 0 || _this$errors4.missingSemicolonAfterCharacterReference();
							return this.consumed;
						}
					}
					return 0;
				}
			}
			let index = offset;
			let { runLength } = this;
			let terminator = -1;
			const scanEnd = Math.min(inputLength, offset + 32 - runLength);
			while (index < scanEnd) {
				const char = input.charCodeAt(index);
				if (!isAlphaNumeric$1(char)) {
					terminator = char;
					break;
				}
				this.nameBuffer[runLength++] = char;
				index++;
			}
			if (terminator < 0 && runLength < 32) {
				this.runLength = runLength;
				return -1;
			}
			if (terminator === CHAR_SEMI$1 && runLength - 2 >>> 0 <= 29) {
				const slot = findBufferedHtmlSlot(this.nameBuffer, runLength);
				if (slot >= 0) {
					this.consumed = runLength + 2;
					this.emitSlot(slot);
					return this.consumed;
				}
			}
			if (this.decodeMode !== DecodingMode$1.Strict && runLength >= 2) {
				const packed = findBufferedLegacySlot(this.nameBuffer, runLength);
				if (packed >= 0) {
					var _this$errors5;
					const length = packed & 7;
					const next = length < runLength ? this.nameBuffer[length] : terminator;
					if (this.decodeMode === DecodingMode$1.Attribute && isEntityInAttributeInvalidEnd$1(next)) return 0;
					this.consumed = length + 1;
					this.emitSlot(packed >> 3);
					(_this$errors5 = this.errors) === null || _this$errors5 === void 0 || _this$errors5.missingSemicolonAfterCharacterReference();
					return this.consumed;
				}
			}
			return 0;
		}
		endNamedEntity() {
			var _this$errors6;
			if (this.decodeMode === DecodingMode$1.Strict || this.runLength < 2) return 0;
			const packed = findBufferedLegacySlot(this.nameBuffer, this.runLength);
			if (packed < 0) return 0;
			if (this.decodeMode === DecodingMode$1.Attribute && (packed & 7) < this.runLength) return 0;
			this.consumed = (packed & 7) + 1;
			this.emitSlot(packed >> 3);
			(_this$errors6 = this.errors) === null || _this$errors6 === void 0 || _this$errors6.missingSemicolonAfterCharacterReference();
			return this.consumed;
		}
	};
	/**
	* Find a buffered name. Its characters were already checked as ASCII
	* alphanumerics while scanning, so no outer-character range check is needed.
	* @param buffer Reusable character buffer.
	* @param length Number of characters to match.
	*/
	function findBufferedHtmlSlot(buffer, length) {
		const key = buffer[0] << 25 | buffer[1] << 18 | buffer[length - 2] << 11 | CHAR_REMAP$1[buffer[length - 1]] << 5 | length;
		let slot = 2 * ((Math.imul(key, BUCKET_HASH_1$1) >>> 16) * htmlBuckets$1 >>> 16);
		for (let attempt = 0;; attempt++) {
			if (htmlKeys$1[slot] === key && (length <= 4 || isBufferedMiddle(slot, buffer, length))) return slot;
			if (htmlKeys$1[slot + 1] === key && (length <= 4 || isBufferedMiddle(slot + 1, buffer, length))) return slot + 1;
			if (attempt === 1) return -1;
			slot = 2 * ((Math.imul(key, BUCKET_HASH_2$1) >>> 16) * htmlBuckets$1 >>> 16);
		}
	}
	function isBufferedMiddle(slot, buffer, length) {
		let wordIndex = htmlSlotMidOff$1[slot];
		let index = 2;
		const end = length - 2;
		while (index + 1 < end) {
			if ((buffer[index] | buffer[index + 1] << 16) !== htmlMiddles$1[wordIndex++]) return false;
			index += 2;
		}
		return index === end || buffer[index] === (htmlMiddles$1[wordIndex] & 65535);
	}
	/**
	* Find the longest legacy name in the buffer, packed as `(slot << 3) | length`.
	* @param buffer Reusable character buffer.
	* @param length Number of buffered characters.
	*/
	function findBufferedLegacySlot(buffer, length) {
		let legacy = htmlLengthBits$1[pairIndex$1(buffer[0], buffer[1])] >>> 16 & 31;
		while (legacy !== 0) {
			const top = 31 - Math.clz32(legacy);
			legacy ^= 1 << top;
			if (top + 2 > length) continue;
			const slot = findBufferedHtmlSlot(buffer, top + 2);
			if (slot >= 0 && (htmlSlotValue$1[slot] & 2) !== 0) return slot << 3 | top + 2;
		}
		return -1;
	}
	// node_modules/parse5/dist/common/html.js
	/** All valid namespaces in HTML. */
	var NS;
	(function(NS) {
		NS["HTML"] = "http://www.w3.org/1999/xhtml";
		NS["MATHML"] = "http://www.w3.org/1998/Math/MathML";
		NS["SVG"] = "http://www.w3.org/2000/svg";
		NS["XLINK"] = "http://www.w3.org/1999/xlink";
		NS["XML"] = "http://www.w3.org/XML/1998/namespace";
		NS["XMLNS"] = "http://www.w3.org/2000/xmlns/";
	})(NS || (NS = {}));
	var ATTRS;
	(function(ATTRS) {
		ATTRS["TYPE"] = "type";
		ATTRS["ACTION"] = "action";
		ATTRS["ENCODING"] = "encoding";
		ATTRS["PROMPT"] = "prompt";
		ATTRS["NAME"] = "name";
		ATTRS["COLOR"] = "color";
		ATTRS["FACE"] = "face";
		ATTRS["SIZE"] = "size";
	})(ATTRS || (ATTRS = {}));
	/**
	* The mode of the document.
	*
	* @see {@link https://dom.spec.whatwg.org/#concept-document-limited-quirks}
	*/
	var DOCUMENT_MODE;
	(function(DOCUMENT_MODE) {
		DOCUMENT_MODE["NO_QUIRKS"] = "no-quirks";
		DOCUMENT_MODE["QUIRKS"] = "quirks";
		DOCUMENT_MODE["LIMITED_QUIRKS"] = "limited-quirks";
	})(DOCUMENT_MODE || (DOCUMENT_MODE = {}));
	var TAG_NAMES;
	(function(TAG_NAMES) {
		TAG_NAMES["A"] = "a";
		TAG_NAMES["ADDRESS"] = "address";
		TAG_NAMES["ANNOTATION_XML"] = "annotation-xml";
		TAG_NAMES["APPLET"] = "applet";
		TAG_NAMES["AREA"] = "area";
		TAG_NAMES["ARTICLE"] = "article";
		TAG_NAMES["ASIDE"] = "aside";
		TAG_NAMES["B"] = "b";
		TAG_NAMES["BASE"] = "base";
		TAG_NAMES["BASEFONT"] = "basefont";
		TAG_NAMES["BGSOUND"] = "bgsound";
		TAG_NAMES["BIG"] = "big";
		TAG_NAMES["BLOCKQUOTE"] = "blockquote";
		TAG_NAMES["BODY"] = "body";
		TAG_NAMES["BR"] = "br";
		TAG_NAMES["BUTTON"] = "button";
		TAG_NAMES["CAPTION"] = "caption";
		TAG_NAMES["CENTER"] = "center";
		TAG_NAMES["CODE"] = "code";
		TAG_NAMES["COL"] = "col";
		TAG_NAMES["COLGROUP"] = "colgroup";
		TAG_NAMES["DD"] = "dd";
		TAG_NAMES["DESC"] = "desc";
		TAG_NAMES["DETAILS"] = "details";
		TAG_NAMES["DIALOG"] = "dialog";
		TAG_NAMES["DIR"] = "dir";
		TAG_NAMES["DIV"] = "div";
		TAG_NAMES["DL"] = "dl";
		TAG_NAMES["DT"] = "dt";
		TAG_NAMES["EM"] = "em";
		TAG_NAMES["EMBED"] = "embed";
		TAG_NAMES["FIELDSET"] = "fieldset";
		TAG_NAMES["FIGCAPTION"] = "figcaption";
		TAG_NAMES["FIGURE"] = "figure";
		TAG_NAMES["FONT"] = "font";
		TAG_NAMES["FOOTER"] = "footer";
		TAG_NAMES["FOREIGN_OBJECT"] = "foreignObject";
		TAG_NAMES["FORM"] = "form";
		TAG_NAMES["FRAME"] = "frame";
		TAG_NAMES["FRAMESET"] = "frameset";
		TAG_NAMES["H1"] = "h1";
		TAG_NAMES["H2"] = "h2";
		TAG_NAMES["H3"] = "h3";
		TAG_NAMES["H4"] = "h4";
		TAG_NAMES["H5"] = "h5";
		TAG_NAMES["H6"] = "h6";
		TAG_NAMES["HEAD"] = "head";
		TAG_NAMES["HEADER"] = "header";
		TAG_NAMES["HGROUP"] = "hgroup";
		TAG_NAMES["HR"] = "hr";
		TAG_NAMES["HTML"] = "html";
		TAG_NAMES["I"] = "i";
		TAG_NAMES["IMG"] = "img";
		TAG_NAMES["IMAGE"] = "image";
		TAG_NAMES["INPUT"] = "input";
		TAG_NAMES["IFRAME"] = "iframe";
		TAG_NAMES["KEYGEN"] = "keygen";
		TAG_NAMES["LABEL"] = "label";
		TAG_NAMES["LI"] = "li";
		TAG_NAMES["LINK"] = "link";
		TAG_NAMES["LISTING"] = "listing";
		TAG_NAMES["MAIN"] = "main";
		TAG_NAMES["MALIGNMARK"] = "malignmark";
		TAG_NAMES["MARQUEE"] = "marquee";
		TAG_NAMES["MATH"] = "math";
		TAG_NAMES["MENU"] = "menu";
		TAG_NAMES["META"] = "meta";
		TAG_NAMES["MGLYPH"] = "mglyph";
		TAG_NAMES["MI"] = "mi";
		TAG_NAMES["MO"] = "mo";
		TAG_NAMES["MN"] = "mn";
		TAG_NAMES["MS"] = "ms";
		TAG_NAMES["MTEXT"] = "mtext";
		TAG_NAMES["NAV"] = "nav";
		TAG_NAMES["NOBR"] = "nobr";
		TAG_NAMES["NOFRAMES"] = "noframes";
		TAG_NAMES["NOEMBED"] = "noembed";
		TAG_NAMES["NOSCRIPT"] = "noscript";
		TAG_NAMES["OBJECT"] = "object";
		TAG_NAMES["OL"] = "ol";
		TAG_NAMES["OPTGROUP"] = "optgroup";
		TAG_NAMES["OPTION"] = "option";
		TAG_NAMES["P"] = "p";
		TAG_NAMES["PARAM"] = "param";
		TAG_NAMES["PLAINTEXT"] = "plaintext";
		TAG_NAMES["PRE"] = "pre";
		TAG_NAMES["RB"] = "rb";
		TAG_NAMES["RP"] = "rp";
		TAG_NAMES["RT"] = "rt";
		TAG_NAMES["RTC"] = "rtc";
		TAG_NAMES["RUBY"] = "ruby";
		TAG_NAMES["S"] = "s";
		TAG_NAMES["SCRIPT"] = "script";
		TAG_NAMES["SEARCH"] = "search";
		TAG_NAMES["SECTION"] = "section";
		TAG_NAMES["SELECT"] = "select";
		TAG_NAMES["SOURCE"] = "source";
		TAG_NAMES["SMALL"] = "small";
		TAG_NAMES["SPAN"] = "span";
		TAG_NAMES["STRIKE"] = "strike";
		TAG_NAMES["STRONG"] = "strong";
		TAG_NAMES["STYLE"] = "style";
		TAG_NAMES["SUB"] = "sub";
		TAG_NAMES["SUMMARY"] = "summary";
		TAG_NAMES["SUP"] = "sup";
		TAG_NAMES["TABLE"] = "table";
		TAG_NAMES["TBODY"] = "tbody";
		TAG_NAMES["TEMPLATE"] = "template";
		TAG_NAMES["TEXTAREA"] = "textarea";
		TAG_NAMES["TFOOT"] = "tfoot";
		TAG_NAMES["TD"] = "td";
		TAG_NAMES["TH"] = "th";
		TAG_NAMES["THEAD"] = "thead";
		TAG_NAMES["TITLE"] = "title";
		TAG_NAMES["TR"] = "tr";
		TAG_NAMES["TRACK"] = "track";
		TAG_NAMES["TT"] = "tt";
		TAG_NAMES["U"] = "u";
		TAG_NAMES["UL"] = "ul";
		TAG_NAMES["SVG"] = "svg";
		TAG_NAMES["VAR"] = "var";
		TAG_NAMES["WBR"] = "wbr";
		TAG_NAMES["XMP"] = "xmp";
	})(TAG_NAMES || (TAG_NAMES = {}));
	/**
	* Tag IDs are numeric IDs for known tag names.
	*
	* We use tag IDs to improve the performance of tag name comparisons.
	*/
	var TAG_ID;
	(function(TAG_ID) {
		TAG_ID[TAG_ID["UNKNOWN"] = 0] = "UNKNOWN";
		TAG_ID[TAG_ID["A"] = 1] = "A";
		TAG_ID[TAG_ID["ADDRESS"] = 2] = "ADDRESS";
		TAG_ID[TAG_ID["ANNOTATION_XML"] = 3] = "ANNOTATION_XML";
		TAG_ID[TAG_ID["APPLET"] = 4] = "APPLET";
		TAG_ID[TAG_ID["AREA"] = 5] = "AREA";
		TAG_ID[TAG_ID["ARTICLE"] = 6] = "ARTICLE";
		TAG_ID[TAG_ID["ASIDE"] = 7] = "ASIDE";
		TAG_ID[TAG_ID["B"] = 8] = "B";
		TAG_ID[TAG_ID["BASE"] = 9] = "BASE";
		TAG_ID[TAG_ID["BASEFONT"] = 10] = "BASEFONT";
		TAG_ID[TAG_ID["BGSOUND"] = 11] = "BGSOUND";
		TAG_ID[TAG_ID["BIG"] = 12] = "BIG";
		TAG_ID[TAG_ID["BLOCKQUOTE"] = 13] = "BLOCKQUOTE";
		TAG_ID[TAG_ID["BODY"] = 14] = "BODY";
		TAG_ID[TAG_ID["BR"] = 15] = "BR";
		TAG_ID[TAG_ID["BUTTON"] = 16] = "BUTTON";
		TAG_ID[TAG_ID["CAPTION"] = 17] = "CAPTION";
		TAG_ID[TAG_ID["CENTER"] = 18] = "CENTER";
		TAG_ID[TAG_ID["CODE"] = 19] = "CODE";
		TAG_ID[TAG_ID["COL"] = 20] = "COL";
		TAG_ID[TAG_ID["COLGROUP"] = 21] = "COLGROUP";
		TAG_ID[TAG_ID["DD"] = 22] = "DD";
		TAG_ID[TAG_ID["DESC"] = 23] = "DESC";
		TAG_ID[TAG_ID["DETAILS"] = 24] = "DETAILS";
		TAG_ID[TAG_ID["DIALOG"] = 25] = "DIALOG";
		TAG_ID[TAG_ID["DIR"] = 26] = "DIR";
		TAG_ID[TAG_ID["DIV"] = 27] = "DIV";
		TAG_ID[TAG_ID["DL"] = 28] = "DL";
		TAG_ID[TAG_ID["DT"] = 29] = "DT";
		TAG_ID[TAG_ID["EM"] = 30] = "EM";
		TAG_ID[TAG_ID["EMBED"] = 31] = "EMBED";
		TAG_ID[TAG_ID["FIELDSET"] = 32] = "FIELDSET";
		TAG_ID[TAG_ID["FIGCAPTION"] = 33] = "FIGCAPTION";
		TAG_ID[TAG_ID["FIGURE"] = 34] = "FIGURE";
		TAG_ID[TAG_ID["FONT"] = 35] = "FONT";
		TAG_ID[TAG_ID["FOOTER"] = 36] = "FOOTER";
		TAG_ID[TAG_ID["FOREIGN_OBJECT"] = 37] = "FOREIGN_OBJECT";
		TAG_ID[TAG_ID["FORM"] = 38] = "FORM";
		TAG_ID[TAG_ID["FRAME"] = 39] = "FRAME";
		TAG_ID[TAG_ID["FRAMESET"] = 40] = "FRAMESET";
		TAG_ID[TAG_ID["H1"] = 41] = "H1";
		TAG_ID[TAG_ID["H2"] = 42] = "H2";
		TAG_ID[TAG_ID["H3"] = 43] = "H3";
		TAG_ID[TAG_ID["H4"] = 44] = "H4";
		TAG_ID[TAG_ID["H5"] = 45] = "H5";
		TAG_ID[TAG_ID["H6"] = 46] = "H6";
		TAG_ID[TAG_ID["HEAD"] = 47] = "HEAD";
		TAG_ID[TAG_ID["HEADER"] = 48] = "HEADER";
		TAG_ID[TAG_ID["HGROUP"] = 49] = "HGROUP";
		TAG_ID[TAG_ID["HR"] = 50] = "HR";
		TAG_ID[TAG_ID["HTML"] = 51] = "HTML";
		TAG_ID[TAG_ID["I"] = 52] = "I";
		TAG_ID[TAG_ID["IMG"] = 53] = "IMG";
		TAG_ID[TAG_ID["IMAGE"] = 54] = "IMAGE";
		TAG_ID[TAG_ID["INPUT"] = 55] = "INPUT";
		TAG_ID[TAG_ID["IFRAME"] = 56] = "IFRAME";
		TAG_ID[TAG_ID["KEYGEN"] = 57] = "KEYGEN";
		TAG_ID[TAG_ID["LABEL"] = 58] = "LABEL";
		TAG_ID[TAG_ID["LI"] = 59] = "LI";
		TAG_ID[TAG_ID["LINK"] = 60] = "LINK";
		TAG_ID[TAG_ID["LISTING"] = 61] = "LISTING";
		TAG_ID[TAG_ID["MAIN"] = 62] = "MAIN";
		TAG_ID[TAG_ID["MALIGNMARK"] = 63] = "MALIGNMARK";
		TAG_ID[TAG_ID["MARQUEE"] = 64] = "MARQUEE";
		TAG_ID[TAG_ID["MATH"] = 65] = "MATH";
		TAG_ID[TAG_ID["MENU"] = 66] = "MENU";
		TAG_ID[TAG_ID["META"] = 67] = "META";
		TAG_ID[TAG_ID["MGLYPH"] = 68] = "MGLYPH";
		TAG_ID[TAG_ID["MI"] = 69] = "MI";
		TAG_ID[TAG_ID["MO"] = 70] = "MO";
		TAG_ID[TAG_ID["MN"] = 71] = "MN";
		TAG_ID[TAG_ID["MS"] = 72] = "MS";
		TAG_ID[TAG_ID["MTEXT"] = 73] = "MTEXT";
		TAG_ID[TAG_ID["NAV"] = 74] = "NAV";
		TAG_ID[TAG_ID["NOBR"] = 75] = "NOBR";
		TAG_ID[TAG_ID["NOFRAMES"] = 76] = "NOFRAMES";
		TAG_ID[TAG_ID["NOEMBED"] = 77] = "NOEMBED";
		TAG_ID[TAG_ID["NOSCRIPT"] = 78] = "NOSCRIPT";
		TAG_ID[TAG_ID["OBJECT"] = 79] = "OBJECT";
		TAG_ID[TAG_ID["OL"] = 80] = "OL";
		TAG_ID[TAG_ID["OPTGROUP"] = 81] = "OPTGROUP";
		TAG_ID[TAG_ID["OPTION"] = 82] = "OPTION";
		TAG_ID[TAG_ID["P"] = 83] = "P";
		TAG_ID[TAG_ID["PARAM"] = 84] = "PARAM";
		TAG_ID[TAG_ID["PLAINTEXT"] = 85] = "PLAINTEXT";
		TAG_ID[TAG_ID["PRE"] = 86] = "PRE";
		TAG_ID[TAG_ID["RB"] = 87] = "RB";
		TAG_ID[TAG_ID["RP"] = 88] = "RP";
		TAG_ID[TAG_ID["RT"] = 89] = "RT";
		TAG_ID[TAG_ID["RTC"] = 90] = "RTC";
		TAG_ID[TAG_ID["RUBY"] = 91] = "RUBY";
		TAG_ID[TAG_ID["S"] = 92] = "S";
		TAG_ID[TAG_ID["SCRIPT"] = 93] = "SCRIPT";
		TAG_ID[TAG_ID["SEARCH"] = 94] = "SEARCH";
		TAG_ID[TAG_ID["SECTION"] = 95] = "SECTION";
		TAG_ID[TAG_ID["SELECT"] = 96] = "SELECT";
		TAG_ID[TAG_ID["SOURCE"] = 97] = "SOURCE";
		TAG_ID[TAG_ID["SMALL"] = 98] = "SMALL";
		TAG_ID[TAG_ID["SPAN"] = 99] = "SPAN";
		TAG_ID[TAG_ID["STRIKE"] = 100] = "STRIKE";
		TAG_ID[TAG_ID["STRONG"] = 101] = "STRONG";
		TAG_ID[TAG_ID["STYLE"] = 102] = "STYLE";
		TAG_ID[TAG_ID["SUB"] = 103] = "SUB";
		TAG_ID[TAG_ID["SUMMARY"] = 104] = "SUMMARY";
		TAG_ID[TAG_ID["SUP"] = 105] = "SUP";
		TAG_ID[TAG_ID["TABLE"] = 106] = "TABLE";
		TAG_ID[TAG_ID["TBODY"] = 107] = "TBODY";
		TAG_ID[TAG_ID["TEMPLATE"] = 108] = "TEMPLATE";
		TAG_ID[TAG_ID["TEXTAREA"] = 109] = "TEXTAREA";
		TAG_ID[TAG_ID["TFOOT"] = 110] = "TFOOT";
		TAG_ID[TAG_ID["TD"] = 111] = "TD";
		TAG_ID[TAG_ID["TH"] = 112] = "TH";
		TAG_ID[TAG_ID["THEAD"] = 113] = "THEAD";
		TAG_ID[TAG_ID["TITLE"] = 114] = "TITLE";
		TAG_ID[TAG_ID["TR"] = 115] = "TR";
		TAG_ID[TAG_ID["TRACK"] = 116] = "TRACK";
		TAG_ID[TAG_ID["TT"] = 117] = "TT";
		TAG_ID[TAG_ID["U"] = 118] = "U";
		TAG_ID[TAG_ID["UL"] = 119] = "UL";
		TAG_ID[TAG_ID["SVG"] = 120] = "SVG";
		TAG_ID[TAG_ID["VAR"] = 121] = "VAR";
		TAG_ID[TAG_ID["WBR"] = 122] = "WBR";
		TAG_ID[TAG_ID["XMP"] = 123] = "XMP";
	})(TAG_ID || (TAG_ID = {}));
	var TAG_NAME_TO_ID = /* @__PURE__ */ new Map([
		[TAG_NAMES.A, TAG_ID.A],
		[TAG_NAMES.ADDRESS, TAG_ID.ADDRESS],
		[TAG_NAMES.ANNOTATION_XML, TAG_ID.ANNOTATION_XML],
		[TAG_NAMES.APPLET, TAG_ID.APPLET],
		[TAG_NAMES.AREA, TAG_ID.AREA],
		[TAG_NAMES.ARTICLE, TAG_ID.ARTICLE],
		[TAG_NAMES.ASIDE, TAG_ID.ASIDE],
		[TAG_NAMES.B, TAG_ID.B],
		[TAG_NAMES.BASE, TAG_ID.BASE],
		[TAG_NAMES.BASEFONT, TAG_ID.BASEFONT],
		[TAG_NAMES.BGSOUND, TAG_ID.BGSOUND],
		[TAG_NAMES.BIG, TAG_ID.BIG],
		[TAG_NAMES.BLOCKQUOTE, TAG_ID.BLOCKQUOTE],
		[TAG_NAMES.BODY, TAG_ID.BODY],
		[TAG_NAMES.BR, TAG_ID.BR],
		[TAG_NAMES.BUTTON, TAG_ID.BUTTON],
		[TAG_NAMES.CAPTION, TAG_ID.CAPTION],
		[TAG_NAMES.CENTER, TAG_ID.CENTER],
		[TAG_NAMES.CODE, TAG_ID.CODE],
		[TAG_NAMES.COL, TAG_ID.COL],
		[TAG_NAMES.COLGROUP, TAG_ID.COLGROUP],
		[TAG_NAMES.DD, TAG_ID.DD],
		[TAG_NAMES.DESC, TAG_ID.DESC],
		[TAG_NAMES.DETAILS, TAG_ID.DETAILS],
		[TAG_NAMES.DIALOG, TAG_ID.DIALOG],
		[TAG_NAMES.DIR, TAG_ID.DIR],
		[TAG_NAMES.DIV, TAG_ID.DIV],
		[TAG_NAMES.DL, TAG_ID.DL],
		[TAG_NAMES.DT, TAG_ID.DT],
		[TAG_NAMES.EM, TAG_ID.EM],
		[TAG_NAMES.EMBED, TAG_ID.EMBED],
		[TAG_NAMES.FIELDSET, TAG_ID.FIELDSET],
		[TAG_NAMES.FIGCAPTION, TAG_ID.FIGCAPTION],
		[TAG_NAMES.FIGURE, TAG_ID.FIGURE],
		[TAG_NAMES.FONT, TAG_ID.FONT],
		[TAG_NAMES.FOOTER, TAG_ID.FOOTER],
		[TAG_NAMES.FOREIGN_OBJECT, TAG_ID.FOREIGN_OBJECT],
		[TAG_NAMES.FORM, TAG_ID.FORM],
		[TAG_NAMES.FRAME, TAG_ID.FRAME],
		[TAG_NAMES.FRAMESET, TAG_ID.FRAMESET],
		[TAG_NAMES.H1, TAG_ID.H1],
		[TAG_NAMES.H2, TAG_ID.H2],
		[TAG_NAMES.H3, TAG_ID.H3],
		[TAG_NAMES.H4, TAG_ID.H4],
		[TAG_NAMES.H5, TAG_ID.H5],
		[TAG_NAMES.H6, TAG_ID.H6],
		[TAG_NAMES.HEAD, TAG_ID.HEAD],
		[TAG_NAMES.HEADER, TAG_ID.HEADER],
		[TAG_NAMES.HGROUP, TAG_ID.HGROUP],
		[TAG_NAMES.HR, TAG_ID.HR],
		[TAG_NAMES.HTML, TAG_ID.HTML],
		[TAG_NAMES.I, TAG_ID.I],
		[TAG_NAMES.IMG, TAG_ID.IMG],
		[TAG_NAMES.IMAGE, TAG_ID.IMAGE],
		[TAG_NAMES.INPUT, TAG_ID.INPUT],
		[TAG_NAMES.IFRAME, TAG_ID.IFRAME],
		[TAG_NAMES.KEYGEN, TAG_ID.KEYGEN],
		[TAG_NAMES.LABEL, TAG_ID.LABEL],
		[TAG_NAMES.LI, TAG_ID.LI],
		[TAG_NAMES.LINK, TAG_ID.LINK],
		[TAG_NAMES.LISTING, TAG_ID.LISTING],
		[TAG_NAMES.MAIN, TAG_ID.MAIN],
		[TAG_NAMES.MALIGNMARK, TAG_ID.MALIGNMARK],
		[TAG_NAMES.MARQUEE, TAG_ID.MARQUEE],
		[TAG_NAMES.MATH, TAG_ID.MATH],
		[TAG_NAMES.MENU, TAG_ID.MENU],
		[TAG_NAMES.META, TAG_ID.META],
		[TAG_NAMES.MGLYPH, TAG_ID.MGLYPH],
		[TAG_NAMES.MI, TAG_ID.MI],
		[TAG_NAMES.MO, TAG_ID.MO],
		[TAG_NAMES.MN, TAG_ID.MN],
		[TAG_NAMES.MS, TAG_ID.MS],
		[TAG_NAMES.MTEXT, TAG_ID.MTEXT],
		[TAG_NAMES.NAV, TAG_ID.NAV],
		[TAG_NAMES.NOBR, TAG_ID.NOBR],
		[TAG_NAMES.NOFRAMES, TAG_ID.NOFRAMES],
		[TAG_NAMES.NOEMBED, TAG_ID.NOEMBED],
		[TAG_NAMES.NOSCRIPT, TAG_ID.NOSCRIPT],
		[TAG_NAMES.OBJECT, TAG_ID.OBJECT],
		[TAG_NAMES.OL, TAG_ID.OL],
		[TAG_NAMES.OPTGROUP, TAG_ID.OPTGROUP],
		[TAG_NAMES.OPTION, TAG_ID.OPTION],
		[TAG_NAMES.P, TAG_ID.P],
		[TAG_NAMES.PARAM, TAG_ID.PARAM],
		[TAG_NAMES.PLAINTEXT, TAG_ID.PLAINTEXT],
		[TAG_NAMES.PRE, TAG_ID.PRE],
		[TAG_NAMES.RB, TAG_ID.RB],
		[TAG_NAMES.RP, TAG_ID.RP],
		[TAG_NAMES.RT, TAG_ID.RT],
		[TAG_NAMES.RTC, TAG_ID.RTC],
		[TAG_NAMES.RUBY, TAG_ID.RUBY],
		[TAG_NAMES.S, TAG_ID.S],
		[TAG_NAMES.SCRIPT, TAG_ID.SCRIPT],
		[TAG_NAMES.SEARCH, TAG_ID.SEARCH],
		[TAG_NAMES.SECTION, TAG_ID.SECTION],
		[TAG_NAMES.SELECT, TAG_ID.SELECT],
		[TAG_NAMES.SOURCE, TAG_ID.SOURCE],
		[TAG_NAMES.SMALL, TAG_ID.SMALL],
		[TAG_NAMES.SPAN, TAG_ID.SPAN],
		[TAG_NAMES.STRIKE, TAG_ID.STRIKE],
		[TAG_NAMES.STRONG, TAG_ID.STRONG],
		[TAG_NAMES.STYLE, TAG_ID.STYLE],
		[TAG_NAMES.SUB, TAG_ID.SUB],
		[TAG_NAMES.SUMMARY, TAG_ID.SUMMARY],
		[TAG_NAMES.SUP, TAG_ID.SUP],
		[TAG_NAMES.TABLE, TAG_ID.TABLE],
		[TAG_NAMES.TBODY, TAG_ID.TBODY],
		[TAG_NAMES.TEMPLATE, TAG_ID.TEMPLATE],
		[TAG_NAMES.TEXTAREA, TAG_ID.TEXTAREA],
		[TAG_NAMES.TFOOT, TAG_ID.TFOOT],
		[TAG_NAMES.TD, TAG_ID.TD],
		[TAG_NAMES.TH, TAG_ID.TH],
		[TAG_NAMES.THEAD, TAG_ID.THEAD],
		[TAG_NAMES.TITLE, TAG_ID.TITLE],
		[TAG_NAMES.TR, TAG_ID.TR],
		[TAG_NAMES.TRACK, TAG_ID.TRACK],
		[TAG_NAMES.TT, TAG_ID.TT],
		[TAG_NAMES.U, TAG_ID.U],
		[TAG_NAMES.UL, TAG_ID.UL],
		[TAG_NAMES.SVG, TAG_ID.SVG],
		[TAG_NAMES.VAR, TAG_ID.VAR],
		[TAG_NAMES.WBR, TAG_ID.WBR],
		[TAG_NAMES.XMP, TAG_ID.XMP]
	]);
	function getTagID(tagName) {
		var _a;
		return (_a = TAG_NAME_TO_ID.get(tagName)) !== null && _a !== void 0 ? _a : TAG_ID.UNKNOWN;
	}
	var $ = TAG_ID;
	var SPECIAL_ELEMENTS = {
		[NS.HTML]: /* @__PURE__ */ new Set([
			$.ADDRESS,
			$.APPLET,
			$.AREA,
			$.ARTICLE,
			$.ASIDE,
			$.BASE,
			$.BASEFONT,
			$.BGSOUND,
			$.BLOCKQUOTE,
			$.BODY,
			$.BR,
			$.BUTTON,
			$.CAPTION,
			$.CENTER,
			$.COL,
			$.COLGROUP,
			$.DD,
			$.DETAILS,
			$.DIR,
			$.DIV,
			$.DL,
			$.DT,
			$.EMBED,
			$.FIELDSET,
			$.FIGCAPTION,
			$.FIGURE,
			$.FOOTER,
			$.FORM,
			$.FRAME,
			$.FRAMESET,
			$.H1,
			$.H2,
			$.H3,
			$.H4,
			$.H5,
			$.H6,
			$.HEAD,
			$.HEADER,
			$.HGROUP,
			$.HR,
			$.HTML,
			$.IFRAME,
			$.IMG,
			$.INPUT,
			$.LI,
			$.LINK,
			$.LISTING,
			$.MAIN,
			$.MARQUEE,
			$.MENU,
			$.META,
			$.NAV,
			$.NOEMBED,
			$.NOFRAMES,
			$.NOSCRIPT,
			$.OBJECT,
			$.OL,
			$.P,
			$.PARAM,
			$.PLAINTEXT,
			$.PRE,
			$.SCRIPT,
			$.SECTION,
			$.SELECT,
			$.SOURCE,
			$.STYLE,
			$.SUMMARY,
			$.TABLE,
			$.TBODY,
			$.TD,
			$.TEMPLATE,
			$.TEXTAREA,
			$.TFOOT,
			$.TH,
			$.THEAD,
			$.TITLE,
			$.TR,
			$.TRACK,
			$.UL,
			$.WBR,
			$.XMP
		]),
		[NS.MATHML]: /* @__PURE__ */ new Set([
			$.MI,
			$.MO,
			$.MN,
			$.MS,
			$.MTEXT,
			$.ANNOTATION_XML
		]),
		[NS.SVG]: /* @__PURE__ */ new Set([
			$.TITLE,
			$.FOREIGN_OBJECT,
			$.DESC
		]),
		[NS.XLINK]: /* @__PURE__ */ new Set(),
		[NS.XML]: /* @__PURE__ */ new Set(),
		[NS.XMLNS]: /* @__PURE__ */ new Set()
	};
	var NUMBERED_HEADERS$1 = /* @__PURE__ */ new Set([
		$.H1,
		$.H2,
		$.H3,
		$.H4,
		$.H5,
		$.H6
	]);
	TAG_NAMES.STYLE, TAG_NAMES.SCRIPT, TAG_NAMES.XMP, TAG_NAMES.IFRAME, TAG_NAMES.NOEMBED, TAG_NAMES.NOFRAMES, TAG_NAMES.PLAINTEXT;
	// node_modules/parse5/dist/tokenizer/index.js
	var ATTR_NAME_SET_THRESHOLD = 64;
	var State;
	(function(State) {
		State[State["DATA"] = 0] = "DATA";
		State[State["RCDATA"] = 1] = "RCDATA";
		State[State["RAWTEXT"] = 2] = "RAWTEXT";
		State[State["SCRIPT_DATA"] = 3] = "SCRIPT_DATA";
		State[State["PLAINTEXT"] = 4] = "PLAINTEXT";
		State[State["TAG_OPEN"] = 5] = "TAG_OPEN";
		State[State["END_TAG_OPEN"] = 6] = "END_TAG_OPEN";
		State[State["TAG_NAME"] = 7] = "TAG_NAME";
		State[State["RCDATA_LESS_THAN_SIGN"] = 8] = "RCDATA_LESS_THAN_SIGN";
		State[State["RCDATA_END_TAG_OPEN"] = 9] = "RCDATA_END_TAG_OPEN";
		State[State["RCDATA_END_TAG_NAME"] = 10] = "RCDATA_END_TAG_NAME";
		State[State["RAWTEXT_LESS_THAN_SIGN"] = 11] = "RAWTEXT_LESS_THAN_SIGN";
		State[State["RAWTEXT_END_TAG_OPEN"] = 12] = "RAWTEXT_END_TAG_OPEN";
		State[State["RAWTEXT_END_TAG_NAME"] = 13] = "RAWTEXT_END_TAG_NAME";
		State[State["SCRIPT_DATA_LESS_THAN_SIGN"] = 14] = "SCRIPT_DATA_LESS_THAN_SIGN";
		State[State["SCRIPT_DATA_END_TAG_OPEN"] = 15] = "SCRIPT_DATA_END_TAG_OPEN";
		State[State["SCRIPT_DATA_END_TAG_NAME"] = 16] = "SCRIPT_DATA_END_TAG_NAME";
		State[State["SCRIPT_DATA_ESCAPE_START"] = 17] = "SCRIPT_DATA_ESCAPE_START";
		State[State["SCRIPT_DATA_ESCAPE_START_DASH"] = 18] = "SCRIPT_DATA_ESCAPE_START_DASH";
		State[State["SCRIPT_DATA_ESCAPED"] = 19] = "SCRIPT_DATA_ESCAPED";
		State[State["SCRIPT_DATA_ESCAPED_DASH"] = 20] = "SCRIPT_DATA_ESCAPED_DASH";
		State[State["SCRIPT_DATA_ESCAPED_DASH_DASH"] = 21] = "SCRIPT_DATA_ESCAPED_DASH_DASH";
		State[State["SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN"] = 22] = "SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN";
		State[State["SCRIPT_DATA_ESCAPED_END_TAG_OPEN"] = 23] = "SCRIPT_DATA_ESCAPED_END_TAG_OPEN";
		State[State["SCRIPT_DATA_ESCAPED_END_TAG_NAME"] = 24] = "SCRIPT_DATA_ESCAPED_END_TAG_NAME";
		State[State["SCRIPT_DATA_DOUBLE_ESCAPE_START"] = 25] = "SCRIPT_DATA_DOUBLE_ESCAPE_START";
		State[State["SCRIPT_DATA_DOUBLE_ESCAPED"] = 26] = "SCRIPT_DATA_DOUBLE_ESCAPED";
		State[State["SCRIPT_DATA_DOUBLE_ESCAPED_DASH"] = 27] = "SCRIPT_DATA_DOUBLE_ESCAPED_DASH";
		State[State["SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH"] = 28] = "SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH";
		State[State["SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN"] = 29] = "SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN";
		State[State["SCRIPT_DATA_DOUBLE_ESCAPE_END"] = 30] = "SCRIPT_DATA_DOUBLE_ESCAPE_END";
		State[State["BEFORE_ATTRIBUTE_NAME"] = 31] = "BEFORE_ATTRIBUTE_NAME";
		State[State["ATTRIBUTE_NAME"] = 32] = "ATTRIBUTE_NAME";
		State[State["AFTER_ATTRIBUTE_NAME"] = 33] = "AFTER_ATTRIBUTE_NAME";
		State[State["BEFORE_ATTRIBUTE_VALUE"] = 34] = "BEFORE_ATTRIBUTE_VALUE";
		State[State["ATTRIBUTE_VALUE_DOUBLE_QUOTED"] = 35] = "ATTRIBUTE_VALUE_DOUBLE_QUOTED";
		State[State["ATTRIBUTE_VALUE_SINGLE_QUOTED"] = 36] = "ATTRIBUTE_VALUE_SINGLE_QUOTED";
		State[State["ATTRIBUTE_VALUE_UNQUOTED"] = 37] = "ATTRIBUTE_VALUE_UNQUOTED";
		State[State["AFTER_ATTRIBUTE_VALUE_QUOTED"] = 38] = "AFTER_ATTRIBUTE_VALUE_QUOTED";
		State[State["SELF_CLOSING_START_TAG"] = 39] = "SELF_CLOSING_START_TAG";
		State[State["BOGUS_COMMENT"] = 40] = "BOGUS_COMMENT";
		State[State["MARKUP_DECLARATION_OPEN"] = 41] = "MARKUP_DECLARATION_OPEN";
		State[State["COMMENT_START"] = 42] = "COMMENT_START";
		State[State["COMMENT_START_DASH"] = 43] = "COMMENT_START_DASH";
		State[State["COMMENT"] = 44] = "COMMENT";
		State[State["COMMENT_LESS_THAN_SIGN"] = 45] = "COMMENT_LESS_THAN_SIGN";
		State[State["COMMENT_LESS_THAN_SIGN_BANG"] = 46] = "COMMENT_LESS_THAN_SIGN_BANG";
		State[State["COMMENT_LESS_THAN_SIGN_BANG_DASH"] = 47] = "COMMENT_LESS_THAN_SIGN_BANG_DASH";
		State[State["COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH"] = 48] = "COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH";
		State[State["COMMENT_END_DASH"] = 49] = "COMMENT_END_DASH";
		State[State["COMMENT_END"] = 50] = "COMMENT_END";
		State[State["COMMENT_END_BANG"] = 51] = "COMMENT_END_BANG";
		State[State["DOCTYPE"] = 52] = "DOCTYPE";
		State[State["BEFORE_DOCTYPE_NAME"] = 53] = "BEFORE_DOCTYPE_NAME";
		State[State["DOCTYPE_NAME"] = 54] = "DOCTYPE_NAME";
		State[State["AFTER_DOCTYPE_NAME"] = 55] = "AFTER_DOCTYPE_NAME";
		State[State["AFTER_DOCTYPE_PUBLIC_KEYWORD"] = 56] = "AFTER_DOCTYPE_PUBLIC_KEYWORD";
		State[State["BEFORE_DOCTYPE_PUBLIC_IDENTIFIER"] = 57] = "BEFORE_DOCTYPE_PUBLIC_IDENTIFIER";
		State[State["DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED"] = 58] = "DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED";
		State[State["DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED"] = 59] = "DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED";
		State[State["AFTER_DOCTYPE_PUBLIC_IDENTIFIER"] = 60] = "AFTER_DOCTYPE_PUBLIC_IDENTIFIER";
		State[State["BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS"] = 61] = "BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS";
		State[State["AFTER_DOCTYPE_SYSTEM_KEYWORD"] = 62] = "AFTER_DOCTYPE_SYSTEM_KEYWORD";
		State[State["BEFORE_DOCTYPE_SYSTEM_IDENTIFIER"] = 63] = "BEFORE_DOCTYPE_SYSTEM_IDENTIFIER";
		State[State["DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED"] = 64] = "DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED";
		State[State["DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED"] = 65] = "DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED";
		State[State["AFTER_DOCTYPE_SYSTEM_IDENTIFIER"] = 66] = "AFTER_DOCTYPE_SYSTEM_IDENTIFIER";
		State[State["BOGUS_DOCTYPE"] = 67] = "BOGUS_DOCTYPE";
		State[State["CDATA_SECTION"] = 68] = "CDATA_SECTION";
		State[State["CDATA_SECTION_BRACKET"] = 69] = "CDATA_SECTION_BRACKET";
		State[State["CDATA_SECTION_END"] = 70] = "CDATA_SECTION_END";
		State[State["CHARACTER_REFERENCE"] = 71] = "CHARACTER_REFERENCE";
		State[State["AMBIGUOUS_AMPERSAND"] = 72] = "AMBIGUOUS_AMPERSAND";
	})(State || (State = {}));
	var TokenizerMode = {
		DATA: State.DATA,
		RCDATA: State.RCDATA,
		RAWTEXT: State.RAWTEXT,
		SCRIPT_DATA: State.SCRIPT_DATA,
		PLAINTEXT: State.PLAINTEXT,
		CDATA_SECTION: State.CDATA_SECTION
	};
	function isAsciiDigit(cp) {
		return cp >= CODE_POINTS.DIGIT_0 && cp <= CODE_POINTS.DIGIT_9;
	}
	function isAsciiUpper(cp) {
		return cp >= CODE_POINTS.LATIN_CAPITAL_A && cp <= CODE_POINTS.LATIN_CAPITAL_Z;
	}
	function isAsciiLower(cp) {
		return cp >= CODE_POINTS.LATIN_SMALL_A && cp <= CODE_POINTS.LATIN_SMALL_Z;
	}
	function isAsciiLetter(cp) {
		return isAsciiLower(cp) || isAsciiUpper(cp);
	}
	function isAsciiAlphaNumeric(cp) {
		return isAsciiLetter(cp) || isAsciiDigit(cp);
	}
	function toAsciiLower(cp) {
		return cp + 32;
	}
	function isWhitespace$1(cp) {
		return cp === CODE_POINTS.SPACE || cp === CODE_POINTS.LINE_FEED || cp === CODE_POINTS.TABULATION || cp === CODE_POINTS.FORM_FEED || cp === CODE_POINTS.CARRIAGE_RETURN;
	}
	function isScriptDataDoubleEscapeSequenceEnd(cp) {
		return isWhitespace$1(cp) || cp === CODE_POINTS.SOLIDUS || cp === CODE_POINTS.GREATER_THAN_SIGN;
	}
	function getErrorForNumericCharacterReference(code) {
		if (code === CODE_POINTS.NULL) return ERR.nullCharacterReference;
		else if (code > 1114111) return ERR.characterReferenceOutsideUnicodeRange;
		else if (isSurrogate(code)) return ERR.surrogateCharacterReference;
		else if (isUndefinedCodePoint(code)) return ERR.noncharacterCharacterReference;
		else if (isControlCodePoint(code) || code === CODE_POINTS.CARRIAGE_RETURN) return ERR.controlCharacterReference;
		return null;
	}
	var Tokenizer = class {
		constructor(options, handler) {
			this.options = options;
			this.handler = handler;
			this.paused = false;
			/** Ensures that the parsing loop isn't run multiple times at once. */
			this.inLoop = false;
			/**
			* Indicates that the current adjusted node exists, is not an element in the HTML namespace,
			* and that it is not an integration point for either MathML or HTML.
			*
			* @see {@link https://html.spec.whatwg.org/multipage/parsing.html#tree-construction}
			*/
			this.inForeignNode = false;
			this.lastStartTagName = "";
			this.active = false;
			this.state = State.DATA;
			this.returnState = State.DATA;
			this.entityStartPos = 0;
			this.consumedAfterSnapshot = -1;
			this.currentCharacterToken = null;
			this.currentToken = null;
			this.currentAttr = {
				name: "",
				value: ""
			};
			this.currentAttrLocation = null;
			this.currentAttrNames = null;
			/**
			* `[start, end)` of `preprocessor.html` still to be appended to the attribute value, comment data or character
			* token being built (`_flushRun`): input that is used as is is appended as one slice, not a code point at a time.
			*/
			this.runStart = 0;
			this.runEnd = 0;
			this.preprocessor = new Preprocessor(handler);
			this.currentLocation = this.getCurrentLocation(-1);
			this.entityDecoder = new HtmlEntityDecoder((cp, consumed) => {
				this.preprocessor.pos = this.entityStartPos + consumed - 1;
				if (!this._isCharacterReferenceInAttribute()) this._ensureCharacterToken(isWhitespace$1(cp) ? TokenType.WHITESPACE_CHARACTER : cp === CODE_POINTS.NULL ? TokenType.NULL_CHARACTER : TokenType.CHARACTER);
				this._extendRunWith(String.fromCodePoint(cp), 0);
				this.entityStartPos = this.preprocessor.pos - consumed + 1;
			}, handler.onParseError ? {
				missingSemicolonAfterCharacterReference: () => {
					this._err(ERR.missingSemicolonAfterCharacterReference, 1);
				},
				absenceOfDigitsInNumericCharacterReference: (consumed) => {
					this._err(ERR.absenceOfDigitsInNumericCharacterReference, this.entityStartPos - this.preprocessor.pos + consumed);
				},
				validateNumericCharacterReference: (code) => {
					const error = getErrorForNumericCharacterReference(code);
					if (error) this._err(error, 1);
				}
			} : void 0);
		}
		_err(code, cpOffset = 0) {
			var _a, _b;
			(_b = (_a = this.handler).onParseError) === null || _b === void 0 || _b.call(_a, this.preprocessor.getError(code, cpOffset));
		}
		getCurrentLocation(offset) {
			if (!this.options.sourceCodeLocationInfo) return null;
			return {
				startLine: this.preprocessor.line,
				startCol: this.preprocessor.col - offset,
				startOffset: this.preprocessor.offset - offset,
				endLine: -1,
				endCol: -1,
				endOffset: -1
			};
		}
		_runParsingLoop() {
			if (this.inLoop) return;
			this.inLoop = true;
			while (this.active && !this.paused) {
				this.consumedAfterSnapshot = 0;
				const cp = this._consume();
				if (!this._ensureHibernation()) this._callState(cp);
			}
			this.inLoop = false;
		}
		/** Emit buffered character tokens without completing the current token or emitting EOF. */
		flushCharacters() {
			var _a;
			if (this.inLoop) throw new Error("Cannot flush characters from a tokenizer callback");
			const location = (_a = this.currentCharacterToken) === null || _a === void 0 ? void 0 : _a.location;
			let nextLocation = null;
			if (location) {
				nextLocation = this.getCharacterTokenEndLocation(location);
				this.currentLocation = nextLocation;
			}
			this.inLoop = true;
			try {
				this._emitCurrentCharacterToken(nextLocation);
			} finally {
				this.inLoop = false;
			}
			this._runParsingLoop();
		}
		getCharacterTokenEndLocation(location) {
			const endOffset = this.getCharacterTokenEndOffset();
			const html = this.preprocessor.html.slice(location.startOffset - this.preprocessor.droppedBufferSize, endOffset - this.preprocessor.droppedBufferSize);
			let line = location.startLine;
			let lastLineBreak = -1;
			for (let i = html.indexOf("\n"); i !== -1; i = html.indexOf("\n", i + 1)) {
				line++;
				lastLineBreak = i;
			}
			for (let i = html.indexOf("\r"); i !== -1; i = html.indexOf("\r", i + 1)) if (html.charCodeAt(i + 1) !== CODE_POINTS.LINE_FEED) {
				line++;
				lastLineBreak = Math.max(lastLineBreak, i);
			}
			return {
				startLine: line,
				startCol: lastLineBreak === -1 ? location.startCol + html.length : html.length - lastLineBreak,
				startOffset: endOffset,
				endLine: -1,
				endCol: -1,
				endOffset: -1
			};
		}
		getCharacterTokenEndOffset() {
			var _a;
			const end = this.preprocessor.droppedBufferSize + this.preprocessor.pos + 1;
			const tokenLocation = (_a = this.currentToken) === null || _a === void 0 ? void 0 : _a.location;
			switch (this.state) {
				case State.TAG_OPEN:
				case State.RCDATA_LESS_THAN_SIGN:
				case State.RAWTEXT_LESS_THAN_SIGN:
				case State.SCRIPT_DATA_LESS_THAN_SIGN:
				case State.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN:
				case State.CDATA_SECTION_BRACKET: return end - 1;
				case State.END_TAG_OPEN:
				case State.MARKUP_DECLARATION_OPEN:
				case State.RCDATA_END_TAG_OPEN:
				case State.RCDATA_END_TAG_NAME:
				case State.RAWTEXT_END_TAG_OPEN:
				case State.RAWTEXT_END_TAG_NAME:
				case State.SCRIPT_DATA_END_TAG_OPEN:
				case State.SCRIPT_DATA_END_TAG_NAME:
				case State.SCRIPT_DATA_ESCAPED_END_TAG_OPEN:
				case State.SCRIPT_DATA_ESCAPED_END_TAG_NAME:
				case State.CDATA_SECTION_END: return end - 2;
				case State.CHARACTER_REFERENCE: return this._isCharacterReferenceInAttribute() && tokenLocation ? tokenLocation.startOffset : this.preprocessor.droppedBufferSize + this.entityStartPos;
				case State.DOCTYPE:
				case State.BEFORE_DOCTYPE_NAME: return this.currentLocation.startOffset;
				default:
					if (tokenLocation && (this.state === State.TAG_NAME || this.state >= State.BEFORE_ATTRIBUTE_NAME && this.state <= State.BOGUS_COMMENT || this.state >= State.COMMENT_START && this.state <= State.BOGUS_DOCTYPE)) return tokenLocation.startOffset;
					return end;
			}
		}
		pause() {
			this.paused = true;
		}
		resume(writeCallback) {
			if (!this.paused) throw new Error("Parser was already resumed");
			this.paused = false;
			if (this.inLoop) return;
			this._runParsingLoop();
			if (!this.paused) writeCallback === null || writeCallback === void 0 || writeCallback();
		}
		write(chunk, isLastChunk, writeCallback) {
			this.active = true;
			this.preprocessor.write(chunk, isLastChunk);
			this._runParsingLoop();
			if (!this.paused) writeCallback === null || writeCallback === void 0 || writeCallback();
		}
		insertHtmlAtCurrentPos(chunk) {
			this.active = true;
			this.preprocessor.insertHtmlAtCurrentPos(chunk);
			this._runParsingLoop();
		}
		/** @internal Flush completed streaming text without splitting an unfinished token. */
		flushCurrentCharacterToken() {
			if (this.paused || this.active || !this.currentCharacterToken || this.currentToken || this.state === State.DOCTYPE || this.state === State.BEFORE_DOCTYPE_NAME || !this.preprocessor.willDropParsedChunk()) return;
			const pending = this.preprocessor.droppedBufferSize + this.preprocessor.pos + 1 - this.getCharacterTokenEndOffset();
			this.preprocessor.advance();
			this.currentLocation = this.getCurrentLocation(pending);
			this.preprocessor.retreat(1);
			this._emitCurrentCharacterToken(this.currentLocation);
			this._createCharacterToken(TokenType.CHARACTER);
			this.preprocessor.dropParsedChunk(Math.max(pending - 1, 0));
			this.entityStartPos = this.preprocessor.pos + 1 - pending;
		}
		_ensureHibernation() {
			if (this.preprocessor.endOfChunkHit) {
				this.preprocessor.retreat(this.consumedAfterSnapshot);
				this.consumedAfterSnapshot = 0;
				this.active = false;
				return true;
			}
			return false;
		}
		_consume() {
			this.consumedAfterSnapshot++;
			return this.preprocessor.advance();
		}
		_advanceBy(count) {
			this.consumedAfterSnapshot += count;
			for (let i = 0; i < count; i++) this.preprocessor.advance();
		}
		_consumeSequenceIfMatch(pattern, caseSensitive) {
			if (this.preprocessor.startsWith(pattern, caseSensitive)) {
				this._advanceBy(pattern.length - 1);
				return true;
			}
			return false;
		}
		_createStartTagToken() {
			this._flushRun("");
			this.currentToken = {
				type: TokenType.START_TAG,
				tagName: "",
				tagID: TAG_ID.UNKNOWN,
				selfClosing: false,
				ackSelfClosing: false,
				attrs: [],
				location: this.getCurrentLocation(1)
			};
		}
		_createEndTagToken() {
			this._flushRun("");
			this.currentToken = {
				type: TokenType.END_TAG,
				tagName: "",
				tagID: TAG_ID.UNKNOWN,
				selfClosing: false,
				ackSelfClosing: false,
				attrs: [],
				location: this.getCurrentLocation(2)
			};
		}
		_createCommentToken(offset) {
			this._flushRun("");
			this.currentToken = {
				type: TokenType.COMMENT,
				data: "",
				location: this.getCurrentLocation(offset)
			};
		}
		_createDoctypeToken(initialName) {
			this._flushRun("");
			this.currentToken = {
				type: TokenType.DOCTYPE,
				name: initialName,
				forceQuirks: false,
				publicId: null,
				systemId: null,
				location: this.currentLocation
			};
		}
		_createCharacterToken(type) {
			if (this.currentLocation) {
				const start = this.currentLocation.startOffset - this.preprocessor.droppedBufferSize;
				if (this.preprocessor.html[start] === "\n" && this.preprocessor.html[start - 1] === "\r") this.currentLocation.startOffset++;
			}
			this.currentCharacterToken = {
				type,
				chars: "",
				location: this.currentLocation
			};
		}
		_createAttr(attrNameFirstCh) {
			this._flushRun("");
			this.currentAttr = {
				name: attrNameFirstCh,
				value: ""
			};
			this.currentAttrLocation = this.getCurrentLocation(0);
		}
		_leaveAttrName() {
			var _a;
			var _b;
			const token = this.currentToken;
			const { name } = this.currentAttr;
			const names = this.currentAttrNames;
			let duplicate;
			if (names === null) {
				duplicate = getTokenAttr(token, name) !== null;
				if (!duplicate && token.attrs.length === ATTR_NAME_SET_THRESHOLD) this.currentAttrNames = new Set(token.attrs.map((attr) => attr.name)).add(name);
			} else {
				duplicate = names.has(name);
				if (!duplicate) names.add(name);
			}
			if (duplicate) this._err(ERR.duplicateAttribute);
			else {
				token.attrs.push(this.currentAttr);
				if (token.location && this.currentAttrLocation) {
					const attrLocations = (_a = (_b = token.location).attrs) !== null && _a !== void 0 ? _a : _b.attrs = Object.create(null);
					attrLocations[this.currentAttr.name] = this.currentAttrLocation;
					this._leaveAttrValue();
				}
			}
		}
		_leaveAttrValue() {
			if (this.currentAttrLocation) {
				this.currentAttrLocation.endLine = this.preprocessor.line;
				this.currentAttrLocation.endCol = this.preprocessor.col;
				this.currentAttrLocation.endOffset = this.preprocessor.offset;
			}
		}
		/**
		* Append the pending run and `text` to the attribute value, comment data or character token being built.
		* The run is a string of its own: V8 copies a slice of fewer than 13 characters but lets a longer one share
		* the input's buffer, which would keep that buffer alive for as long as any attribute value or text cut from
		* it is; a concatenation is flattened into a buffer of its own when it is sliced.
		*/
		_flushRun(text) {
			if (this.runEnd === this.runStart && text.length === 0) return;
			const slice = this.preprocessor.html.slice(this.runStart, this.runEnd);
			const run = (slice.length < 13 ? slice : ` ${slice}`.slice(1)) + text;
			const token = this.currentToken;
			this.runStart = this.runEnd;
			if (token === null) this.currentCharacterToken.chars += run;
			else if (token.type === TokenType.COMMENT) token.data += run;
			else this.currentAttr.value += run;
		}
		/** Extend the pending run by the current input code point, read as `cp`, or flush it and start a new one. */
		_extendRun(cp) {
			const { preprocessor } = this;
			if (cp === CODE_POINTS.LINE_FEED && preprocessor.html.charCodeAt(preprocessor.pos) !== CODE_POINTS.LINE_FEED) {
				this._flushRun("\n");
				this.runStart = preprocessor.pos + 1;
			} else {
				const start = preprocessor.pos - Number(cp > 65535);
				if (start !== this.runEnd) {
					this._flushRun("");
					this.runStart = start;
				}
			}
			this.runEnd = preprocessor.pos + 1;
		}
		/**
		* Extend the pending run by `text`, the input that ends `cpOffset` code points after the current one, or flush
		* the run and append `text` where the input differs (a NUL replacement, a decoded reference, a dropped chunk).
		*/
		_extendRunWith(text, cpOffset) {
			const { preprocessor } = this;
			const start = preprocessor.codePointStart + 1 + cpOffset - text.length;
			if (start >= 0 && preprocessor.html.startsWith(text, start)) {
				if (start !== this.runEnd) {
					this._flushRun("");
					this.runStart = start;
				}
			} else {
				this._flushRun(text);
				this.runStart = start + text.length;
			}
			this.runEnd = start + text.length;
		}
		prepareToken(ct) {
			this._emitCurrentCharacterToken(ct.location);
			this.currentToken = null;
			if (ct.location) {
				ct.location.endLine = this.preprocessor.line;
				ct.location.endCol = this.preprocessor.col + 1;
				ct.location.endOffset = this.preprocessor.offset + 1;
			}
			this.currentLocation = this.getCurrentLocation(-1);
		}
		emitCurrentTagToken() {
			const ct = this.currentToken;
			this.currentAttrNames = null;
			this.prepareToken(ct);
			ct.tagID = getTagID(ct.tagName);
			if (ct.type === TokenType.START_TAG) {
				this.lastStartTagName = ct.tagName;
				this.handler.onStartTag(ct);
			} else {
				if (ct.attrs.length > 0) this._err(ERR.endTagWithAttributes);
				if (ct.selfClosing) this._err(ERR.endTagWithTrailingSolidus);
				this.handler.onEndTag(ct);
			}
			this.preprocessor.dropParsedChunk();
		}
		emitCurrentComment(ct) {
			this.prepareToken(ct);
			this.handler.onComment(ct);
			this.preprocessor.dropParsedChunk();
		}
		emitCurrentDoctype(ct) {
			this.prepareToken(ct);
			this.handler.onDoctype(ct);
			this.preprocessor.dropParsedChunk();
		}
		_emitCurrentCharacterToken(nextLocation) {
			this._flushRun("");
			if (this.currentCharacterToken) {
				if (nextLocation && this.currentCharacterToken.location) {
					this.currentCharacterToken.location.endLine = nextLocation.startLine;
					this.currentCharacterToken.location.endCol = nextLocation.startCol;
					this.currentCharacterToken.location.endOffset = nextLocation.startOffset;
				}
				switch (this.currentCharacterToken.type) {
					case TokenType.CHARACTER:
						this.handler.onCharacter(this.currentCharacterToken);
						break;
					case TokenType.NULL_CHARACTER:
						this.handler.onNullCharacter(this.currentCharacterToken);
						break;
					case TokenType.WHITESPACE_CHARACTER: this.handler.onWhitespaceCharacter(this.currentCharacterToken);
				}
				this.currentCharacterToken = null;
			}
		}
		_emitEOFToken() {
			var _a, _b;
			const location = this.getCurrentLocation(0);
			if (location) {
				location.endLine = location.startLine;
				location.endCol = location.startCol;
				location.endOffset = location.startOffset;
			}
			this._emitCurrentCharacterToken((_b = (_a = this.currentToken) === null || _a === void 0 ? void 0 : _a.location) !== null && _b !== void 0 ? _b : location);
			this.handler.onEof({
				type: TokenType.EOF,
				location
			});
			this.active = false;
		}
		/** Make the current character token one of `type`, emitting the current one if it has another type. */
		_ensureCharacterToken(type) {
			if (this.currentCharacterToken) {
				if (this.currentCharacterToken.type === type) return;
				this.currentLocation = this.getCurrentLocation(0);
				this._emitCurrentCharacterToken(this.currentLocation);
				this.preprocessor.dropParsedChunk();
			}
			this._createCharacterToken(type);
		}
		/** Emit the current input code point, read as `cp`. */
		_emitCodePoint(cp) {
			const type = isWhitespace$1(cp) ? TokenType.WHITESPACE_CHARACTER : cp === CODE_POINTS.NULL ? TokenType.NULL_CHARACTER : TokenType.CHARACTER;
			const token = this.currentCharacterToken;
			if (token === null || token.type !== type) this._ensureCharacterToken(type);
			this._extendRun(cp);
		}
		_emitChars(ch, cpOffset = 0) {
			if (this.options.sourceCodeLocationInfo && cpOffset !== 0 && this.currentCharacterToken && this.currentCharacterToken.type !== TokenType.CHARACTER) {
				this.currentLocation = this.getCurrentLocation(ch.length - 1 - cpOffset);
				this._emitCurrentCharacterToken(this.currentLocation);
				this._createCharacterToken(TokenType.CHARACTER);
			} else this._ensureCharacterToken(TokenType.CHARACTER);
			this._extendRunWith(ch, cpOffset);
		}
		_startCharacterReference() {
			this.returnState = this.state;
			this.state = State.CHARACTER_REFERENCE;
			this.entityStartPos = this.preprocessor.pos;
			this.entityDecoder.startEntity(this._isCharacterReferenceInAttribute() ? DecodingMode$1.Attribute : DecodingMode$1.Legacy);
		}
		_isCharacterReferenceInAttribute() {
			return this.returnState === State.ATTRIBUTE_VALUE_DOUBLE_QUOTED || this.returnState === State.ATTRIBUTE_VALUE_SINGLE_QUOTED || this.returnState === State.ATTRIBUTE_VALUE_UNQUOTED;
		}
		_flushCodePointConsumedAsCharacterReference(cp) {
			if (this._isCharacterReferenceInAttribute()) this._extendRun(cp);
			else this._emitCodePoint(cp);
		}
		_callState(cp) {
			switch (this.state) {
				case State.DATA:
					this._stateData(cp);
					break;
				case State.RCDATA:
					this._stateRcdata(cp);
					break;
				case State.RAWTEXT:
					this._stateRawtext(cp);
					break;
				case State.SCRIPT_DATA:
					this._stateScriptData(cp);
					break;
				case State.PLAINTEXT:
					this._statePlaintext(cp);
					break;
				case State.TAG_OPEN:
					this._stateTagOpen(cp);
					break;
				case State.END_TAG_OPEN:
					this._stateEndTagOpen(cp);
					break;
				case State.TAG_NAME:
					this._stateTagName(cp);
					break;
				case State.RCDATA_LESS_THAN_SIGN:
					this._stateRcdataLessThanSign(cp);
					break;
				case State.RCDATA_END_TAG_OPEN:
					this._stateRcdataEndTagOpen(cp);
					break;
				case State.RCDATA_END_TAG_NAME:
					this._stateRcdataEndTagName(cp);
					break;
				case State.RAWTEXT_LESS_THAN_SIGN:
					this._stateRawtextLessThanSign(cp);
					break;
				case State.RAWTEXT_END_TAG_OPEN:
					this._stateRawtextEndTagOpen(cp);
					break;
				case State.RAWTEXT_END_TAG_NAME:
					this._stateRawtextEndTagName(cp);
					break;
				case State.SCRIPT_DATA_LESS_THAN_SIGN:
					this._stateScriptDataLessThanSign(cp);
					break;
				case State.SCRIPT_DATA_END_TAG_OPEN:
					this._stateScriptDataEndTagOpen(cp);
					break;
				case State.SCRIPT_DATA_END_TAG_NAME:
					this._stateScriptDataEndTagName(cp);
					break;
				case State.SCRIPT_DATA_ESCAPE_START:
					this._stateScriptDataEscapeStart(cp);
					break;
				case State.SCRIPT_DATA_ESCAPE_START_DASH:
					this._stateScriptDataEscapeStartDash(cp);
					break;
				case State.SCRIPT_DATA_ESCAPED:
					this._stateScriptDataEscaped(cp);
					break;
				case State.SCRIPT_DATA_ESCAPED_DASH:
					this._stateScriptDataEscapedDash(cp);
					break;
				case State.SCRIPT_DATA_ESCAPED_DASH_DASH:
					this._stateScriptDataEscapedDashDash(cp);
					break;
				case State.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN:
					this._stateScriptDataEscapedLessThanSign(cp);
					break;
				case State.SCRIPT_DATA_ESCAPED_END_TAG_OPEN:
					this._stateScriptDataEscapedEndTagOpen(cp);
					break;
				case State.SCRIPT_DATA_ESCAPED_END_TAG_NAME:
					this._stateScriptDataEscapedEndTagName(cp);
					break;
				case State.SCRIPT_DATA_DOUBLE_ESCAPE_START:
					this._stateScriptDataDoubleEscapeStart(cp);
					break;
				case State.SCRIPT_DATA_DOUBLE_ESCAPED:
					this._stateScriptDataDoubleEscaped(cp);
					break;
				case State.SCRIPT_DATA_DOUBLE_ESCAPED_DASH:
					this._stateScriptDataDoubleEscapedDash(cp);
					break;
				case State.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH:
					this._stateScriptDataDoubleEscapedDashDash(cp);
					break;
				case State.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN:
					this._stateScriptDataDoubleEscapedLessThanSign(cp);
					break;
				case State.SCRIPT_DATA_DOUBLE_ESCAPE_END:
					this._stateScriptDataDoubleEscapeEnd(cp);
					break;
				case State.BEFORE_ATTRIBUTE_NAME:
					this._stateBeforeAttributeName(cp);
					break;
				case State.ATTRIBUTE_NAME:
					this._stateAttributeName(cp);
					break;
				case State.AFTER_ATTRIBUTE_NAME:
					this._stateAfterAttributeName(cp);
					break;
				case State.BEFORE_ATTRIBUTE_VALUE:
					this._stateBeforeAttributeValue(cp);
					break;
				case State.ATTRIBUTE_VALUE_DOUBLE_QUOTED:
					this._stateAttributeValueDoubleQuoted(cp);
					break;
				case State.ATTRIBUTE_VALUE_SINGLE_QUOTED:
					this._stateAttributeValueSingleQuoted(cp);
					break;
				case State.ATTRIBUTE_VALUE_UNQUOTED:
					this._stateAttributeValueUnquoted(cp);
					break;
				case State.AFTER_ATTRIBUTE_VALUE_QUOTED:
					this._stateAfterAttributeValueQuoted(cp);
					break;
				case State.SELF_CLOSING_START_TAG:
					this._stateSelfClosingStartTag(cp);
					break;
				case State.BOGUS_COMMENT:
					this._stateBogusComment(cp);
					break;
				case State.MARKUP_DECLARATION_OPEN:
					this._stateMarkupDeclarationOpen(cp);
					break;
				case State.COMMENT_START:
					this._stateCommentStart(cp);
					break;
				case State.COMMENT_START_DASH:
					this._stateCommentStartDash(cp);
					break;
				case State.COMMENT:
					this._stateComment(cp);
					break;
				case State.COMMENT_LESS_THAN_SIGN:
					this._stateCommentLessThanSign(cp);
					break;
				case State.COMMENT_LESS_THAN_SIGN_BANG:
					this._stateCommentLessThanSignBang(cp);
					break;
				case State.COMMENT_LESS_THAN_SIGN_BANG_DASH:
					this._stateCommentLessThanSignBangDash(cp);
					break;
				case State.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH:
					this._stateCommentLessThanSignBangDashDash(cp);
					break;
				case State.COMMENT_END_DASH:
					this._stateCommentEndDash(cp);
					break;
				case State.COMMENT_END:
					this._stateCommentEnd(cp);
					break;
				case State.COMMENT_END_BANG:
					this._stateCommentEndBang(cp);
					break;
				case State.DOCTYPE:
					this._stateDoctype(cp);
					break;
				case State.BEFORE_DOCTYPE_NAME:
					this._stateBeforeDoctypeName(cp);
					break;
				case State.DOCTYPE_NAME:
					this._stateDoctypeName(cp);
					break;
				case State.AFTER_DOCTYPE_NAME:
					this._stateAfterDoctypeName(cp);
					break;
				case State.AFTER_DOCTYPE_PUBLIC_KEYWORD:
					this._stateAfterDoctypePublicKeyword(cp);
					break;
				case State.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER:
					this._stateBeforeDoctypePublicIdentifier(cp);
					break;
				case State.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED:
					this._stateDoctypePublicIdentifierDoubleQuoted(cp);
					break;
				case State.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED:
					this._stateDoctypePublicIdentifierSingleQuoted(cp);
					break;
				case State.AFTER_DOCTYPE_PUBLIC_IDENTIFIER:
					this._stateAfterDoctypePublicIdentifier(cp);
					break;
				case State.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS:
					this._stateBetweenDoctypePublicAndSystemIdentifiers(cp);
					break;
				case State.AFTER_DOCTYPE_SYSTEM_KEYWORD:
					this._stateAfterDoctypeSystemKeyword(cp);
					break;
				case State.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER:
					this._stateBeforeDoctypeSystemIdentifier(cp);
					break;
				case State.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED:
					this._stateDoctypeSystemIdentifierDoubleQuoted(cp);
					break;
				case State.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED:
					this._stateDoctypeSystemIdentifierSingleQuoted(cp);
					break;
				case State.AFTER_DOCTYPE_SYSTEM_IDENTIFIER:
					this._stateAfterDoctypeSystemIdentifier(cp);
					break;
				case State.BOGUS_DOCTYPE:
					this._stateBogusDoctype(cp);
					break;
				case State.CDATA_SECTION:
					this._stateCdataSection(cp);
					break;
				case State.CDATA_SECTION_BRACKET:
					this._stateCdataSectionBracket(cp);
					break;
				case State.CDATA_SECTION_END:
					this._stateCdataSectionEnd(cp);
					break;
				case State.CHARACTER_REFERENCE:
					this._stateCharacterReference();
					break;
				case State.AMBIGUOUS_AMPERSAND:
					this._stateAmbiguousAmpersand(cp);
					break;
				default: throw new Error("Unknown state");
			}
		}
		_stateData(cp) {
			switch (cp) {
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.TAG_OPEN;
					break;
				case CODE_POINTS.AMPERSAND:
					this._startCharacterReference();
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitCodePoint(cp);
					break;
				case CODE_POINTS.EOF:
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateRcdata(cp) {
			switch (cp) {
				case CODE_POINTS.AMPERSAND:
					this._startCharacterReference();
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.RCDATA_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateRawtext(cp) {
			switch (cp) {
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.RAWTEXT_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateScriptData(cp) {
			switch (cp) {
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_statePlaintext(cp) {
			switch (cp) {
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateTagOpen(cp) {
			if (isAsciiLetter(cp)) {
				this._createStartTagToken();
				this.state = State.TAG_NAME;
				this._stateTagName(cp);
			} else switch (cp) {
				case CODE_POINTS.EXCLAMATION_MARK:
					this.state = State.MARKUP_DECLARATION_OPEN;
					break;
				case CODE_POINTS.SOLIDUS:
					this.state = State.END_TAG_OPEN;
					break;
				case CODE_POINTS.QUESTION_MARK:
					this._err(ERR.unexpectedQuestionMarkInsteadOfTagName);
					this._createCommentToken(1);
					this.state = State.BOGUS_COMMENT;
					this._stateBogusComment(cp);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofBeforeTagName);
					this._emitChars("<", -1);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.invalidFirstCharacterOfTagName);
					this._emitChars("<", -1);
					this.state = State.DATA;
					this._stateData(cp);
			}
		}
		_stateEndTagOpen(cp) {
			if (isAsciiLetter(cp)) {
				this._createEndTagToken();
				this.state = State.TAG_NAME;
				this._stateTagName(cp);
			} else switch (cp) {
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.missingEndTagName);
					this.state = State.DATA;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofBeforeTagName);
					this._emitChars("</", -1);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.invalidFirstCharacterOfTagName);
					this._createCommentToken(2);
					this.state = State.BOGUS_COMMENT;
					this._stateBogusComment(cp);
			}
		}
		_stateTagName(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this.state = State.BEFORE_ATTRIBUTE_NAME;
					break;
				case CODE_POINTS.SOLIDUS:
					this.state = State.SELF_CLOSING_START_TAG;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentTagToken();
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					token.tagName += "�";
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default: token.tagName += String.fromCodePoint(isAsciiUpper(cp) ? toAsciiLower(cp) : cp);
			}
		}
		_stateRcdataLessThanSign(cp) {
			if (cp === CODE_POINTS.SOLIDUS) this.state = State.RCDATA_END_TAG_OPEN;
			else {
				this._emitChars("<", -1);
				this.state = State.RCDATA;
				this._stateRcdata(cp);
			}
		}
		_stateRcdataEndTagOpen(cp) {
			if (isAsciiLetter(cp)) {
				this.state = State.RCDATA_END_TAG_NAME;
				this._stateRcdataEndTagName(cp);
			} else {
				this._emitChars("</", -1);
				this.state = State.RCDATA;
				this._stateRcdata(cp);
			}
		}
		handleSpecialEndTag(_cp) {
			if (!this.preprocessor.startsWith(this.lastStartTagName, false)) return !this._ensureHibernation();
			this._createEndTagToken();
			const token = this.currentToken;
			token.tagName = this.lastStartTagName;
			switch (this.preprocessor.peek(this.lastStartTagName.length)) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this._advanceBy(this.lastStartTagName.length);
					this.state = State.BEFORE_ATTRIBUTE_NAME;
					return false;
				case CODE_POINTS.SOLIDUS:
					this._advanceBy(this.lastStartTagName.length);
					this.state = State.SELF_CLOSING_START_TAG;
					return false;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._advanceBy(this.lastStartTagName.length);
					this.emitCurrentTagToken();
					this.state = State.DATA;
					return false;
				default:
					this.currentToken = null;
					return !this._ensureHibernation();
			}
		}
		_stateRcdataEndTagName(cp) {
			if (this.handleSpecialEndTag(cp)) {
				this._emitChars("</", -1);
				this.state = State.RCDATA;
				this._stateRcdata(cp);
			}
		}
		_stateRawtextLessThanSign(cp) {
			if (cp === CODE_POINTS.SOLIDUS) this.state = State.RAWTEXT_END_TAG_OPEN;
			else {
				this._emitChars("<", -1);
				this.state = State.RAWTEXT;
				this._stateRawtext(cp);
			}
		}
		_stateRawtextEndTagOpen(cp) {
			if (isAsciiLetter(cp)) {
				this.state = State.RAWTEXT_END_TAG_NAME;
				this._stateRawtextEndTagName(cp);
			} else {
				this._emitChars("</", -1);
				this.state = State.RAWTEXT;
				this._stateRawtext(cp);
			}
		}
		_stateRawtextEndTagName(cp) {
			if (this.handleSpecialEndTag(cp)) {
				this._emitChars("</", -1);
				this.state = State.RAWTEXT;
				this._stateRawtext(cp);
			}
		}
		_stateScriptDataLessThanSign(cp) {
			switch (cp) {
				case CODE_POINTS.SOLIDUS:
					this.state = State.SCRIPT_DATA_END_TAG_OPEN;
					break;
				case CODE_POINTS.EXCLAMATION_MARK:
					this.state = State.SCRIPT_DATA_ESCAPE_START;
					this._emitChars("<!");
					break;
				default:
					this._emitChars("<", -1);
					this.state = State.SCRIPT_DATA;
					this._stateScriptData(cp);
			}
		}
		_stateScriptDataEndTagOpen(cp) {
			if (isAsciiLetter(cp)) {
				this.state = State.SCRIPT_DATA_END_TAG_NAME;
				this._stateScriptDataEndTagName(cp);
			} else {
				this._emitChars("</", -1);
				this.state = State.SCRIPT_DATA;
				this._stateScriptData(cp);
			}
		}
		_stateScriptDataEndTagName(cp) {
			if (this.handleSpecialEndTag(cp)) {
				this._emitChars("</", -1);
				this.state = State.SCRIPT_DATA;
				this._stateScriptData(cp);
			}
		}
		_stateScriptDataEscapeStart(cp) {
			if (cp === CODE_POINTS.HYPHEN_MINUS) {
				this.state = State.SCRIPT_DATA_ESCAPE_START_DASH;
				this._emitChars("-");
			} else {
				this.state = State.SCRIPT_DATA;
				this._stateScriptData(cp);
			}
		}
		_stateScriptDataEscapeStartDash(cp) {
			if (cp === CODE_POINTS.HYPHEN_MINUS) {
				this.state = State.SCRIPT_DATA_ESCAPED_DASH_DASH;
				this._emitChars("-");
			} else {
				this.state = State.SCRIPT_DATA;
				this._stateScriptData(cp);
			}
		}
		_stateScriptDataEscaped(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.SCRIPT_DATA_ESCAPED_DASH;
					this._emitChars("-");
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInScriptHtmlCommentLikeText);
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateScriptDataEscapedDash(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.SCRIPT_DATA_ESCAPED_DASH_DASH;
					this._emitChars("-");
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this.state = State.SCRIPT_DATA_ESCAPED;
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInScriptHtmlCommentLikeText);
					this._emitEOFToken();
					break;
				default:
					this.state = State.SCRIPT_DATA_ESCAPED;
					this._emitCodePoint(cp);
			}
		}
		_stateScriptDataEscapedDashDash(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this._emitChars("-");
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_ESCAPED_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.SCRIPT_DATA;
					this._emitChars(">");
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this.state = State.SCRIPT_DATA_ESCAPED;
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInScriptHtmlCommentLikeText);
					this._emitEOFToken();
					break;
				default:
					this.state = State.SCRIPT_DATA_ESCAPED;
					this._emitCodePoint(cp);
			}
		}
		_stateScriptDataEscapedLessThanSign(cp) {
			if (cp === CODE_POINTS.SOLIDUS) this.state = State.SCRIPT_DATA_ESCAPED_END_TAG_OPEN;
			else if (isAsciiLetter(cp)) {
				this._emitChars("<", -1);
				this.state = State.SCRIPT_DATA_DOUBLE_ESCAPE_START;
				this._stateScriptDataDoubleEscapeStart(cp);
			} else {
				this._emitChars("<", -1);
				this.state = State.SCRIPT_DATA_ESCAPED;
				this._stateScriptDataEscaped(cp);
			}
		}
		_stateScriptDataEscapedEndTagOpen(cp) {
			if (isAsciiLetter(cp)) {
				this.state = State.SCRIPT_DATA_ESCAPED_END_TAG_NAME;
				this._stateScriptDataEscapedEndTagName(cp);
			} else {
				this._emitChars("</", -1);
				this.state = State.SCRIPT_DATA_ESCAPED;
				this._stateScriptDataEscaped(cp);
			}
		}
		_stateScriptDataEscapedEndTagName(cp) {
			if (this.handleSpecialEndTag(cp)) {
				this._emitChars("</", -1);
				this.state = State.SCRIPT_DATA_ESCAPED;
				this._stateScriptDataEscaped(cp);
			}
		}
		_stateScriptDataDoubleEscapeStart(cp) {
			if (this.preprocessor.startsWith(SEQUENCES.SCRIPT, false) && isScriptDataDoubleEscapeSequenceEnd(this.preprocessor.peek(SEQUENCES.SCRIPT.length))) {
				this._emitCodePoint(cp);
				for (let i = 0; i < SEQUENCES.SCRIPT.length; i++) this._emitCodePoint(this._consume());
				this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
			} else if (!this._ensureHibernation()) {
				this.state = State.SCRIPT_DATA_ESCAPED;
				this._stateScriptDataEscaped(cp);
			}
		}
		_stateScriptDataDoubleEscaped(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED_DASH;
					this._emitChars("-");
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN;
					this._emitChars("<");
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInScriptHtmlCommentLikeText);
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateScriptDataDoubleEscapedDash(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED_DASH_DASH;
					this._emitChars("-");
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN;
					this._emitChars("<");
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInScriptHtmlCommentLikeText);
					this._emitEOFToken();
					break;
				default:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
					this._emitCodePoint(cp);
			}
		}
		_stateScriptDataDoubleEscapedDashDash(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this._emitChars("-");
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED_LESS_THAN_SIGN;
					this._emitChars("<");
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.SCRIPT_DATA;
					this._emitChars(">");
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
					this._emitChars("�");
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInScriptHtmlCommentLikeText);
					this._emitEOFToken();
					break;
				default:
					this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
					this._emitCodePoint(cp);
			}
		}
		_stateScriptDataDoubleEscapedLessThanSign(cp) {
			if (cp === CODE_POINTS.SOLIDUS) {
				this.state = State.SCRIPT_DATA_DOUBLE_ESCAPE_END;
				this._emitChars("/");
			} else {
				this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
				this._stateScriptDataDoubleEscaped(cp);
			}
		}
		_stateScriptDataDoubleEscapeEnd(cp) {
			if (this.preprocessor.startsWith(SEQUENCES.SCRIPT, false) && isScriptDataDoubleEscapeSequenceEnd(this.preprocessor.peek(SEQUENCES.SCRIPT.length))) {
				this._emitCodePoint(cp);
				for (let i = 0; i < SEQUENCES.SCRIPT.length; i++) this._emitCodePoint(this._consume());
				this.state = State.SCRIPT_DATA_ESCAPED;
			} else if (!this._ensureHibernation()) {
				this.state = State.SCRIPT_DATA_DOUBLE_ESCAPED;
				this._stateScriptDataDoubleEscaped(cp);
			}
		}
		_stateBeforeAttributeName(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.SOLIDUS:
				case CODE_POINTS.GREATER_THAN_SIGN:
				case CODE_POINTS.EOF:
					this.state = State.AFTER_ATTRIBUTE_NAME;
					this._stateAfterAttributeName(cp);
					break;
				case CODE_POINTS.EQUALS_SIGN:
					this._err(ERR.unexpectedEqualsSignBeforeAttributeName);
					this._createAttr("=");
					this.state = State.ATTRIBUTE_NAME;
					break;
				default:
					this._createAttr("");
					this.state = State.ATTRIBUTE_NAME;
					this._stateAttributeName(cp);
			}
		}
		_stateAttributeName(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
				case CODE_POINTS.SOLIDUS:
				case CODE_POINTS.GREATER_THAN_SIGN:
				case CODE_POINTS.EOF:
					this._leaveAttrName();
					this.state = State.AFTER_ATTRIBUTE_NAME;
					this._stateAfterAttributeName(cp);
					break;
				case CODE_POINTS.EQUALS_SIGN:
					this._leaveAttrName();
					this.state = State.BEFORE_ATTRIBUTE_VALUE;
					break;
				case CODE_POINTS.QUOTATION_MARK:
				case CODE_POINTS.APOSTROPHE:
				case CODE_POINTS.LESS_THAN_SIGN:
					this._err(ERR.unexpectedCharacterInAttributeName);
					this.currentAttr.name += String.fromCodePoint(cp);
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this.currentAttr.name += "�";
					break;
				default: this.currentAttr.name += String.fromCodePoint(isAsciiUpper(cp) ? toAsciiLower(cp) : cp);
			}
		}
		_stateAfterAttributeName(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.SOLIDUS:
					this.state = State.SELF_CLOSING_START_TAG;
					break;
				case CODE_POINTS.EQUALS_SIGN:
					this.state = State.BEFORE_ATTRIBUTE_VALUE;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentTagToken();
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default:
					this._createAttr("");
					this.state = State.ATTRIBUTE_NAME;
					this._stateAttributeName(cp);
			}
		}
		_stateBeforeAttributeValue(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.QUOTATION_MARK:
					this.state = State.ATTRIBUTE_VALUE_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					this.state = State.ATTRIBUTE_VALUE_SINGLE_QUOTED;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.missingAttributeValue);
					this.state = State.DATA;
					this.emitCurrentTagToken();
					break;
				default:
					this.state = State.ATTRIBUTE_VALUE_UNQUOTED;
					this._stateAttributeValueUnquoted(cp);
			}
		}
		_stateAttributeValueDoubleQuoted(cp) {
			switch (cp) {
				case CODE_POINTS.QUOTATION_MARK:
					this.state = State.AFTER_ATTRIBUTE_VALUE_QUOTED;
					break;
				case CODE_POINTS.AMPERSAND:
					this._startCharacterReference();
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._extendRunWith("�", 0);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default: this._extendRun(cp);
			}
		}
		_stateAttributeValueSingleQuoted(cp) {
			switch (cp) {
				case CODE_POINTS.APOSTROPHE:
					this.state = State.AFTER_ATTRIBUTE_VALUE_QUOTED;
					break;
				case CODE_POINTS.AMPERSAND:
					this._startCharacterReference();
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._extendRunWith("�", 0);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default: this._extendRun(cp);
			}
		}
		_stateAttributeValueUnquoted(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this._leaveAttrValue();
					this.state = State.BEFORE_ATTRIBUTE_NAME;
					break;
				case CODE_POINTS.AMPERSAND:
					this._startCharacterReference();
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._leaveAttrValue();
					this.state = State.DATA;
					this.emitCurrentTagToken();
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._extendRunWith("�", 0);
					break;
				case CODE_POINTS.QUOTATION_MARK:
				case CODE_POINTS.APOSTROPHE:
				case CODE_POINTS.LESS_THAN_SIGN:
				case CODE_POINTS.EQUALS_SIGN:
				case CODE_POINTS.GRAVE_ACCENT:
					this._err(ERR.unexpectedCharacterInUnquotedAttributeValue);
					this._extendRun(cp);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default: this._extendRun(cp);
			}
		}
		_stateAfterAttributeValueQuoted(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this._leaveAttrValue();
					this.state = State.BEFORE_ATTRIBUTE_NAME;
					break;
				case CODE_POINTS.SOLIDUS:
					this._leaveAttrValue();
					this.state = State.SELF_CLOSING_START_TAG;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._leaveAttrValue();
					this.state = State.DATA;
					this.emitCurrentTagToken();
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingWhitespaceBetweenAttributes);
					this._leaveAttrValue();
					this.state = State.BEFORE_ATTRIBUTE_NAME;
					this._stateBeforeAttributeName(cp);
			}
		}
		_stateSelfClosingStartTag(cp) {
			switch (cp) {
				case CODE_POINTS.GREATER_THAN_SIGN: {
					const token = this.currentToken;
					token.selfClosing = true;
					this.state = State.DATA;
					this.emitCurrentTagToken();
					break;
				}
				case CODE_POINTS.EOF:
					this._err(ERR.eofInTag);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.unexpectedSolidusInTag);
					this.state = State.BEFORE_ATTRIBUTE_NAME;
					this._stateBeforeAttributeName(cp);
			}
		}
		_stateBogusComment(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentComment(token);
					break;
				case CODE_POINTS.EOF:
					this.emitCurrentComment(token);
					this._emitEOFToken();
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._extendRunWith("�", 0);
					break;
				default: this._extendRun(cp);
			}
		}
		_stateMarkupDeclarationOpen(cp) {
			if (this._consumeSequenceIfMatch(SEQUENCES.DASH_DASH, true)) {
				this._createCommentToken(SEQUENCES.DASH_DASH.length + 1);
				this.state = State.COMMENT_START;
			} else if (this._consumeSequenceIfMatch(SEQUENCES.DOCTYPE, false)) {
				this.currentLocation = this.getCurrentLocation(SEQUENCES.DOCTYPE.length + 1);
				this.state = State.DOCTYPE;
			} else if (this._consumeSequenceIfMatch(SEQUENCES.CDATA_START, true)) {
				if (this.inForeignNode) this.state = State.CDATA_SECTION;
				else {
					this._err(ERR.cdataInHtmlContent);
					this._createCommentToken(SEQUENCES.CDATA_START.length + 1);
					this.currentToken.data = "[CDATA[";
					this.state = State.BOGUS_COMMENT;
				}
			} else if (!this._ensureHibernation()) {
				this._err(ERR.incorrectlyOpenedComment);
				this._createCommentToken(2);
				this.state = State.BOGUS_COMMENT;
				this._stateBogusComment(cp);
			}
		}
		_stateCommentStart(cp) {
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.COMMENT_START_DASH;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN: {
					this._err(ERR.abruptClosingOfEmptyComment);
					this.state = State.DATA;
					const token = this.currentToken;
					this.emitCurrentComment(token);
					break;
				}
				default:
					this.state = State.COMMENT;
					this._stateComment(cp);
			}
		}
		_stateCommentStartDash(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.COMMENT_END;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.abruptClosingOfEmptyComment);
					this.state = State.DATA;
					this.emitCurrentComment(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInComment);
					this.emitCurrentComment(token);
					this._emitEOFToken();
					break;
				default:
					this._extendRunWith("-", -1);
					this.state = State.COMMENT;
					this._stateComment(cp);
			}
		}
		_stateComment(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.COMMENT_END_DASH;
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this._extendRunWith("<", 0);
					this.state = State.COMMENT_LESS_THAN_SIGN;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._extendRunWith("�", 0);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInComment);
					this.emitCurrentComment(token);
					this._emitEOFToken();
					break;
				default: this._extendRun(cp);
			}
		}
		_stateCommentLessThanSign(cp) {
			switch (cp) {
				case CODE_POINTS.EXCLAMATION_MARK:
					this._extendRunWith("!", 0);
					this.state = State.COMMENT_LESS_THAN_SIGN_BANG;
					break;
				case CODE_POINTS.LESS_THAN_SIGN:
					this._extendRunWith("<", 0);
					break;
				default:
					this.state = State.COMMENT;
					this._stateComment(cp);
			}
		}
		_stateCommentLessThanSignBang(cp) {
			if (cp === CODE_POINTS.HYPHEN_MINUS) this.state = State.COMMENT_LESS_THAN_SIGN_BANG_DASH;
			else {
				this.state = State.COMMENT;
				this._stateComment(cp);
			}
		}
		_stateCommentLessThanSignBangDash(cp) {
			if (cp === CODE_POINTS.HYPHEN_MINUS) this.state = State.COMMENT_LESS_THAN_SIGN_BANG_DASH_DASH;
			else {
				this.state = State.COMMENT_END_DASH;
				this._stateCommentEndDash(cp);
			}
		}
		_stateCommentLessThanSignBangDashDash(cp) {
			if (cp !== CODE_POINTS.GREATER_THAN_SIGN && cp !== CODE_POINTS.EOF) this._err(ERR.nestedComment);
			this.state = State.COMMENT_END;
			this._stateCommentEnd(cp);
		}
		_stateCommentEndDash(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this.state = State.COMMENT_END;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInComment);
					this.emitCurrentComment(token);
					this._emitEOFToken();
					break;
				default:
					this._extendRunWith("-", -1);
					this.state = State.COMMENT;
					this._stateComment(cp);
			}
		}
		_stateCommentEnd(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentComment(token);
					break;
				case CODE_POINTS.EXCLAMATION_MARK:
					this.state = State.COMMENT_END_BANG;
					break;
				case CODE_POINTS.HYPHEN_MINUS:
					this._extendRunWith("-", -2);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInComment);
					this.emitCurrentComment(token);
					this._emitEOFToken();
					break;
				default:
					this._extendRunWith("--", -1);
					this.state = State.COMMENT;
					this._stateComment(cp);
			}
		}
		_stateCommentEndBang(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.HYPHEN_MINUS:
					this._extendRunWith("--!", -1);
					this.state = State.COMMENT_END_DASH;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.incorrectlyClosedComment);
					this.state = State.DATA;
					this.emitCurrentComment(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInComment);
					this.emitCurrentComment(token);
					this._emitEOFToken();
					break;
				default:
					this._extendRunWith("--!", -1);
					this.state = State.COMMENT;
					this._stateComment(cp);
			}
		}
		_stateDoctype(cp) {
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this.state = State.BEFORE_DOCTYPE_NAME;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.BEFORE_DOCTYPE_NAME;
					this._stateBeforeDoctypeName(cp);
					break;
				case CODE_POINTS.EOF: {
					this._err(ERR.eofInDoctype);
					this._createDoctypeToken(null);
					const token = this.currentToken;
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				}
				default:
					this._err(ERR.missingWhitespaceBeforeDoctypeName);
					this.state = State.BEFORE_DOCTYPE_NAME;
					this._stateBeforeDoctypeName(cp);
			}
		}
		_stateBeforeDoctypeName(cp) {
			if (isAsciiUpper(cp)) {
				this._createDoctypeToken(String.fromCharCode(toAsciiLower(cp)));
				this.state = State.DOCTYPE_NAME;
			} else switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					this._createDoctypeToken("�");
					this.state = State.DOCTYPE_NAME;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN: {
					this._err(ERR.missingDoctypeName);
					this._createDoctypeToken(null);
					const token = this.currentToken;
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				}
				case CODE_POINTS.EOF: {
					this._err(ERR.eofInDoctype);
					this._createDoctypeToken(null);
					const token = this.currentToken;
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				}
				default:
					this._createDoctypeToken(String.fromCodePoint(cp));
					this.state = State.DOCTYPE_NAME;
			}
		}
		_stateDoctypeName(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this.state = State.AFTER_DOCTYPE_NAME;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					token.name += "�";
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default: token.name += String.fromCodePoint(isAsciiUpper(cp) ? toAsciiLower(cp) : cp);
			}
		}
		_stateAfterDoctypeName(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default: if (this._consumeSequenceIfMatch(SEQUENCES.PUBLIC, false)) this.state = State.AFTER_DOCTYPE_PUBLIC_KEYWORD;
				else if (this._consumeSequenceIfMatch(SEQUENCES.SYSTEM, false)) this.state = State.AFTER_DOCTYPE_SYSTEM_KEYWORD;
				else if (!this._ensureHibernation()) {
					this._err(ERR.invalidCharacterSequenceAfterDoctypeName);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
				}
			}
		}
		_stateAfterDoctypePublicKeyword(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this.state = State.BEFORE_DOCTYPE_PUBLIC_IDENTIFIER;
					break;
				case CODE_POINTS.QUOTATION_MARK:
					this._err(ERR.missingWhitespaceAfterDoctypePublicKeyword);
					token.publicId = "";
					this.state = State.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					this._err(ERR.missingWhitespaceAfterDoctypePublicKeyword);
					token.publicId = "";
					this.state = State.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.missingDoctypePublicIdentifier);
					token.forceQuirks = true;
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingQuoteBeforeDoctypePublicIdentifier);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateBeforeDoctypePublicIdentifier(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.QUOTATION_MARK:
					token.publicId = "";
					this.state = State.DOCTYPE_PUBLIC_IDENTIFIER_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					token.publicId = "";
					this.state = State.DOCTYPE_PUBLIC_IDENTIFIER_SINGLE_QUOTED;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.missingDoctypePublicIdentifier);
					token.forceQuirks = true;
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingQuoteBeforeDoctypePublicIdentifier);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateDoctypePublicIdentifierDoubleQuoted(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.QUOTATION_MARK:
					this.state = State.AFTER_DOCTYPE_PUBLIC_IDENTIFIER;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					token.publicId += "�";
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.abruptDoctypePublicIdentifier);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default: token.publicId += String.fromCodePoint(cp);
			}
		}
		_stateDoctypePublicIdentifierSingleQuoted(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.APOSTROPHE:
					this.state = State.AFTER_DOCTYPE_PUBLIC_IDENTIFIER;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					token.publicId += "�";
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.abruptDoctypePublicIdentifier);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default: token.publicId += String.fromCodePoint(cp);
			}
		}
		_stateAfterDoctypePublicIdentifier(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this.state = State.BETWEEN_DOCTYPE_PUBLIC_AND_SYSTEM_IDENTIFIERS;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.QUOTATION_MARK:
					this._err(ERR.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers);
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					this._err(ERR.missingWhitespaceBetweenDoctypePublicAndSystemIdentifiers);
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingQuoteBeforeDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateBetweenDoctypePublicAndSystemIdentifiers(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.QUOTATION_MARK:
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingQuoteBeforeDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateAfterDoctypeSystemKeyword(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED:
					this.state = State.BEFORE_DOCTYPE_SYSTEM_IDENTIFIER;
					break;
				case CODE_POINTS.QUOTATION_MARK:
					this._err(ERR.missingWhitespaceAfterDoctypeSystemKeyword);
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					this._err(ERR.missingWhitespaceAfterDoctypeSystemKeyword);
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.missingDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingQuoteBeforeDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateBeforeDoctypeSystemIdentifier(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.QUOTATION_MARK:
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_DOUBLE_QUOTED;
					break;
				case CODE_POINTS.APOSTROPHE:
					token.systemId = "";
					this.state = State.DOCTYPE_SYSTEM_IDENTIFIER_SINGLE_QUOTED;
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.missingDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.state = State.DATA;
					this.emitCurrentDoctype(token);
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.missingQuoteBeforeDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateDoctypeSystemIdentifierDoubleQuoted(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.QUOTATION_MARK:
					this.state = State.AFTER_DOCTYPE_SYSTEM_IDENTIFIER;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					token.systemId += "�";
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.abruptDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default: token.systemId += String.fromCodePoint(cp);
			}
		}
		_stateDoctypeSystemIdentifierSingleQuoted(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.APOSTROPHE:
					this.state = State.AFTER_DOCTYPE_SYSTEM_IDENTIFIER;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					token.systemId += "�";
					break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this._err(ERR.abruptDoctypeSystemIdentifier);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default: token.systemId += String.fromCodePoint(cp);
			}
		}
		_stateAfterDoctypeSystemIdentifier(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.SPACE:
				case CODE_POINTS.LINE_FEED:
				case CODE_POINTS.TABULATION:
				case CODE_POINTS.FORM_FEED: break;
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInDoctype);
					token.forceQuirks = true;
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
					break;
				default:
					this._err(ERR.unexpectedCharacterAfterDoctypeSystemIdentifier);
					this.state = State.BOGUS_DOCTYPE;
					this._stateBogusDoctype(cp);
			}
		}
		_stateBogusDoctype(cp) {
			const token = this.currentToken;
			switch (cp) {
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.emitCurrentDoctype(token);
					this.state = State.DATA;
					break;
				case CODE_POINTS.NULL:
					this._err(ERR.unexpectedNullCharacter);
					break;
				case CODE_POINTS.EOF:
					this.emitCurrentDoctype(token);
					this._emitEOFToken();
			}
		}
		_stateCdataSection(cp) {
			switch (cp) {
				case CODE_POINTS.RIGHT_SQUARE_BRACKET:
					this.state = State.CDATA_SECTION_BRACKET;
					break;
				case CODE_POINTS.EOF:
					this._err(ERR.eofInCdata);
					this._emitEOFToken();
					break;
				default: this._emitCodePoint(cp);
			}
		}
		_stateCdataSectionBracket(cp) {
			if (cp === CODE_POINTS.RIGHT_SQUARE_BRACKET) this.state = State.CDATA_SECTION_END;
			else {
				this._emitChars("]", -1);
				this.state = State.CDATA_SECTION;
				this._stateCdataSection(cp);
			}
		}
		_stateCdataSectionEnd(cp) {
			switch (cp) {
				case CODE_POINTS.GREATER_THAN_SIGN:
					this.state = State.DATA;
					break;
				case CODE_POINTS.RIGHT_SQUARE_BRACKET:
					this._emitChars("]", -2);
					break;
				default:
					this._emitChars("]]", -1);
					this.state = State.CDATA_SECTION;
					this._stateCdataSection(cp);
			}
		}
		_stateCharacterReference() {
			let length = this.entityDecoder.write(this.preprocessor.html, this.preprocessor.pos);
			if (length < 0) {
				if (this.preprocessor.lastChunkWritten) length = this.entityDecoder.end();
				else {
					this.active = false;
					this.preprocessor.pos = this.preprocessor.html.length - 1;
					this.consumedAfterSnapshot = 0;
					this.preprocessor.endOfChunkHit = true;
					return;
				}
			}
			if (length === 0) {
				this.preprocessor.pos = this.entityStartPos;
				this._flushCodePointConsumedAsCharacterReference(CODE_POINTS.AMPERSAND);
				this.state = !this._isCharacterReferenceInAttribute() && isAsciiAlphaNumeric(this.preprocessor.peek(1)) ? State.AMBIGUOUS_AMPERSAND : this.returnState;
			} else this.state = this.returnState;
		}
		_stateAmbiguousAmpersand(cp) {
			if (isAsciiAlphaNumeric(cp)) this._flushCodePointConsumedAsCharacterReference(cp);
			else {
				if (cp === CODE_POINTS.SEMICOLON) this._err(ERR.unknownNamedCharacterReference);
				this.state = this.returnState;
				this._callState(cp);
			}
		}
	};
	// node_modules/parse5/dist/parser/open-element-stack.js
	var IMPLICIT_END_TAG_REQUIRED = /* @__PURE__ */ new Set([
		TAG_ID.DD,
		TAG_ID.DT,
		TAG_ID.LI,
		TAG_ID.OPTGROUP,
		TAG_ID.OPTION,
		TAG_ID.P,
		TAG_ID.RB,
		TAG_ID.RP,
		TAG_ID.RT,
		TAG_ID.RTC
	]);
	var IMPLICIT_END_TAG_REQUIRED_THOROUGHLY = /* @__PURE__ */ new Set([
		...IMPLICIT_END_TAG_REQUIRED,
		TAG_ID.CAPTION,
		TAG_ID.COLGROUP,
		TAG_ID.TBODY,
		TAG_ID.TD,
		TAG_ID.TFOOT,
		TAG_ID.TH,
		TAG_ID.THEAD,
		TAG_ID.TR
	]);
	/** A stack this deep starts to index its elements; a shallower one is cheaper to scan than to index. */
	var INDEX_DEPTH = 64;
	var SVG_KEYS = 256;
	var MATHML_KEYS = 512;
	var NAME_KEYS = 768;
	var NUMBERED_HEADERS = [
		TAG_ID.H1,
		TAG_ID.H2,
		TAG_ID.H3,
		TAG_ID.H4,
		TAG_ID.H5,
		TAG_ID.H6
	];
	var TABLE_BODIES = [
		TAG_ID.TBODY,
		TAG_ID.TFOOT,
		TAG_ID.THEAD
	];
	var TABLE_ROW_CONTEXT = [
		TAG_ID.TR,
		TAG_ID.TEMPLATE,
		TAG_ID.HTML
	];
	var TABLE_BODY_CONTEXT = [
		...TABLE_BODIES,
		TAG_ID.TEMPLATE,
		TAG_ID.HTML
	];
	var TABLE_CONTEXT = [
		TAG_ID.TABLE,
		TAG_ID.TEMPLATE,
		TAG_ID.HTML
	];
	var TABLE_CELLS = [TAG_ID.TD, TAG_ID.TH];
	var SPECIAL = 1;
	var LIST_ITEM_BOUNDARY = 2;
	var SCOPE = 4;
	var LIST_ITEM_SCOPE = 8;
	var BUTTON_SCOPE = 16;
	var TABLE_SCOPE = 32;
	var KEY_CLASSES = new Uint8Array(NAME_KEYS);
	for (const [ns, offset] of [
		[NS.HTML, 0],
		[NS.SVG, SVG_KEYS],
		[NS.MATHML, MATHML_KEYS]
	]) for (const tn of SPECIAL_ELEMENTS[ns]) KEY_CLASSES[offset + tn] = ns === NS.HTML && (tn === TAG_ID.ADDRESS || tn === TAG_ID.DIV || tn === TAG_ID.P) ? SPECIAL : 3;
	for (const key of [
		TAG_ID.APPLET,
		TAG_ID.CAPTION,
		TAG_ID.HTML,
		TAG_ID.MARQUEE,
		TAG_ID.OBJECT,
		TAG_ID.TABLE,
		TAG_ID.TD,
		TAG_ID.TEMPLATE,
		TAG_ID.TH,
		SVG_KEYS + TAG_ID.DESC,
		SVG_KEYS + TAG_ID.FOREIGN_OBJECT,
		SVG_KEYS + TAG_ID.TITLE,
		MATHML_KEYS + TAG_ID.ANNOTATION_XML,
		MATHML_KEYS + TAG_ID.MI,
		MATHML_KEYS + TAG_ID.MN,
		MATHML_KEYS + TAG_ID.MO,
		MATHML_KEYS + TAG_ID.MS,
		MATHML_KEYS + TAG_ID.MTEXT
	]) KEY_CLASSES[key] |= 28;
	KEY_CLASSES[TAG_ID.OL] |= LIST_ITEM_SCOPE;
	KEY_CLASSES[TAG_ID.UL] |= LIST_ITEM_SCOPE;
	KEY_CLASSES[TAG_ID.BUTTON] |= BUTTON_SCOPE;
	KEY_CLASSES[TAG_ID.TABLE] |= TABLE_SCOPE;
	KEY_CLASSES[TAG_ID.HTML] |= TABLE_SCOPE;
	var FORMATTING_TAGS = new Uint8Array(NAME_KEYS);
	for (const tn of [
		TAG_ID.A,
		TAG_ID.B,
		TAG_ID.BIG,
		TAG_ID.CODE,
		TAG_ID.EM,
		TAG_ID.FONT,
		TAG_ID.I,
		TAG_ID.NOBR,
		TAG_ID.S,
		TAG_ID.SMALL,
		TAG_ID.STRIKE,
		TAG_ID.STRONG,
		TAG_ID.TT,
		TAG_ID.U
	]) FORMATTING_TAGS[tn] = 1;
	/** The key of an element with a tag ID in HTML, SVG or MathML, or -1 for an element keyed by its name. */
	function tagKey(ns, tagID) {
		if (tagID === TAG_ID.UNKNOWN) return -1;
		switch (ns) {
			case NS.HTML: return tagID;
			case NS.SVG: return SVG_KEYS + tagID;
			case NS.MATHML: return MATHML_KEYS + tagID;
			default: return -1;
		}
	}
	/**
	* The stack of open elements. Each element has a slot in `items` and `tagIDs`. Once the stack is `INDEX_DEPTH` deep, it
	* indexes its elements so that the searches the parser repeats per token take constant time: it chains the elements
	* with each key, so that the topmost one is found without a scan, and counts per slot the special elements and scope
	* boundaries at or below it, which tell whether one lies between two slots. Removing an element from the middle then
	* leaves its slot free instead of moving the elements above it; `slotBelow` and `slotAbove` step over free slots, and
	* `depth` counts the open elements.
	*/
	var OpenElementStack = class {
		get currentTmplContentOrNode() {
			return this._isInTemplate() ? this.treeAdapter.getTemplateContent(this.current) : this.current;
		}
		constructor(document, treeAdapter, handler) {
			this.treeAdapter = treeAdapter;
			this.handler = handler;
			this.items = [];
			this.tagIDs = [];
			/** The slot of the current element. */
			this.stackTop = -1;
			/** The number of open elements. */
			this.depth = 0;
			this.tmplCount = 0;
			this.currentTagId = TAG_ID.UNKNOWN;
			this.indexed = false;
			/** The slot of the open element below, and above, each open element's slot; -1 for none. */
			this.below = [];
			this.above = [];
			this.keys = [];
			/** The slot of the next lower, and higher, open element with the same key; -1 for none. */
			this.keyPrev = [];
			this.keyNext = [];
			/** The slot of the topmost open element with each key, -1 for none. */
			this.keyTops = /* @__PURE__ */ new Int32Array(0);
			/** Per slot, the open special elements, list item boundaries and scope boundaries at or below it. */
			this.specials = [];
			this.listItemBoundaries = [];
			this.scopeBoundaries = [];
			/** Per slot, the slot of the topmost open HTML element at or below it, or -1. */
			this.htmlSlots = [];
			this.formattingSlots = /* @__PURE__ */ new Map();
			this.current = document;
		}
		/** The slot of an open element, or -1. */
		_indexOf(element) {
			if (this.indexed) {
				const idx = this.formattingSlots.get(element);
				if (idx !== void 0) return idx;
				if (FORMATTING_TAGS[getTagID(this.treeAdapter.getTagName(element))]) return -1;
			}
			return this.items.lastIndexOf(element, this.stackTop);
		}
		/** The slot of the open element below the one at `idx`, or -1. */
		slotBelow(idx) {
			return this.indexed ? this.below[idx] : idx - 1;
		}
		/** The slot of the open element above the one at `idx`, or -1. */
		slotAbove(idx) {
			if (this.indexed) return this.above[idx];
			return idx === this.stackTop ? -1 : idx + 1;
		}
		_isInTemplate() {
			return this.currentTagId === TAG_ID.TEMPLATE && this.treeAdapter.getNamespaceURI(this.current) === NS.HTML;
		}
		_updateCurrentElement() {
			this.current = this.items[this.stackTop];
			this.currentTagId = this.tagIDs[this.stackTop];
		}
		_nameKey(ns, tagName, create) {
			var _a, _b;
			const name = `${ns} ${tagName}`;
			let key = (_a = this.nameKeys) === null || _a === void 0 ? void 0 : _a.get(name);
			if (key === void 0 && create) {
				(_b = this.nameKeys) !== null && _b !== void 0 || (this.nameKeys = /* @__PURE__ */ new Map());
				key = NAME_KEYS + this.nameKeys.size;
				this.nameKeys.set(name, key);
				if (key === this.keyTops.length) {
					const keyTops = new Int32Array(2 * key).fill(-1);
					keyTops.set(this.keyTops);
					this.keyTops = keyTops;
				}
			}
			return key !== null && key !== void 0 ? key : -1;
		}
		/** Indexes the open elements once the stack is `INDEX_DEPTH` deep. */
		_indexAll() {
			this.indexed = true;
			this.keyTops = new Int32Array(NAME_KEYS).fill(-1);
			for (let i = 0; i <= this.stackTop; i++) this._index(i, i - 1);
		}
		/** Indexes the element at `slot`, above the open element at `belowIdx`. */
		_index(slot, belowIdx) {
			const element = this.items[slot];
			const tagID = this.tagIDs[slot];
			const ns = this.treeAdapter.getNamespaceURI(element);
			let key = tagKey(ns, tagID);
			if (key === -1) key = this._nameKey(ns, this.treeAdapter.getTagName(element), true);
			const keyPrev = this.keyTops[key];
			this.keys[slot] = key;
			this.keyPrev[slot] = keyPrev;
			this.keyNext[slot] = -1;
			if (keyPrev !== -1) this.keyNext[keyPrev] = slot;
			this.keyTops[key] = slot;
			this.above[slot] = -1;
			this._link(slot, belowIdx, ns === NS.HTML);
			if (FORMATTING_TAGS[tagID]) this.formattingSlots.set(element, slot);
		}
		/** Puts the indexed element at `slot` above the one at `belowIdx`, and counts the elements of each class. */
		_link(slot, belowIdx, isHtml) {
			const key = this.keys[slot];
			const classes = key < NAME_KEYS ? KEY_CLASSES[key] : 0;
			this.below[slot] = belowIdx;
			if (belowIdx === -1) {
				this.specials[slot] = classes & SPECIAL;
				this.listItemBoundaries[slot] = (classes & LIST_ITEM_BOUNDARY) >> 1;
				this.scopeBoundaries[slot] = (classes & SCOPE) >> 2;
				this.htmlSlots[slot] = isHtml ? slot : -1;
			} else {
				this.above[belowIdx] = slot;
				this.specials[slot] = this.specials[belowIdx] + (classes & SPECIAL);
				this.listItemBoundaries[slot] = this.listItemBoundaries[belowIdx] + ((classes & LIST_ITEM_BOUNDARY) >> 1);
				this.scopeBoundaries[slot] = this.scopeBoundaries[belowIdx] + ((classes & SCOPE) >> 2);
				this.htmlSlots[slot] = isHtml ? slot : this.htmlSlots[belowIdx];
			}
		}
		/** Takes the element at `slot` out of the index, except for the links between slots. */
		_unindex(slot) {
			const key = this.keys[slot];
			const keyPrev = this.keyPrev[slot];
			const keyNext = this.keyNext[slot];
			if (keyPrev !== -1) this.keyNext[keyPrev] = keyNext;
			if (keyNext === -1) this.keyTops[key] = keyPrev;
			else this.keyPrev[keyNext] = keyPrev;
			if (FORMATTING_TAGS[this.tagIDs[slot]]) this.formattingSlots.delete(this.items[slot]);
		}
		/** Moves the indexed element at `from` down to the free slot `to`, keeping its key chain in order. */
		_move(from, to) {
			const element = this.items[from];
			const key = this.keys[from];
			const keyPrev = this.keyPrev[from];
			const keyNext = this.keyNext[from];
			this.items[to] = element;
			this.tagIDs[to] = this.tagIDs[from];
			this.keys[to] = key;
			this.keyPrev[to] = keyPrev;
			this.keyNext[to] = keyNext;
			if (keyPrev !== -1) this.keyNext[keyPrev] = to;
			if (keyNext === -1) this.keyTops[key] = to;
			else this.keyPrev[keyNext] = to;
			if (FORMATTING_TAGS[this.tagIDs[to]]) this.formattingSlots.set(element, to);
		}
		/** The slot of the topmost open HTML element with this tag, or -1. */
		indexOfTopmost(tagID) {
			if (this.indexed) return this.keyTops[tagID];
			for (let i = this.stackTop; i >= 0; i--) if (this.tagIDs[i] === tagID && this.treeAdapter.getNamespaceURI(this.items[i]) === NS.HTML) return i;
			return -1;
		}
		/** The slot of the topmost open HTML element with any of these tags, or -1. */
		indexOfTopmostOf(tagIDs) {
			if (this.indexed) {
				let top = -1;
				for (const tagID of tagIDs) if (this.keyTops[tagID] > top) top = this.keyTops[tagID];
				return top;
			}
			for (let i = this.stackTop; i >= 0; i--) if (tagIDs.includes(this.tagIDs[i]) && this.treeAdapter.getNamespaceURI(this.items[i]) === NS.HTML) return i;
			return -1;
		}
		/** The slot of the topmost open element in this namespace with this tag name, or -1. */
		indexOfTopmostByName(ns, tagName) {
			if (this.indexed) {
				let key = tagKey(ns, getTagID(tagName));
				if (key === -1) key = this._nameKey(ns, tagName, false);
				return key === -1 ? -1 : this.keyTops[key];
			}
			for (let i = this.stackTop; i >= 0; i--) {
				const element = this.items[i];
				if (this.treeAdapter.getTagName(element) === tagName && this.treeAdapter.getNamespaceURI(element) === ns) return i;
			}
			return -1;
		}
		/** The slot of the topmost open HTML element, or -1. */
		indexOfTopmostHtmlElement() {
			if (this.indexed) return this.stackTop === -1 ? -1 : this.htmlSlots[this.stackTop];
			let i = this.stackTop;
			while (i >= 0 && this.treeAdapter.getNamespaceURI(this.items[i]) !== NS.HTML) i--;
			return i;
		}
		/** Whether an element of the classes is open above the slot `idx`, on a stack that is not indexed. */
		_hasAbove(idx, classes) {
			for (let i = this.stackTop; i > idx; i--) {
				const key = tagKey(this.treeAdapter.getNamespaceURI(this.items[i]), this.tagIDs[i]);
				if (key !== -1 && KEY_CLASSES[key] & classes) return true;
			}
			return false;
		}
		/** Whether a special element is open above the slot `idx`. */
		hasSpecialElementAbove(idx) {
			return this.indexed ? this.specials[this.stackTop] !== this.specials[idx] : this._hasAbove(idx, SPECIAL);
		}
		/** Whether a special element other than HTML `address`, `div` and `p` is open above the slot `idx`. */
		hasListItemBoundaryAbove(idx) {
			return this.indexed ? this.listItemBoundaries[this.stackTop] !== this.listItemBoundaries[idx] : this._hasAbove(idx, LIST_ITEM_BOUNDARY);
		}
		push(element, tagID) {
			const belowIdx = this.stackTop;
			this.stackTop++;
			this.depth++;
			this.items[this.stackTop] = element;
			this.current = element;
			this.tagIDs[this.stackTop] = tagID;
			this.currentTagId = tagID;
			if (this.indexed) this._index(this.stackTop, belowIdx);
			else if (this.depth === INDEX_DEPTH) this._indexAll();
			if (this._isInTemplate()) this.tmplCount++;
			this.handler.onItemPush(element, tagID, true);
		}
		/** Pops the current element without calling the handler. */
		_popCurrent() {
			if (this.tmplCount > 0 && this._isInTemplate()) this.tmplCount--;
			if (this.indexed) {
				this._unindex(this.stackTop);
				this.stackTop = this.below[this.stackTop];
				if (this.stackTop !== -1) this.above[this.stackTop] = -1;
			} else this.stackTop--;
			this.depth--;
			this._updateCurrentElement();
		}
		pop() {
			const popped = this.current;
			this._popCurrent();
			this.handler.onItemPop(popped, true);
		}
		replace(oldElement, newElement) {
			const idx = this._indexOf(oldElement);
			this.items[idx] = newElement;
			if (this.indexed && FORMATTING_TAGS[this.tagIDs[idx]]) {
				this.formattingSlots.delete(oldElement);
				this.formattingSlots.set(newElement, idx);
			}
			if (idx === this.stackTop) this.current = newElement;
		}
		/**
		* The adoption agency's last stack step: removes the formatting element at `formattingIdx` and opens `element`
		* directly above the furthest block at `furthestBlockIdx`. On an indexed stack, only formatting elements the agency
		* kept are still open between them; the furthest block, with those directly below it, moves down by one slot, and
		* `element` takes the furthest block's slot. No open element above the furthest block moves, and as all these
		* elements are HTML elements and only the furthest block is special, the counts above it stay the same.
		*/
		replaceFormattingElement(formattingIdx, furthestBlockIdx, element, tagID) {
			const formattingElement = this.items[formattingIdx];
			if (!this.indexed) {
				this.items.splice(formattingIdx, 1);
				this.tagIDs.splice(formattingIdx, 1);
				this.handler.onItemPop(formattingElement, false);
				this.items.splice(furthestBlockIdx, 0, element);
				this.tagIDs.splice(furthestBlockIdx, 0, tagID);
				if (furthestBlockIdx === this.stackTop) this._updateCurrentElement();
				if (this.current && this.currentTagId !== void 0) this.handler.onItemPush(this.current, this.currentTagId, furthestBlockIdx === this.stackTop);
				return;
			}
			const key = this.keys[formattingIdx];
			const belowIdx = this.below[formattingIdx];
			const aboveIdx = this.above[furthestBlockIdx];
			const kept = [];
			for (let i = this.above[formattingIdx]; i !== furthestBlockIdx; i = this.above[i]) kept.push(i);
			const keyNext = this.keyNext[formattingIdx];
			this._unindex(formattingIdx);
			this.items[formattingIdx] = void 0;
			this.handler.onItemPop(formattingElement, false);
			let free = furthestBlockIdx - 1;
			while (kept.length > 0 && kept[kept.length - 1] === free) {
				kept.pop();
				free--;
			}
			for (let i = free + 1; i <= furthestBlockIdx; i++) this._move(i, i - 1);
			const keyPrev = keyNext === -1 ? this.keyTops[key] : this.keyPrev[keyNext];
			this.items[furthestBlockIdx] = element;
			this.tagIDs[furthestBlockIdx] = tagID;
			this.keys[furthestBlockIdx] = key;
			this.keyPrev[furthestBlockIdx] = keyPrev;
			this.keyNext[furthestBlockIdx] = keyNext;
			if (keyPrev !== -1) this.keyNext[keyPrev] = furthestBlockIdx;
			if (keyNext === -1) this.keyTops[key] = furthestBlockIdx;
			else this.keyPrev[keyNext] = furthestBlockIdx;
			if (FORMATTING_TAGS[tagID]) this.formattingSlots.set(element, furthestBlockIdx);
			let prev = belowIdx;
			for (const i of kept) {
				this._link(i, prev, true);
				prev = i;
			}
			for (let i = free; i < furthestBlockIdx; i++) {
				this._link(i, prev, true);
				prev = i;
			}
			this._link(furthestBlockIdx, prev, true);
			if (aboveIdx === -1) this._updateCurrentElement();
			if (this.current && this.currentTagId !== void 0) this.handler.onItemPush(this.current, this.currentTagId, aboveIdx === -1);
		}
		popUntilTagNamePopped(tagName) {
			this.shortenToLength(Math.max(this.indexOfTopmost(tagName), 0));
		}
		shortenToLength(idx) {
			while (this.stackTop >= idx) {
				const popped = this.current;
				this._popCurrent();
				this.handler.onItemPop(popped, this.stackTop < idx);
			}
		}
		popUntilElementPopped(element) {
			const idx = this._indexOf(element);
			this.shortenToLength(Math.max(idx, 0));
		}
		popUntilNumberedHeaderPopped() {
			this.shortenToLength(Math.max(this.indexOfTopmostOf(NUMBERED_HEADERS), 0));
		}
		popUntilTableCellPopped() {
			this.shortenToLength(Math.max(this.indexOfTopmostOf(TABLE_CELLS), 0));
		}
		popAllUpToHtmlElement() {
			this.tmplCount = 0;
			this.shortenToLength(1);
		}
		clearBackToTableContext() {
			this.shortenToLength(this.indexOfTopmostOf(TABLE_CONTEXT) + 1);
		}
		clearBackToTableBodyContext() {
			this.shortenToLength(this.indexOfTopmostOf(TABLE_BODY_CONTEXT) + 1);
		}
		clearBackToTableRowContext() {
			this.shortenToLength(this.indexOfTopmostOf(TABLE_ROW_CONTEXT) + 1);
		}
		remove(element) {
			const idx = this._indexOf(element);
			if (idx !== -1) this.removeAt(idx);
		}
		/** Removes the open element at the slot `idx`; on an indexed stack, the elements above it keep their slots. */
		removeAt(idx) {
			if (idx === this.stackTop) {
				this.pop();
				return;
			}
			const element = this.items[idx];
			this.depth--;
			if (this.indexed) {
				const classes = this.keys[idx] < NAME_KEYS ? KEY_CLASSES[this.keys[idx]] : 0;
				const belowIdx = this.below[idx];
				const aboveIdx = this.above[idx];
				this._unindex(idx);
				this.items[idx] = void 0;
				this.below[aboveIdx] = belowIdx;
				if (belowIdx !== -1) this.above[belowIdx] = aboveIdx;
				if (classes !== 0) for (let i = aboveIdx; i !== -1; i = this.above[i]) {
					this.specials[i] -= classes & SPECIAL;
					this.listItemBoundaries[i] -= (classes & LIST_ITEM_BOUNDARY) >> 1;
					this.scopeBoundaries[i] -= (classes & SCOPE) >> 2;
				}
				const html = belowIdx === -1 ? -1 : this.htmlSlots[belowIdx];
				for (let i = aboveIdx; i !== -1 && this.htmlSlots[i] === idx; i = this.above[i]) this.htmlSlots[i] = html;
			} else {
				this.items.splice(idx, 1);
				this.tagIDs.splice(idx, 1);
				this.stackTop--;
				this._updateCurrentElement();
			}
			this.handler.onItemPop(element, false);
		}
		tryPeekProperlyNestedBodyElement() {
			return this.stackTop >= 1 && this.tagIDs[1] === TAG_ID.BODY ? this.items[1] : null;
		}
		contains(element) {
			return this._indexOf(element) > -1;
		}
		getCommonAncestor(element) {
			const idx = this._indexOf(element);
			const belowIdx = idx === -1 ? -1 : this.slotBelow(idx);
			return belowIdx === -1 ? null : this.items[belowIdx];
		}
		isRootHtmlElementCurrent() {
			return this.stackTop === 0 && this.tagIDs[0] === TAG_ID.HTML;
		}
		/**
		* On an indexed stack: whether no element of the `scope` class is open above the slot `target`. A target that is not
		* open is in scope only on a stack without such an element, as a scan from the top would end there.
		*/
		_isInScope(target, scope) {
			let boundary = -1;
			switch (scope) {
				case LIST_ITEM_SCOPE:
					boundary = Math.max(this.keyTops[TAG_ID.OL], this.keyTops[TAG_ID.UL]);
					break;
				case BUTTON_SCOPE:
					boundary = this.keyTops[TAG_ID.BUTTON];
					break;
				case TABLE_SCOPE:
					boundary = Math.max(this.keyTops[TAG_ID.TABLE], this.keyTops[TAG_ID.HTML]);
					return target === -1 ? boundary === -1 : target >= boundary;
			}
			return target === -1 ? boundary === -1 && (this.stackTop === -1 || this.scopeBoundaries[this.stackTop] === 0) : target >= boundary && this.scopeBoundaries[this.stackTop] === this.scopeBoundaries[target];
		}
		/**
		* On a stack that is not indexed: whether an HTML element with the tag, or one of the tags, and if passed the element
		* itself, is open above every element of the `scope` class; true if neither is open.
		*/
		_scanScope(tagID, tagIDs, scope, element) {
			for (let i = this.stackTop; i >= 0; i--) {
				const key = tagKey(this.treeAdapter.getNamespaceURI(this.items[i]), this.tagIDs[i]);
				if (key === -1) continue;
				if ((tagIDs ? tagIDs.includes(key) : key === tagID) && (!element || this.items[i] === element)) return true;
				if (KEY_CLASSES[key] & scope) return false;
			}
			return true;
		}
		/** If `element` is passed, only that element (which has to be a `tagName` element) is looked for. */
		hasInScope(tagName, element) {
			if (!this.indexed) return this._scanScope(tagName, null, SCOPE, element);
			return this._isInScope(element ? this._indexOf(element) : this.keyTops[tagName], SCOPE);
		}
		hasInListItemScope(tagName) {
			return this.indexed ? this._isInScope(this.keyTops[tagName], LIST_ITEM_SCOPE) : this._scanScope(tagName, null, LIST_ITEM_SCOPE);
		}
		hasInButtonScope(tagName) {
			return this.indexed ? this._isInScope(this.keyTops[tagName], BUTTON_SCOPE) : this._scanScope(tagName, null, BUTTON_SCOPE);
		}
		hasNumberedHeaderInScope() {
			return this.indexed ? this._isInScope(this.indexOfTopmostOf(NUMBERED_HEADERS), SCOPE) : this._scanScope(TAG_ID.UNKNOWN, NUMBERED_HEADERS, SCOPE);
		}
		hasInTableScope(tagName) {
			return this.indexed ? this._isInScope(this.keyTops[tagName], TABLE_SCOPE) : this._scanScope(tagName, null, TABLE_SCOPE);
		}
		hasTableBodyContextInTableScope() {
			return this.indexed ? this._isInScope(this.indexOfTopmostOf(TABLE_BODIES), TABLE_SCOPE) : this._scanScope(TAG_ID.UNKNOWN, TABLE_BODIES, TABLE_SCOPE);
		}
		hasInSelectScope(tagName) {
			for (let i = this.stackTop; i >= 0; i = this.slotBelow(i)) {
				if (this.treeAdapter.getNamespaceURI(this.items[i]) !== NS.HTML) continue;
				switch (this.tagIDs[i]) {
					case tagName: return true;
					case TAG_ID.OPTION:
					case TAG_ID.OPTGROUP: break;
					default: return false;
				}
			}
			return true;
		}
		generateImpliedEndTags() {
			while (this.currentTagId !== void 0 && IMPLICIT_END_TAG_REQUIRED.has(this.currentTagId) && this.treeAdapter.getNamespaceURI(this.current) === NS.HTML) this.pop();
		}
		generateImpliedEndTagsThoroughly() {
			while (this.currentTagId !== void 0 && IMPLICIT_END_TAG_REQUIRED_THOROUGHLY.has(this.currentTagId) && this.treeAdapter.getNamespaceURI(this.current) === NS.HTML) this.pop();
		}
		generateImpliedEndTagsWithExclusion(exclusionId) {
			while (this.currentTagId !== void 0 && this.currentTagId !== exclusionId && IMPLICIT_END_TAG_REQUIRED_THOROUGHLY.has(this.currentTagId) && this.treeAdapter.getNamespaceURI(this.current) === NS.HTML) this.pop();
		}
	};
	// node_modules/parse5/dist/parser/formatting-element-list.js
	var NOAH_ARK_CAPACITY = 3;
	var EntryType;
	(function(EntryType) {
		EntryType[EntryType["Marker"] = 0] = "Marker";
		EntryType[EntryType["Element"] = 1] = "Element";
	})(EntryType || (EntryType = {}));
	var FormattingElementList = class {
		constructor() {
			this.newest = null;
			this.bookmark = null;
			/** The index of the entries after the last marker; null only while there are at most NOAH_ARK_CAPACITY of them. */
			this.index = null;
			/** The entries by element, except possibly those after the last marker while they are not indexed. */
			this.elementEntries = /* @__PURE__ */ new Map();
		}
		/** Returns the entry's ark, or null if the entries after the last marker are not indexed. */
		_insertElementEntry(element, token, older) {
			const newer = older === null ? null : older.newer;
			const entry = {
				type: EntryType.Element,
				element,
				token,
				older,
				newer,
				ark: null,
				olderSameTag: null,
				newerSameTag: null
			};
			if (newer === null) this.newest = entry;
			else newer.older = entry;
			if (older !== null) older.newer = entry;
			return this.index === null ? null : this._addToIndex(this.index, entry);
		}
		_addToIndex(index, entry) {
			const { tagName, attrs } = entry.token;
			const key = tagName + attrs.map(({ name, value }) => `\0${name}\0${value}`).sort().join("");
			let ark = index.arks.get(key);
			if (ark === void 0) {
				ark = {
					entries: [],
					key
				};
				index.arks.set(key, ark);
			}
			ark.entries.push(entry);
			entry.ark = ark;
			this.elementEntries.set(entry.element, entry);
			let head = index.tagNames.get(tagName);
			if (head === void 0) {
				head = { olderSameTag: null };
				index.tagNames.set(tagName, head);
			}
			entry.olderSameTag = head.olderSameTag;
			entry.newerSameTag = head;
			if (head.olderSameTag !== null) head.olderSameTag.newerSameTag = entry;
			head.olderSameTag = entry;
			return ark;
		}
		insertMarker() {
			if (this.index === null) for (let entry = this.newest; entry !== null && entry.type === EntryType.Element; entry = entry.older) this.elementEntries.set(entry.element, entry);
			const marker = {
				type: EntryType.Marker,
				older: this.newest,
				newer: null,
				outerIndex: this.index
			};
			if (this.newest !== null) this.newest.newer = marker;
			this.newest = marker;
			this.index = null;
		}
		pushElement(element, token) {
			if (this.index === null) {
				let oldest = null;
				let count = 0;
				for (let entry = this.newest; entry !== null && entry.type === EntryType.Element; entry = entry.older) {
					oldest = entry;
					count++;
				}
				if (count >= NOAH_ARK_CAPACITY) {
					this.index = {
						arks: /* @__PURE__ */ new Map(),
						tagNames: /* @__PURE__ */ new Map()
					};
					for (let entry = oldest; entry !== null && entry.type === EntryType.Element; entry = entry.newer) this._addToIndex(this.index, entry);
				}
			}
			const ark = this._insertElementEntry(element, token, this.newest);
			if (ark !== null && ark.entries.length > NOAH_ARK_CAPACITY) this.removeEntry(ark.entries[0]);
		}
		insertElementAfterBookmark(element, token) {
			const { bookmark } = this;
			this.bookmark = null;
			this._insertElementEntry(element, token, bookmark);
		}
		removeEntry(entry) {
			var _a;
			if (entry.newer === null ? this.newest !== entry : entry.newer.older !== entry) return;
			this.elementEntries.delete(entry.element);
			if (entry.newer === null) this.newest = entry.older;
			else entry.newer.older = entry.older;
			if (entry.older !== null) entry.older.newer = entry.newer;
			if (entry.ark !== null) {
				const { entries, key } = entry.ark;
				entries.splice(entries.indexOf(entry), 1);
				if (entries.length === 0) (_a = this.index) === null || _a === void 0 || _a.arks.delete(key);
			}
			if (entry.newerSameTag !== null) {
				entry.newerSameTag.olderSameTag = entry.olderSameTag;
				if (entry.olderSameTag !== null) entry.olderSameTag.newerSameTag = entry.newerSameTag;
			}
		}
		replaceElement(entry, element) {
			if (this.elementEntries.delete(entry.element)) this.elementEntries.set(element, entry);
			entry.element = element;
		}
		/**
		* Clears the list of formatting elements up to the last marker.
		*
		* @see https://html.spec.whatwg.org/multipage/parsing.html#clear-the-list-of-active-formatting-elements-up-to-the-last-marker
		*/
		clearToLastMarker() {
			let marker = this.newest;
			for (; marker !== null && marker.type === EntryType.Element; marker = marker.older) this.elementEntries.delete(marker.element);
			this.newest = marker === null ? null : marker.older;
			this.index = marker === null ? null : marker.outerIndex;
			if (this.newest !== null) this.newest.newer = null;
		}
		getElementEntryInScopeWithTagName(tagName) {
			var _a, _b;
			if (this.index !== null) return (_b = (_a = this.index.tagNames.get(tagName)) === null || _a === void 0 ? void 0 : _a.olderSameTag) !== null && _b !== void 0 ? _b : null;
			for (let entry = this.newest; entry !== null && entry.type === EntryType.Element; entry = entry.older) if (entry.token.tagName === tagName) return entry;
			return null;
		}
		getElementEntry(element) {
			if (this.index === null) {
				for (let entry = this.newest; entry !== null && entry.type === EntryType.Element; entry = entry.older) if (entry.element === element) return entry;
			}
			return this.elementEntries.get(element);
		}
	};
	// \0@oxc-project+runtime@0.164.0/helpers/esm/objectSpread2.js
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
	// node_modules/parse5/dist/tree-adapters/default.js
	/** The position of each name in the attribute lists `adoptAttributes` merged into, kept for the next merge into that list. */
	var attrListIndexes = /* @__PURE__ */ new WeakMap();
	var defaultTreeAdapter = {
		createDocument() {
			return {
				nodeName: "#document",
				mode: DOCUMENT_MODE.NO_QUIRKS,
				childNodes: []
			};
		},
		createDocumentFragment() {
			return {
				nodeName: "#document-fragment",
				childNodes: []
			};
		},
		createElement(tagName, namespaceURI, attrs) {
			return {
				nodeName: tagName,
				tagName,
				attrs,
				namespaceURI,
				childNodes: [],
				parentNode: null
			};
		},
		createCommentNode(data) {
			return {
				nodeName: "#comment",
				data,
				parentNode: null
			};
		},
		createTextNode(value) {
			return {
				nodeName: "#text",
				value,
				parentNode: null
			};
		},
		appendChild(parentNode, newNode) {
			parentNode.childNodes.push(newNode);
			newNode.parentNode = parentNode;
		},
		insertBefore(parentNode, newNode, referenceNode) {
			const { childNodes } = parentNode;
			const insertionIdx = childNodes[childNodes.length - 1] === referenceNode ? childNodes.length - 1 : childNodes.indexOf(referenceNode);
			childNodes.splice(insertionIdx, 0, newNode);
			newNode.parentNode = parentNode;
		},
		setTemplateContent(templateElement, contentElement) {
			templateElement.content = contentElement;
		},
		getTemplateContent(templateElement) {
			return templateElement.content;
		},
		setDocumentType(document, name, publicId, systemId) {
			const doctypeNode = document.childNodes.find((node) => node.nodeName === "#documentType");
			if (doctypeNode) {
				doctypeNode.name = name;
				doctypeNode.publicId = publicId;
				doctypeNode.systemId = systemId;
			} else {
				const node = {
					nodeName: "#documentType",
					name,
					publicId,
					systemId,
					parentNode: null
				};
				defaultTreeAdapter.appendChild(document, node);
			}
		},
		setDocumentMode(document, mode) {
			document.mode = mode;
		},
		getDocumentMode(document) {
			return document.mode;
		},
		detachNode(node) {
			if (node.parentNode) {
				const { childNodes } = node.parentNode;
				const idx = childNodes[childNodes.length - 1] === node ? childNodes.length - 1 : childNodes.indexOf(node);
				childNodes.splice(idx, 1);
				node.parentNode = null;
			}
		},
		insertText(parentNode, text) {
			if (parentNode.childNodes.length > 0) {
				const prevNode = parentNode.childNodes[parentNode.childNodes.length - 1];
				if (defaultTreeAdapter.isTextNode(prevNode)) {
					prevNode.value += text;
					return;
				}
			}
			defaultTreeAdapter.appendChild(parentNode, defaultTreeAdapter.createTextNode(text));
		},
		insertTextBefore(parentNode, text, referenceNode) {
			const { childNodes } = parentNode;
			const prevNode = childNodes[(childNodes[childNodes.length - 1] === referenceNode ? childNodes.length - 1 : childNodes.indexOf(referenceNode)) - 1];
			if (prevNode && defaultTreeAdapter.isTextNode(prevNode)) prevNode.value += text;
			else defaultTreeAdapter.insertBefore(parentNode, defaultTreeAdapter.createTextNode(text), referenceNode);
		},
		/**
		* Keeps the recipient's names between merges as a map from name to position. The map is rebuilt when the list changed
		* length or has a repeated name, or when a merged name it holds no longer names the entry at that position. A name that
		* other code gives an existing entry between two merges is missed otherwise, and merging it appends it a second time.
		*/
		adoptAttributes(recipient, attrs) {
			if (attrs.length === 0 || attrs === recipient.attrs) return;
			const cached = attrListIndexes.get(recipient.attrs);
			const isIndexed = (cached === null || cached === void 0 ? void 0 : cached.size) === recipient.attrs.length && attrs.every(({ name }) => {
				var _a;
				const index = cached.get(name);
				return index === void 0 || ((_a = recipient.attrs[index]) === null || _a === void 0 ? void 0 : _a.name) === name;
			});
			const recipientAttrsMap = isIndexed ? cached : /* @__PURE__ */ new Map();
			if (!isIndexed) {
				for (let i = 0; i < recipient.attrs.length; i++) {
					const attr = recipient.attrs[i];
					if (attr !== void 0) recipientAttrsMap.set(attr.name, i);
				}
				attrListIndexes.set(recipient.attrs, recipientAttrsMap);
			}
			const adoptedFrom = recipient.attrs.length;
			for (let j = 0; j < attrs.length; j++) if (!recipientAttrsMap.has(attrs[j].name)) recipient.attrs.push(attrs[j]);
			for (let j = adoptedFrom; j < recipient.attrs.length; j++) recipientAttrsMap.set(recipient.attrs[j].name, j);
			if (recipientAttrsMap.size !== recipient.attrs.length) attrListIndexes.delete(recipient.attrs);
		},
		getFirstChild(node) {
			return node.childNodes[0];
		},
		getChildNodes(node) {
			return node.childNodes;
		},
		getParentNode(node) {
			return node.parentNode;
		},
		getAttrList(element) {
			return element.attrs;
		},
		getTagName(element) {
			return element.tagName;
		},
		getNamespaceURI(element) {
			return element.namespaceURI;
		},
		getTextNodeContent(textNode) {
			return textNode.value;
		},
		getCommentNodeContent(commentNode) {
			return commentNode.data;
		},
		getDocumentTypeNodeName(doctypeNode) {
			return doctypeNode.name;
		},
		getDocumentTypeNodePublicId(doctypeNode) {
			return doctypeNode.publicId;
		},
		getDocumentTypeNodeSystemId(doctypeNode) {
			return doctypeNode.systemId;
		},
		isTextNode(node) {
			return node.nodeName === "#text";
		},
		isCommentNode(node) {
			return node.nodeName === "#comment";
		},
		isDocumentTypeNode(node) {
			return node.nodeName === "#documentType";
		},
		isElementNode(node) {
			return Object.prototype.hasOwnProperty.call(node, "tagName");
		},
		setNodeSourceCodeLocation(node, location) {
			node.sourceCodeLocation = location;
		},
		getNodeSourceCodeLocation(node) {
			return node.sourceCodeLocation;
		},
		updateNodeSourceCodeLocation(node, endLocation) {
			node.sourceCodeLocation = _objectSpread2(_objectSpread2({}, node.sourceCodeLocation), endLocation);
		}
	};
	// node_modules/parse5/dist/common/doctype.js
	var VALID_DOCTYPE_NAME = "html";
	var VALID_SYSTEM_ID = "about:legacy-compat";
	var QUIRKS_MODE_SYSTEM_ID = "http://www.ibm.com/data/dtd/v11/ibmxhtml1-transitional.dtd";
	var QUIRKS_MODE_PUBLIC_ID_PREFIXES = [
		"+//silmaril//dtd html pro v0r11 19970101//",
		"-//as//dtd html 3.0 aswedit + extensions//",
		"-//advasoft ltd//dtd html 3.0 aswedit + extensions//",
		"-//ietf//dtd html 2.0 level 1//",
		"-//ietf//dtd html 2.0 level 2//",
		"-//ietf//dtd html 2.0 strict level 1//",
		"-//ietf//dtd html 2.0 strict level 2//",
		"-//ietf//dtd html 2.0 strict//",
		"-//ietf//dtd html 2.0//",
		"-//ietf//dtd html 2.1e//",
		"-//ietf//dtd html 3.0//",
		"-//ietf//dtd html 3.2 final//",
		"-//ietf//dtd html 3.2//",
		"-//ietf//dtd html 3//",
		"-//ietf//dtd html level 0//",
		"-//ietf//dtd html level 1//",
		"-//ietf//dtd html level 2//",
		"-//ietf//dtd html level 3//",
		"-//ietf//dtd html strict level 0//",
		"-//ietf//dtd html strict level 1//",
		"-//ietf//dtd html strict level 2//",
		"-//ietf//dtd html strict level 3//",
		"-//ietf//dtd html strict//",
		"-//ietf//dtd html//",
		"-//metrius//dtd metrius presentational//",
		"-//microsoft//dtd internet explorer 2.0 html strict//",
		"-//microsoft//dtd internet explorer 2.0 html//",
		"-//microsoft//dtd internet explorer 2.0 tables//",
		"-//microsoft//dtd internet explorer 3.0 html strict//",
		"-//microsoft//dtd internet explorer 3.0 html//",
		"-//microsoft//dtd internet explorer 3.0 tables//",
		"-//netscape comm. corp.//dtd html//",
		"-//netscape comm. corp.//dtd strict html//",
		"-//o'reilly and associates//dtd html 2.0//",
		"-//o'reilly and associates//dtd html extended 1.0//",
		"-//o'reilly and associates//dtd html extended relaxed 1.0//",
		"-//sq//dtd html 2.0 hotmetal + extensions//",
		"-//softquad software//dtd hotmetal pro 6.0::19990601::extensions to html 4.0//",
		"-//softquad//dtd hotmetal pro 4.0::19971010::extensions to html 4.0//",
		"-//spyglass//dtd html 2.0 extended//",
		"-//sun microsystems corp.//dtd hotjava html//",
		"-//sun microsystems corp.//dtd hotjava strict html//",
		"-//w3c//dtd html 3 1995-03-24//",
		"-//w3c//dtd html 3.2 draft//",
		"-//w3c//dtd html 3.2 final//",
		"-//w3c//dtd html 3.2//",
		"-//w3c//dtd html 3.2s draft//",
		"-//w3c//dtd html 4.0 frameset//",
		"-//w3c//dtd html 4.0 transitional//",
		"-//w3c//dtd html experimental 19960712//",
		"-//w3c//dtd html experimental 970421//",
		"-//w3c//dtd w3 html//",
		"-//w3o//dtd w3 html 3.0//",
		"-//webtechs//dtd mozilla html 2.0//",
		"-//webtechs//dtd mozilla html//"
	];
	var QUIRKS_MODE_NO_SYSTEM_ID_PUBLIC_ID_PREFIXES = [
		...QUIRKS_MODE_PUBLIC_ID_PREFIXES,
		"-//w3c//dtd html 4.01 frameset//",
		"-//w3c//dtd html 4.01 transitional//"
	];
	var QUIRKS_MODE_PUBLIC_IDS = /* @__PURE__ */ new Set([
		"-//w3o//dtd w3 html strict 3.0//en//",
		"-/w3c/dtd html 4.0 transitional/en",
		"html"
	]);
	var LIMITED_QUIRKS_PUBLIC_ID_PREFIXES = ["-//w3c//dtd xhtml 1.0 frameset//", "-//w3c//dtd xhtml 1.0 transitional//"];
	var LIMITED_QUIRKS_WITH_SYSTEM_ID_PUBLIC_ID_PREFIXES = [
		...LIMITED_QUIRKS_PUBLIC_ID_PREFIXES,
		"-//w3c//dtd html 4.01 frameset//",
		"-//w3c//dtd html 4.01 transitional//"
	];
	function hasPrefix(publicId, prefixes) {
		return prefixes.some((prefix) => publicId.startsWith(prefix));
	}
	function isConforming(token) {
		return token.name === VALID_DOCTYPE_NAME && token.publicId === null && (token.systemId === null || token.systemId === VALID_SYSTEM_ID);
	}
	function getDocumentMode(token) {
		if (token.name !== VALID_DOCTYPE_NAME) return DOCUMENT_MODE.QUIRKS;
		const { systemId } = token;
		if (systemId && systemId.toLowerCase() === QUIRKS_MODE_SYSTEM_ID) return DOCUMENT_MODE.QUIRKS;
		let { publicId } = token;
		if (publicId !== null) {
			publicId = publicId.toLowerCase();
			if (QUIRKS_MODE_PUBLIC_IDS.has(publicId)) return DOCUMENT_MODE.QUIRKS;
			let prefixes = systemId === null ? QUIRKS_MODE_NO_SYSTEM_ID_PUBLIC_ID_PREFIXES : QUIRKS_MODE_PUBLIC_ID_PREFIXES;
			if (hasPrefix(publicId, prefixes)) return DOCUMENT_MODE.QUIRKS;
			prefixes = systemId === null ? LIMITED_QUIRKS_PUBLIC_ID_PREFIXES : LIMITED_QUIRKS_WITH_SYSTEM_ID_PUBLIC_ID_PREFIXES;
			if (hasPrefix(publicId, prefixes)) return DOCUMENT_MODE.LIMITED_QUIRKS;
		}
		return DOCUMENT_MODE.NO_QUIRKS;
	}
	// node_modules/parse5/dist/common/foreign-content.js
	var MIME_TYPES = {
		TEXT_HTML: "text/html",
		APPLICATION_XML: "application/xhtml+xml"
	};
	var DEFINITION_URL_ATTR = "definitionurl";
	var ADJUSTED_DEFINITION_URL_ATTR = "definitionURL";
	var SVG_ATTRS_ADJUSTMENT_MAP = new Map([
		"attributeName",
		"attributeType",
		"baseFrequency",
		"baseProfile",
		"calcMode",
		"clipPathUnits",
		"diffuseConstant",
		"edgeMode",
		"filterUnits",
		"glyphRef",
		"gradientTransform",
		"gradientUnits",
		"kernelMatrix",
		"kernelUnitLength",
		"keyPoints",
		"keySplines",
		"keyTimes",
		"lengthAdjust",
		"limitingConeAngle",
		"markerHeight",
		"markerUnits",
		"markerWidth",
		"maskContentUnits",
		"maskUnits",
		"numOctaves",
		"pathLength",
		"patternContentUnits",
		"patternTransform",
		"patternUnits",
		"pointsAtX",
		"pointsAtY",
		"pointsAtZ",
		"preserveAlpha",
		"preserveAspectRatio",
		"primitiveUnits",
		"refX",
		"refY",
		"repeatCount",
		"repeatDur",
		"requiredExtensions",
		"requiredFeatures",
		"specularConstant",
		"specularExponent",
		"spreadMethod",
		"startOffset",
		"stdDeviation",
		"stitchTiles",
		"surfaceScale",
		"systemLanguage",
		"tableValues",
		"targetX",
		"targetY",
		"textLength",
		"viewBox",
		"viewTarget",
		"xChannelSelector",
		"yChannelSelector",
		"zoomAndPan"
	].map((attr) => [attr.toLowerCase(), attr]));
	var XML_ATTRS_ADJUSTMENT_MAP = /* @__PURE__ */ new Map([
		["xlink:actuate", {
			prefix: "xlink",
			name: "actuate",
			namespace: NS.XLINK
		}],
		["xlink:arcrole", {
			prefix: "xlink",
			name: "arcrole",
			namespace: NS.XLINK
		}],
		["xlink:href", {
			prefix: "xlink",
			name: "href",
			namespace: NS.XLINK
		}],
		["xlink:role", {
			prefix: "xlink",
			name: "role",
			namespace: NS.XLINK
		}],
		["xlink:show", {
			prefix: "xlink",
			name: "show",
			namespace: NS.XLINK
		}],
		["xlink:title", {
			prefix: "xlink",
			name: "title",
			namespace: NS.XLINK
		}],
		["xlink:type", {
			prefix: "xlink",
			name: "type",
			namespace: NS.XLINK
		}],
		["xml:lang", {
			prefix: "xml",
			name: "lang",
			namespace: NS.XML
		}],
		["xml:space", {
			prefix: "xml",
			name: "space",
			namespace: NS.XML
		}],
		["xmlns", {
			prefix: "",
			name: "xmlns",
			namespace: NS.XMLNS
		}],
		["xmlns:xlink", {
			prefix: "xmlns",
			name: "xlink",
			namespace: NS.XMLNS
		}]
	]);
	var SVG_TAG_NAMES_ADJUSTMENT_MAP = new Map([
		"altGlyph",
		"altGlyphDef",
		"altGlyphItem",
		"animateColor",
		"animateMotion",
		"animateTransform",
		"clipPath",
		"feBlend",
		"feColorMatrix",
		"feComponentTransfer",
		"feComposite",
		"feConvolveMatrix",
		"feDiffuseLighting",
		"feDisplacementMap",
		"feDistantLight",
		"feFlood",
		"feFuncA",
		"feFuncB",
		"feFuncG",
		"feFuncR",
		"feGaussianBlur",
		"feImage",
		"feMerge",
		"feMergeNode",
		"feMorphology",
		"feOffset",
		"fePointLight",
		"feSpecularLighting",
		"feSpotLight",
		"feTile",
		"feTurbulence",
		"foreignObject",
		"glyphRef",
		"linearGradient",
		"radialGradient",
		"textPath"
	].map((tn) => [tn.toLowerCase(), tn]));
	var EXITS_FOREIGN_CONTENT = /* @__PURE__ */ new Set([
		TAG_ID.B,
		TAG_ID.BIG,
		TAG_ID.BLOCKQUOTE,
		TAG_ID.BODY,
		TAG_ID.BR,
		TAG_ID.CENTER,
		TAG_ID.CODE,
		TAG_ID.DD,
		TAG_ID.DIV,
		TAG_ID.DL,
		TAG_ID.DT,
		TAG_ID.EM,
		TAG_ID.EMBED,
		TAG_ID.H1,
		TAG_ID.H2,
		TAG_ID.H3,
		TAG_ID.H4,
		TAG_ID.H5,
		TAG_ID.H6,
		TAG_ID.HEAD,
		TAG_ID.HR,
		TAG_ID.I,
		TAG_ID.IMG,
		TAG_ID.LI,
		TAG_ID.LISTING,
		TAG_ID.MENU,
		TAG_ID.META,
		TAG_ID.NOBR,
		TAG_ID.OL,
		TAG_ID.P,
		TAG_ID.PRE,
		TAG_ID.RUBY,
		TAG_ID.S,
		TAG_ID.SMALL,
		TAG_ID.SPAN,
		TAG_ID.STRONG,
		TAG_ID.STRIKE,
		TAG_ID.SUB,
		TAG_ID.SUP,
		TAG_ID.TABLE,
		TAG_ID.TT,
		TAG_ID.U,
		TAG_ID.UL,
		TAG_ID.VAR
	]);
	function causesExit(startTagToken) {
		const tn = startTagToken.tagID;
		return tn === TAG_ID.FONT && startTagToken.attrs.some(({ name }) => name === ATTRS.COLOR || name === ATTRS.SIZE || name === ATTRS.FACE) || EXITS_FOREIGN_CONTENT.has(tn);
	}
	function adjustTokenMathMLAttrs(token) {
		for (let i = 0; i < token.attrs.length; i++) if (token.attrs[i].name === DEFINITION_URL_ATTR) {
			token.attrs[i].name = ADJUSTED_DEFINITION_URL_ATTR;
			break;
		}
	}
	function adjustTokenSVGAttrs(token) {
		for (let i = 0; i < token.attrs.length; i++) {
			const adjustedAttrName = SVG_ATTRS_ADJUSTMENT_MAP.get(token.attrs[i].name);
			if (adjustedAttrName != null) token.attrs[i].name = adjustedAttrName;
		}
	}
	function adjustTokenXMLAttrs(token) {
		for (let i = 0; i < token.attrs.length; i++) {
			const adjustedAttrEntry = XML_ATTRS_ADJUSTMENT_MAP.get(token.attrs[i].name);
			if (adjustedAttrEntry) {
				token.attrs[i].prefix = adjustedAttrEntry.prefix;
				token.attrs[i].name = adjustedAttrEntry.name;
				token.attrs[i].namespace = adjustedAttrEntry.namespace;
			}
		}
	}
	function adjustTokenSVGTagName(token) {
		const adjustedTagName = SVG_TAG_NAMES_ADJUSTMENT_MAP.get(token.tagName);
		if (adjustedTagName != null) {
			token.tagName = adjustedTagName;
			token.tagID = getTagID(token.tagName);
		}
	}
	function isMathMLTextIntegrationPoint(tn, ns) {
		return ns === NS.MATHML && (tn === TAG_ID.MI || tn === TAG_ID.MO || tn === TAG_ID.MN || tn === TAG_ID.MS || tn === TAG_ID.MTEXT);
	}
	function isHtmlIntegrationPoint(tn, ns, attrs) {
		if (ns === NS.MATHML && tn === TAG_ID.ANNOTATION_XML) {
			for (let i = 0; i < attrs.length; i++) if (attrs[i].name === ATTRS.ENCODING) {
				const value = attrs[i].value.toLowerCase();
				return value === MIME_TYPES.TEXT_HTML || value === MIME_TYPES.APPLICATION_XML;
			}
		}
		return ns === NS.SVG && (tn === TAG_ID.FOREIGN_OBJECT || tn === TAG_ID.DESC || tn === TAG_ID.TITLE);
	}
	function isIntegrationPoint(tn, ns, attrs, foreignNS) {
		return (!foreignNS || foreignNS === NS.HTML) && isHtmlIntegrationPoint(tn, ns, attrs) || (!foreignNS || foreignNS === NS.MATHML) && isMathMLTextIntegrationPoint(tn, ns);
	}
	// node_modules/parse5/dist/parser/index.js
	var INSERTION_MODE_TAGS = [
		TAG_ID.TR,
		TAG_ID.TBODY,
		TAG_ID.THEAD,
		TAG_ID.TFOOT,
		TAG_ID.CAPTION,
		TAG_ID.COLGROUP,
		TAG_ID.TABLE,
		TAG_ID.FRAMESET,
		TAG_ID.SELECT,
		TAG_ID.TEMPLATE,
		TAG_ID.TD,
		TAG_ID.TH,
		TAG_ID.HEAD,
		TAG_ID.BODY,
		TAG_ID.HTML
	];
	var HIDDEN_INPUT_TYPE = "hidden";
	var EMPTY_ATTRS = [];
	var AA_OUTER_LOOP_ITER = 8;
	var AA_INNER_LOOP_ITER = 3;
	var InsertionMode;
	(function(InsertionMode) {
		InsertionMode[InsertionMode["INITIAL"] = 0] = "INITIAL";
		InsertionMode[InsertionMode["BEFORE_HTML"] = 1] = "BEFORE_HTML";
		InsertionMode[InsertionMode["BEFORE_HEAD"] = 2] = "BEFORE_HEAD";
		InsertionMode[InsertionMode["IN_HEAD"] = 3] = "IN_HEAD";
		InsertionMode[InsertionMode["IN_HEAD_NO_SCRIPT"] = 4] = "IN_HEAD_NO_SCRIPT";
		InsertionMode[InsertionMode["AFTER_HEAD"] = 5] = "AFTER_HEAD";
		InsertionMode[InsertionMode["IN_BODY"] = 6] = "IN_BODY";
		InsertionMode[InsertionMode["TEXT"] = 7] = "TEXT";
		InsertionMode[InsertionMode["IN_TABLE"] = 8] = "IN_TABLE";
		InsertionMode[InsertionMode["IN_TABLE_TEXT"] = 9] = "IN_TABLE_TEXT";
		InsertionMode[InsertionMode["IN_CAPTION"] = 10] = "IN_CAPTION";
		InsertionMode[InsertionMode["IN_COLUMN_GROUP"] = 11] = "IN_COLUMN_GROUP";
		InsertionMode[InsertionMode["IN_TABLE_BODY"] = 12] = "IN_TABLE_BODY";
		InsertionMode[InsertionMode["IN_ROW"] = 13] = "IN_ROW";
		InsertionMode[InsertionMode["IN_CELL"] = 14] = "IN_CELL";
		InsertionMode[InsertionMode["IN_SELECT"] = 15] = "IN_SELECT";
		InsertionMode[InsertionMode["IN_SELECT_IN_TABLE"] = 16] = "IN_SELECT_IN_TABLE";
		InsertionMode[InsertionMode["IN_TEMPLATE"] = 17] = "IN_TEMPLATE";
		InsertionMode[InsertionMode["AFTER_BODY"] = 18] = "AFTER_BODY";
		InsertionMode[InsertionMode["IN_FRAMESET"] = 19] = "IN_FRAMESET";
		InsertionMode[InsertionMode["AFTER_FRAMESET"] = 20] = "AFTER_FRAMESET";
		InsertionMode[InsertionMode["AFTER_AFTER_BODY"] = 21] = "AFTER_AFTER_BODY";
		InsertionMode[InsertionMode["AFTER_AFTER_FRAMESET"] = 22] = "AFTER_AFTER_FRAMESET";
	})(InsertionMode || (InsertionMode = {}));
	var BASE_LOC = {
		startLine: -1,
		startCol: -1,
		startOffset: -1,
		endLine: -1,
		endCol: -1,
		endOffset: -1
	};
	var TABLE_STRUCTURE_TAGS = /* @__PURE__ */ new Set([
		TAG_ID.TABLE,
		TAG_ID.TBODY,
		TAG_ID.TFOOT,
		TAG_ID.THEAD,
		TAG_ID.TR
	]);
	var defaultParserOptions = {
		scriptingEnabled: true,
		sourceCodeLocationInfo: false,
		treeAdapter: defaultTreeAdapter,
		onParseError: null
	};
	var Parser = class {
		constructor(options, document, 
		/** @internal */
		fragmentContext = null, 
		/** @internal */
		scriptHandler = null) {
			this.fragmentContext = fragmentContext;
			this.scriptHandler = scriptHandler;
			this.currentToken = null;
			this.stopped = false;
			/** @internal */
			this.insertionMode = InsertionMode.INITIAL;
			/** @internal */
			this.originalInsertionMode = InsertionMode.INITIAL;
			/** @internal */
			this.headElement = null;
			/** @internal */
			this.formElement = null;
			/** Indicates that the current node is not an element in the HTML namespace */
			this.currentNotInHTML = false;
			/**
			* The topmost template insertion mode is the last element.
			*
			* @internal
			*/
			this.tmplInsertionModeStack = [];
			/** @internal */
			this.pendingCharacterTokens = [];
			/** @internal */
			this.hasNonWhitespacePendingCharacterToken = false;
			/** @internal */
			this.framesetOk = true;
			/** @internal */
			this.skipNextNewLine = false;
			/** @internal */
			this.fosterParentingEnabled = false;
			this.options = _objectSpread2(_objectSpread2({}, defaultParserOptions), options);
			this.treeAdapter = this.options.treeAdapter;
			this.onParseError = this.options.onParseError;
			if (this.onParseError) this.options.sourceCodeLocationInfo = true;
			this.document = document !== null && document !== void 0 ? document : this.treeAdapter.createDocument();
			this.tokenizer = new Tokenizer(this.options, this);
			this.activeFormattingElements = new FormattingElementList();
			this.fragmentContextID = fragmentContext ? getTagID(this.treeAdapter.getTagName(fragmentContext)) : TAG_ID.UNKNOWN;
			this._setContextModes(fragmentContext !== null && fragmentContext !== void 0 ? fragmentContext : this.document, this.fragmentContextID);
			this.openElements = new OpenElementStack(this.document, this.treeAdapter, this);
		}
		static parse(html, options) {
			const parser = new this(options);
			parser.tokenizer.write(html, true);
			return parser.document;
		}
		static getFragmentParser(fragmentContext, options) {
			const opts = _objectSpread2(_objectSpread2({}, defaultParserOptions), options);
			fragmentContext !== null && fragmentContext !== void 0 || (fragmentContext = opts.treeAdapter.createElement(TAG_NAMES.TEMPLATE, NS.HTML, []));
			const documentMock = opts.treeAdapter.createElement("documentmock", NS.HTML, []);
			const parser = new this(opts, documentMock, fragmentContext);
			if (parser.fragmentContextID === TAG_ID.TEMPLATE) parser.tmplInsertionModeStack.push(InsertionMode.IN_TEMPLATE);
			parser._initTokenizerForFragmentParsing();
			parser._insertFakeRootElement();
			parser._resetInsertionMode();
			parser._findFormInFragmentContext();
			return parser;
		}
		getFragment() {
			const rootElement = this.treeAdapter.getFirstChild(this.document);
			const fragment = this.treeAdapter.createDocumentFragment();
			this._adoptNodes(rootElement, fragment);
			return fragment;
		}
		/** @internal */
		_err(token, code, beforeToken) {
			var _a;
			if (!this.onParseError) return;
			const loc = (_a = token.location) !== null && _a !== void 0 ? _a : BASE_LOC;
			const err = {
				code,
				startLine: loc.startLine,
				startCol: loc.startCol,
				startOffset: loc.startOffset,
				endLine: beforeToken ? loc.startLine : loc.endLine,
				endCol: beforeToken ? loc.startCol : loc.endCol,
				endOffset: beforeToken ? loc.startOffset : loc.endOffset
			};
			this.onParseError(err);
		}
		/** @internal */
		onItemPush(node, tid, isTop) {
			var _a, _b;
			(_b = (_a = this.treeAdapter).onItemPush) === null || _b === void 0 || _b.call(_a, node);
			if (isTop && this.openElements.stackTop > 0) this._setContextModes(node, tid);
		}
		/** @internal */
		onItemPop(node, isTop) {
			var _a, _b, _c;
			if (this.options.sourceCodeLocationInfo) this._setEndLocation(node, this.currentToken);
			(_b = (_a = this.treeAdapter).onItemPop) === null || _b === void 0 || _b.call(_a, node, this.openElements.current);
			(_c = this.annotationXmlIntegrationPoints) === null || _c === void 0 || _c.delete(node);
			if (isTop) {
				let current;
				let currentTagId;
				if (this.openElements.stackTop === 0 && this.fragmentContext) {
					current = this.fragmentContext;
					currentTagId = this.fragmentContextID;
				} else ({current, currentTagId} = this.openElements);
				this._setContextModes(current, currentTagId);
			}
		}
		_setContextModes(current, tid) {
			const isHTML = current === this.document || current && this.treeAdapter.getNamespaceURI(current) === NS.HTML;
			this.currentNotInHTML = !isHTML;
			this.tokenizer.inForeignNode = !isHTML && current !== void 0 && tid !== void 0 && !this._isIntegrationPoint(tid, current);
		}
		/** @protected */
		_switchToTextParsing(currentToken, nextTokenizerState) {
			this._insertElement(currentToken, NS.HTML);
			this.tokenizer.state = nextTokenizerState;
			this.originalInsertionMode = this.insertionMode;
			this.insertionMode = InsertionMode.TEXT;
		}
		switchToPlaintextParsing() {
			this.insertionMode = InsertionMode.TEXT;
			this.originalInsertionMode = InsertionMode.IN_BODY;
			this.tokenizer.state = TokenizerMode.PLAINTEXT;
		}
		/** @protected */
		_getAdjustedCurrentElement() {
			return this.openElements.stackTop === 0 && this.fragmentContext ? this.fragmentContext : this.openElements.current;
		}
		/** @protected */
		_findFormInFragmentContext() {
			let node = this.fragmentContext;
			while (node) {
				if (this.treeAdapter.getTagName(node) === TAG_NAMES.FORM && this.treeAdapter.getNamespaceURI(node) === NS.HTML) {
					this.formElement = node;
					break;
				}
				node = this.treeAdapter.getParentNode(node);
			}
		}
		_initTokenizerForFragmentParsing() {
			if (!this.fragmentContext || this.treeAdapter.getNamespaceURI(this.fragmentContext) !== NS.HTML) return;
			switch (this.fragmentContextID) {
				case TAG_ID.TITLE:
				case TAG_ID.TEXTAREA:
					this.tokenizer.state = TokenizerMode.RCDATA;
					break;
				case TAG_ID.STYLE:
				case TAG_ID.XMP:
				case TAG_ID.IFRAME:
				case TAG_ID.NOEMBED:
				case TAG_ID.NOFRAMES:
				case TAG_ID.NOSCRIPT:
					this.tokenizer.state = TokenizerMode.RAWTEXT;
					break;
				case TAG_ID.SCRIPT:
					this.tokenizer.state = TokenizerMode.SCRIPT_DATA;
					break;
				case TAG_ID.PLAINTEXT: this.tokenizer.state = TokenizerMode.PLAINTEXT;
			}
		}
		/** @protected */
		_setDocumentType(token) {
			const name = token.name || "";
			const publicId = token.publicId || "";
			const systemId = token.systemId || "";
			this.treeAdapter.setDocumentType(this.document, name, publicId, systemId);
			if (token.location) {
				const docTypeNode = this.treeAdapter.getChildNodes(this.document).find((node) => this.treeAdapter.isDocumentTypeNode(node));
				if (docTypeNode) this.treeAdapter.setNodeSourceCodeLocation(docTypeNode, token.location);
			}
		}
		/** @protected */
		_attachElementToTree(element, location, insertionLocation) {
			if (this.options.sourceCodeLocationInfo) {
				const loc = location && _objectSpread2(_objectSpread2({}, location), {}, { startTag: location });
				this.treeAdapter.setNodeSourceCodeLocation(element, loc);
			}
			if (insertionLocation.beforeElement) this.treeAdapter.insertBefore(insertionLocation.parent, element, insertionLocation.beforeElement);
			else this.treeAdapter.appendChild(insertionLocation.parent, element);
		}
		/** @protected */
		_getInsertionLocation() {
			var _a;
			if (this._shouldFosterParentOnInsertion()) return this._findFosterParentingLocation();
			return {
				parent: (_a = this.openElements.currentTmplContentOrNode) !== null && _a !== void 0 ? _a : this.document,
				beforeElement: null
			};
		}
		/** @protected */
		_createElement(tagName, namespaceURI, attrs, intendedParent) {
			var _a, _b;
			const element = this.treeAdapter.createElement(tagName, namespaceURI, attrs);
			(_b = (_a = this.treeAdapter).onElementCreated) === null || _b === void 0 || _b.call(_a, element, {
				intendedParent,
				formElement: this.formElement,
				isInTemplate: this.openElements.tmplCount > 0
			});
			return element;
		}
		/**
		* For self-closing tags. Add an element to the tree, but skip adding it
		* to the stack.
		*/
		/** @protected */
		_appendElement(token, namespaceURI) {
			const insertionLocation = this._getInsertionLocation();
			const element = this._createElement(token.tagName, namespaceURI, token.attrs, insertionLocation.parent);
			this._attachElementToTree(element, token.location, insertionLocation);
		}
		/** @protected */
		_insertElement(token, namespaceURI) {
			const insertionLocation = this._getInsertionLocation();
			const element = this._createElement(token.tagName, namespaceURI, token.attrs, insertionLocation.parent);
			this._attachElementToTree(element, token.location, insertionLocation);
			this.openElements.push(element, token.tagID);
		}
		/** @protected */
		_insertFakeElement(tagName, tagID) {
			const insertionLocation = this._getInsertionLocation();
			const element = this._createElement(tagName, NS.HTML, [], insertionLocation.parent);
			this._attachElementToTree(element, null, insertionLocation);
			this.openElements.push(element, tagID);
		}
		/** @protected */
		_insertTemplate(token) {
			const insertionLocation = this._getInsertionLocation();
			const tmpl = this._createElement(token.tagName, NS.HTML, token.attrs, insertionLocation.parent);
			const content = this.treeAdapter.createDocumentFragment();
			this.treeAdapter.setTemplateContent(tmpl, content);
			this._attachElementToTree(tmpl, token.location, insertionLocation);
			this.openElements.push(tmpl, token.tagID);
			if (this.options.sourceCodeLocationInfo) this.treeAdapter.setNodeSourceCodeLocation(content, null);
		}
		/** @protected */
		_insertFakeRootElement() {
			const element = this._createElement(TAG_NAMES.HTML, NS.HTML, [], this.document);
			if (this.options.sourceCodeLocationInfo) this.treeAdapter.setNodeSourceCodeLocation(element, null);
			this.treeAdapter.appendChild(this.document, element);
			this.openElements.push(element, TAG_ID.HTML);
		}
		/** @protected */
		_appendCommentNode(token, parent) {
			const commentNode = this.treeAdapter.createCommentNode(token.data);
			this.treeAdapter.appendChild(parent, commentNode);
			if (this.options.sourceCodeLocationInfo) this.treeAdapter.setNodeSourceCodeLocation(commentNode, token.location);
		}
		/** @protected */
		_insertCharacters(token) {
			let parent;
			let beforeElement;
			if (this._shouldFosterParentOnInsertion()) {
				({parent, beforeElement} = this._findFosterParentingLocation());
				if (beforeElement) this.treeAdapter.insertTextBefore(parent, token.chars, beforeElement);
				else this.treeAdapter.insertText(parent, token.chars);
			} else {
				parent = this.openElements.currentTmplContentOrNode;
				this.treeAdapter.insertText(parent, token.chars);
			}
			if (!token.location) return;
			const siblings = this.treeAdapter.getChildNodes(parent);
			const textNode = siblings[(beforeElement ? siblings.lastIndexOf(beforeElement) : siblings.length) - 1];
			if (this.treeAdapter.getNodeSourceCodeLocation(textNode)) {
				const { endLine, endCol, endOffset } = token.location;
				this.treeAdapter.updateNodeSourceCodeLocation(textNode, {
					endLine,
					endCol,
					endOffset
				});
			} else if (this.options.sourceCodeLocationInfo) this.treeAdapter.setNodeSourceCodeLocation(textNode, token.location);
		}
		/** @protected */
		_adoptNodes(donor, recipient) {
			const children = [...this.treeAdapter.getChildNodes(donor)];
			for (let i = children.length - 1; i >= 0; i--) this.treeAdapter.detachNode(children[i]);
			for (const child of children) this.treeAdapter.appendChild(recipient, child);
		}
		/** @protected */
		_setEndLocation(element, closingToken) {
			if (this.treeAdapter.getNodeSourceCodeLocation(element) && closingToken.location) {
				const ctLoc = closingToken.location;
				const tn = this.treeAdapter.getTagName(element);
				const endLoc = closingToken.type === TokenType.END_TAG && tn === closingToken.tagName ? {
					endTag: _objectSpread2({}, ctLoc),
					endLine: ctLoc.endLine,
					endCol: ctLoc.endCol,
					endOffset: ctLoc.endOffset
				} : {
					endLine: ctLoc.startLine,
					endCol: ctLoc.startCol,
					endOffset: ctLoc.startOffset
				};
				this.treeAdapter.updateNodeSourceCodeLocation(element, endLoc);
			}
		}
		shouldProcessStartTagTokenInForeignContent(token) {
			if (!this.currentNotInHTML) return false;
			let current;
			let currentTagId;
			if (this.openElements.stackTop === 0 && this.fragmentContext) {
				current = this.fragmentContext;
				currentTagId = this.fragmentContextID;
			} else ({current, currentTagId} = this.openElements);
			if (token.tagID === TAG_ID.SVG && this.treeAdapter.getTagName(current) === TAG_NAMES.ANNOTATION_XML && this.treeAdapter.getNamespaceURI(current) === NS.MATHML) return false;
			return this.tokenizer.inForeignNode || (token.tagID === TAG_ID.MGLYPH || token.tagID === TAG_ID.MALIGNMARK) && currentTagId !== void 0 && !this._isIntegrationPoint(currentTagId, current, NS.HTML);
		}
		/** @protected */
		_processToken(token) {
			switch (token.type) {
				case TokenType.CHARACTER:
					this.onCharacter(token);
					break;
				case TokenType.NULL_CHARACTER:
					this.onNullCharacter(token);
					break;
				case TokenType.COMMENT:
					this.onComment(token);
					break;
				case TokenType.DOCTYPE:
					this.onDoctype(token);
					break;
				case TokenType.START_TAG:
					this._processStartTag(token);
					break;
				case TokenType.END_TAG:
					this.onEndTag(token);
					break;
				case TokenType.EOF:
					this.onEof(token);
					break;
				case TokenType.WHITESPACE_CHARACTER: this.onWhitespaceCharacter(token);
			}
		}
		/** @protected */
		_isIntegrationPoint(tid, element, foreignNS) {
			var _a;
			const ns = this.treeAdapter.getNamespaceURI(element);
			if (tid === TAG_ID.ANNOTATION_XML && ns === NS.MATHML && foreignNS !== NS.MATHML) {
				const verdicts = (_a = this.annotationXmlIntegrationPoints) !== null && _a !== void 0 ? _a : this.annotationXmlIntegrationPoints = /* @__PURE__ */ new Map();
				let isIntegrationPoint$1 = verdicts.get(element);
				if (isIntegrationPoint$1 === void 0) {
					isIntegrationPoint$1 = isIntegrationPoint(tid, ns, this.treeAdapter.getAttrList(element));
					verdicts.set(element, isIntegrationPoint$1);
				}
				return isIntegrationPoint$1;
			}
			return isIntegrationPoint(tid, ns, EMPTY_ATTRS, foreignNS);
		}
		/** @protected */
		_reconstructActiveFormattingElements() {
			let oldest = null;
			for (let entry = this.activeFormattingElements.newest; entry !== null && entry.type === EntryType.Element && !this.openElements.contains(entry.element); entry = entry.older) oldest = entry;
			for (let entry = oldest; entry !== null && entry.type === EntryType.Element; entry = entry.newer) {
				this._insertElement(entry.token, this.treeAdapter.getNamespaceURI(entry.element));
				this.activeFormattingElements.replaceElement(entry, this.openElements.current);
			}
		}
		/** @protected */
		_closeTableCell() {
			this.openElements.generateImpliedEndTags();
			this.openElements.popUntilTableCellPopped();
			this.activeFormattingElements.clearToLastMarker();
			this.insertionMode = InsertionMode.IN_ROW;
		}
		/** @protected */
		_closePElement() {
			this.openElements.generateImpliedEndTagsWithExclusion(TAG_ID.P);
			this.openElements.popUntilTagNamePopped(TAG_ID.P);
		}
		/** @protected */
		_resetInsertionMode() {
			const i = this.openElements.indexOfTopmostOf(INSERTION_MODE_TAGS);
			const tn = i === 0 && this.fragmentContext ? this.fragmentContextID : this.openElements.tagIDs[i];
			const node = i === 0 && this.fragmentContext ? this.fragmentContext : this.openElements.items[i];
			if (node !== void 0 && this.treeAdapter.getNamespaceURI(node) === NS.HTML) switch (tn) {
				case TAG_ID.TR:
					this.insertionMode = InsertionMode.IN_ROW;
					return;
				case TAG_ID.TBODY:
				case TAG_ID.THEAD:
				case TAG_ID.TFOOT:
					this.insertionMode = InsertionMode.IN_TABLE_BODY;
					return;
				case TAG_ID.CAPTION:
					this.insertionMode = InsertionMode.IN_CAPTION;
					return;
				case TAG_ID.COLGROUP:
					this.insertionMode = InsertionMode.IN_COLUMN_GROUP;
					return;
				case TAG_ID.TABLE:
					this.insertionMode = InsertionMode.IN_TABLE;
					return;
				case TAG_ID.BODY:
					this.insertionMode = InsertionMode.IN_BODY;
					return;
				case TAG_ID.FRAMESET:
					this.insertionMode = InsertionMode.IN_FRAMESET;
					return;
				case TAG_ID.SELECT:
					this._resetInsertionModeForSelect(i);
					return;
				case TAG_ID.TEMPLATE:
					this.insertionMode = this.tmplInsertionModeStack[this.tmplInsertionModeStack.length - 1];
					return;
				case TAG_ID.HTML:
					this.insertionMode = this.headElement ? InsertionMode.AFTER_HEAD : InsertionMode.BEFORE_HEAD;
					return;
				case TAG_ID.TD:
				case TAG_ID.TH:
					if (i > 0) {
						this.insertionMode = InsertionMode.IN_CELL;
						return;
					}
					break;
				case TAG_ID.HEAD: if (i > 0) {
					this.insertionMode = InsertionMode.IN_HEAD;
					return;
				}
			}
			this.insertionMode = InsertionMode.IN_BODY;
		}
		/** @protected */
		_resetInsertionModeForSelect(selectIdx) {
			if (selectIdx > 0) {
				const tableIdx = this.openElements.indexOfTopmost(TAG_ID.TABLE);
				if (tableIdx > 0 && tableIdx > this.openElements.indexOfTopmost(TAG_ID.TEMPLATE)) {
					this.insertionMode = InsertionMode.IN_SELECT_IN_TABLE;
					return;
				}
			}
			this.insertionMode = InsertionMode.IN_SELECT;
		}
		/** @protected */
		_isElementCausesFosterParenting(tn) {
			return TABLE_STRUCTURE_TAGS.has(tn);
		}
		/** @protected */
		_shouldFosterParentOnInsertion() {
			return this.fosterParentingEnabled && this.openElements.currentTagId !== void 0 && this._isElementCausesFosterParenting(this.openElements.currentTagId);
		}
		/** @protected */
		_findFosterParentingLocation() {
			const { openElements } = this;
			const tableIdx = openElements.indexOfTopmost(TAG_ID.TABLE);
			const templateIdx = openElements.indexOfTopmost(TAG_ID.TEMPLATE);
			if (templateIdx > tableIdx) return {
				parent: this.treeAdapter.getTemplateContent(openElements.items[templateIdx]),
				beforeElement: null
			};
			if (tableIdx !== -1) {
				const table = openElements.items[tableIdx];
				const parent = this.treeAdapter.getParentNode(table);
				if (parent) return {
					parent,
					beforeElement: table
				};
				return {
					parent: openElements.items[openElements.slotBelow(tableIdx)],
					beforeElement: null
				};
			}
			return {
				parent: openElements.items[0],
				beforeElement: null
			};
		}
		/** @protected */
		_fosterParentElement(element) {
			const location = this._findFosterParentingLocation();
			if (location.beforeElement) this.treeAdapter.insertBefore(location.parent, element, location.beforeElement);
			else this.treeAdapter.appendChild(location.parent, element);
		}
		/** @protected */
		_isSpecialElement(element, id) {
			return SPECIAL_ELEMENTS[this.treeAdapter.getNamespaceURI(element)].has(id);
		}
		/** @internal */
		onCharacter(token) {
			this.skipNextNewLine = false;
			if (this.tokenizer.inForeignNode) {
				characterInForeignContent(this, token);
				return;
			}
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
					tokenInInitialMode(this, token);
					break;
				case InsertionMode.BEFORE_HTML:
					tokenBeforeHtml(this, token);
					break;
				case InsertionMode.BEFORE_HEAD:
					tokenBeforeHead(this, token);
					break;
				case InsertionMode.IN_HEAD:
					tokenInHead(this, token);
					break;
				case InsertionMode.IN_HEAD_NO_SCRIPT:
					tokenInHeadNoScript(this, token);
					break;
				case InsertionMode.AFTER_HEAD:
					tokenAfterHead(this, token);
					break;
				case InsertionMode.IN_BODY:
				case InsertionMode.IN_CAPTION:
				case InsertionMode.IN_CELL:
				case InsertionMode.IN_TEMPLATE:
					characterInBody(this, token);
					break;
				case InsertionMode.TEXT:
				case InsertionMode.IN_SELECT:
				case InsertionMode.IN_SELECT_IN_TABLE:
					this._insertCharacters(token);
					break;
				case InsertionMode.IN_TABLE:
				case InsertionMode.IN_TABLE_BODY:
				case InsertionMode.IN_ROW:
					characterInTable(this, token);
					break;
				case InsertionMode.IN_TABLE_TEXT:
					characterInTableText(this, token);
					break;
				case InsertionMode.IN_COLUMN_GROUP:
					tokenInColumnGroup(this, token);
					break;
				case InsertionMode.AFTER_BODY:
					tokenAfterBody(this, token);
					break;
				case InsertionMode.AFTER_AFTER_BODY: tokenAfterAfterBody(this, token);
			}
		}
		/** @internal */
		onNullCharacter(token) {
			this.skipNextNewLine = false;
			if (this.tokenizer.inForeignNode) {
				nullCharacterInForeignContent(this, token);
				return;
			}
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
					tokenInInitialMode(this, token);
					break;
				case InsertionMode.BEFORE_HTML:
					tokenBeforeHtml(this, token);
					break;
				case InsertionMode.BEFORE_HEAD:
					tokenBeforeHead(this, token);
					break;
				case InsertionMode.IN_HEAD:
					tokenInHead(this, token);
					break;
				case InsertionMode.IN_HEAD_NO_SCRIPT:
					tokenInHeadNoScript(this, token);
					break;
				case InsertionMode.AFTER_HEAD:
					tokenAfterHead(this, token);
					break;
				case InsertionMode.TEXT:
					this._insertCharacters(token);
					break;
				case InsertionMode.IN_TABLE:
				case InsertionMode.IN_TABLE_BODY:
				case InsertionMode.IN_ROW:
					characterInTable(this, token);
					break;
				case InsertionMode.IN_COLUMN_GROUP:
					tokenInColumnGroup(this, token);
					break;
				case InsertionMode.AFTER_BODY:
					tokenAfterBody(this, token);
					break;
				case InsertionMode.AFTER_AFTER_BODY: tokenAfterAfterBody(this, token);
			}
		}
		/** @internal */
		onComment(token) {
			this.skipNextNewLine = false;
			if (this.currentNotInHTML) {
				appendComment(this, token);
				return;
			}
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
				case InsertionMode.BEFORE_HTML:
				case InsertionMode.BEFORE_HEAD:
				case InsertionMode.IN_HEAD:
				case InsertionMode.IN_HEAD_NO_SCRIPT:
				case InsertionMode.AFTER_HEAD:
				case InsertionMode.IN_BODY:
				case InsertionMode.IN_TABLE:
				case InsertionMode.IN_CAPTION:
				case InsertionMode.IN_COLUMN_GROUP:
				case InsertionMode.IN_TABLE_BODY:
				case InsertionMode.IN_ROW:
				case InsertionMode.IN_CELL:
				case InsertionMode.IN_SELECT:
				case InsertionMode.IN_SELECT_IN_TABLE:
				case InsertionMode.IN_TEMPLATE:
				case InsertionMode.IN_FRAMESET:
				case InsertionMode.AFTER_FRAMESET:
					appendComment(this, token);
					break;
				case InsertionMode.IN_TABLE_TEXT:
					tokenInTableText(this, token);
					break;
				case InsertionMode.AFTER_BODY:
					appendCommentToRootHtmlElement(this, token);
					break;
				case InsertionMode.AFTER_AFTER_BODY:
				case InsertionMode.AFTER_AFTER_FRAMESET: appendCommentToDocument(this, token);
			}
		}
		/** @internal */
		onDoctype(token) {
			this.skipNextNewLine = false;
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
					doctypeInInitialMode(this, token);
					break;
				case InsertionMode.BEFORE_HEAD:
				case InsertionMode.IN_HEAD:
				case InsertionMode.IN_HEAD_NO_SCRIPT:
				case InsertionMode.AFTER_HEAD:
					this._err(token, ERR.misplacedDoctype);
					break;
				case InsertionMode.IN_TABLE_TEXT: tokenInTableText(this, token);
			}
		}
		/** @internal */
		onStartTag(token) {
			this.skipNextNewLine = false;
			this.currentToken = token;
			this._processStartTag(token);
			if (token.selfClosing && !token.ackSelfClosing) this._err(token, ERR.nonVoidHtmlElementStartTagWithTrailingSolidus);
		}
		/**
		* Processes a given start tag.
		*
		* `onStartTag` checks if a self-closing tag was recognized. When a token
		* is moved inbetween multiple insertion modes, this check for self-closing
		* could lead to false positives. To avoid this, `_processStartTag` is used
		* for nested calls.
		*
		* @param token The token to process.
		* @protected
		*/
		_processStartTag(token) {
			if (this.shouldProcessStartTagTokenInForeignContent(token)) startTagInForeignContent(this, token);
			else this._startTagOutsideForeignContent(token);
		}
		/** @protected */
		_startTagOutsideForeignContent(token) {
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
					tokenInInitialMode(this, token);
					break;
				case InsertionMode.BEFORE_HTML:
					startTagBeforeHtml(this, token);
					break;
				case InsertionMode.BEFORE_HEAD:
					startTagBeforeHead(this, token);
					break;
				case InsertionMode.IN_HEAD:
					startTagInHead(this, token);
					break;
				case InsertionMode.IN_HEAD_NO_SCRIPT:
					startTagInHeadNoScript(this, token);
					break;
				case InsertionMode.AFTER_HEAD:
					startTagAfterHead(this, token);
					break;
				case InsertionMode.IN_BODY:
					startTagInBody(this, token);
					break;
				case InsertionMode.IN_TABLE:
					startTagInTable(this, token);
					break;
				case InsertionMode.IN_TABLE_TEXT:
					tokenInTableText(this, token);
					break;
				case InsertionMode.IN_CAPTION:
					startTagInCaption(this, token);
					break;
				case InsertionMode.IN_COLUMN_GROUP:
					startTagInColumnGroup(this, token);
					break;
				case InsertionMode.IN_TABLE_BODY:
					startTagInTableBody(this, token);
					break;
				case InsertionMode.IN_ROW:
					startTagInRow(this, token);
					break;
				case InsertionMode.IN_CELL:
					startTagInCell(this, token);
					break;
				case InsertionMode.IN_SELECT:
					startTagInSelect(this, token);
					break;
				case InsertionMode.IN_SELECT_IN_TABLE:
					startTagInSelectInTable(this, token);
					break;
				case InsertionMode.IN_TEMPLATE:
					startTagInTemplate(this, token);
					break;
				case InsertionMode.AFTER_BODY:
					startTagAfterBody(this, token);
					break;
				case InsertionMode.IN_FRAMESET:
					startTagInFrameset(this, token);
					break;
				case InsertionMode.AFTER_FRAMESET:
					startTagAfterFrameset(this, token);
					break;
				case InsertionMode.AFTER_AFTER_BODY:
					startTagAfterAfterBody(this, token);
					break;
				case InsertionMode.AFTER_AFTER_FRAMESET: startTagAfterAfterFrameset(this, token);
			}
		}
		/** @internal */
		onEndTag(token) {
			this.skipNextNewLine = false;
			this.currentToken = token;
			if (this.currentNotInHTML) endTagInForeignContent(this, token);
			else this._endTagOutsideForeignContent(token);
		}
		/** @protected */
		_endTagOutsideForeignContent(token) {
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
					tokenInInitialMode(this, token);
					break;
				case InsertionMode.BEFORE_HTML:
					endTagBeforeHtml(this, token);
					break;
				case InsertionMode.BEFORE_HEAD:
					endTagBeforeHead(this, token);
					break;
				case InsertionMode.IN_HEAD:
					endTagInHead(this, token);
					break;
				case InsertionMode.IN_HEAD_NO_SCRIPT:
					endTagInHeadNoScript(this, token);
					break;
				case InsertionMode.AFTER_HEAD:
					endTagAfterHead(this, token);
					break;
				case InsertionMode.IN_BODY:
					endTagInBody(this, token);
					break;
				case InsertionMode.TEXT:
					endTagInText(this, token);
					break;
				case InsertionMode.IN_TABLE:
					endTagInTable(this, token);
					break;
				case InsertionMode.IN_TABLE_TEXT:
					tokenInTableText(this, token);
					break;
				case InsertionMode.IN_CAPTION:
					endTagInCaption(this, token);
					break;
				case InsertionMode.IN_COLUMN_GROUP:
					endTagInColumnGroup(this, token);
					break;
				case InsertionMode.IN_TABLE_BODY:
					endTagInTableBody(this, token);
					break;
				case InsertionMode.IN_ROW:
					endTagInRow(this, token);
					break;
				case InsertionMode.IN_CELL:
					endTagInCell(this, token);
					break;
				case InsertionMode.IN_SELECT:
					endTagInSelect(this, token);
					break;
				case InsertionMode.IN_SELECT_IN_TABLE:
					endTagInSelectInTable(this, token);
					break;
				case InsertionMode.IN_TEMPLATE:
					endTagInTemplate(this, token);
					break;
				case InsertionMode.AFTER_BODY:
					endTagAfterBody(this, token);
					break;
				case InsertionMode.IN_FRAMESET:
					endTagInFrameset(this, token);
					break;
				case InsertionMode.AFTER_FRAMESET:
					endTagAfterFrameset(this, token);
					break;
				case InsertionMode.AFTER_AFTER_BODY: tokenAfterAfterBody(this, token);
			}
		}
		/** @internal */
		onEof(token) {
			switch (this.insertionMode) {
				case InsertionMode.INITIAL:
					tokenInInitialMode(this, token);
					break;
				case InsertionMode.BEFORE_HTML:
					tokenBeforeHtml(this, token);
					break;
				case InsertionMode.BEFORE_HEAD:
					tokenBeforeHead(this, token);
					break;
				case InsertionMode.IN_HEAD:
					tokenInHead(this, token);
					break;
				case InsertionMode.IN_HEAD_NO_SCRIPT:
					tokenInHeadNoScript(this, token);
					break;
				case InsertionMode.AFTER_HEAD:
					tokenAfterHead(this, token);
					break;
				case InsertionMode.IN_BODY:
				case InsertionMode.IN_TABLE:
				case InsertionMode.IN_CAPTION:
				case InsertionMode.IN_COLUMN_GROUP:
				case InsertionMode.IN_TABLE_BODY:
				case InsertionMode.IN_ROW:
				case InsertionMode.IN_CELL:
				case InsertionMode.IN_SELECT:
				case InsertionMode.IN_SELECT_IN_TABLE:
					eofInBody(this, token);
					break;
				case InsertionMode.TEXT:
					eofInText(this, token);
					break;
				case InsertionMode.IN_TABLE_TEXT:
					tokenInTableText(this, token);
					break;
				case InsertionMode.IN_TEMPLATE:
					eofInTemplate(this, token);
					break;
				case InsertionMode.AFTER_BODY:
				case InsertionMode.IN_FRAMESET:
				case InsertionMode.AFTER_FRAMESET:
				case InsertionMode.AFTER_AFTER_BODY:
				case InsertionMode.AFTER_AFTER_FRAMESET: stopParsing(this, token);
			}
		}
		/** @internal */
		onWhitespaceCharacter(token) {
			if (this.skipNextNewLine) {
				this.skipNextNewLine = false;
				if (token.chars.charCodeAt(0) === CODE_POINTS.LINE_FEED) {
					if (token.chars.length === 1) return;
					token.chars = token.chars.substr(1);
				}
			}
			if (this.tokenizer.inForeignNode) {
				this._insertCharacters(token);
				return;
			}
			switch (this.insertionMode) {
				case InsertionMode.IN_HEAD:
				case InsertionMode.IN_HEAD_NO_SCRIPT:
				case InsertionMode.AFTER_HEAD:
				case InsertionMode.TEXT:
				case InsertionMode.IN_COLUMN_GROUP:
				case InsertionMode.IN_SELECT:
				case InsertionMode.IN_SELECT_IN_TABLE:
				case InsertionMode.IN_FRAMESET:
				case InsertionMode.AFTER_FRAMESET:
					this._insertCharacters(token);
					break;
				case InsertionMode.IN_BODY:
				case InsertionMode.IN_CAPTION:
				case InsertionMode.IN_CELL:
				case InsertionMode.IN_TEMPLATE:
				case InsertionMode.AFTER_BODY:
				case InsertionMode.AFTER_AFTER_BODY:
				case InsertionMode.AFTER_AFTER_FRAMESET:
					whitespaceCharacterInBody(this, token);
					break;
				case InsertionMode.IN_TABLE:
				case InsertionMode.IN_TABLE_BODY:
				case InsertionMode.IN_ROW:
					characterInTable(this, token);
					break;
				case InsertionMode.IN_TABLE_TEXT: whitespaceCharacterInTableText(this, token);
			}
		}
	};
	function aaObtainFormattingElementEntry(p, token) {
		let formattingElementEntry = p.activeFormattingElements.getElementEntryInScopeWithTagName(token.tagName);
		if (formattingElementEntry) {
			if (!p.openElements.contains(formattingElementEntry.element)) {
				p.activeFormattingElements.removeEntry(formattingElementEntry);
				formattingElementEntry = null;
			} else if (!p.openElements.hasInScope(token.tagID, formattingElementEntry.element)) formattingElementEntry = null;
		} else genericEndTagInBody(p, token);
		return formattingElementEntry;
	}
	function aaObtainFurthestBlock(p, formattingElementEntry) {
		const { openElements } = p;
		const formattingIdx = openElements._indexOf(formattingElementEntry.element);
		for (let idx = openElements.slotAbove(formattingIdx); idx !== -1; idx = openElements.slotAbove(idx)) if (p._isSpecialElement(openElements.items[idx], openElements.tagIDs[idx])) return idx;
		openElements.shortenToLength(formattingIdx);
		p.activeFormattingElements.removeEntry(formattingElementEntry);
		return -1;
	}
	function aaInnerLoop(p, furthestBlockIdx, formattingElement) {
		const furthestBlock = p.openElements.items[furthestBlockIdx];
		let lastElement = furthestBlock;
		let nextIdx = p.openElements.slotBelow(furthestBlockIdx);
		const intendedParent = p.openElements.getCommonAncestor(formattingElement);
		for (let i = 0, idx = nextIdx; p.openElements.items[idx] !== formattingElement; i++, idx = nextIdx) {
			let element = p.openElements.items[idx];
			nextIdx = p.openElements.slotBelow(idx);
			const elementEntry = p.activeFormattingElements.getElementEntry(element);
			const counterOverflow = elementEntry && i >= AA_INNER_LOOP_ITER;
			if (!elementEntry || counterOverflow) {
				if (counterOverflow) p.activeFormattingElements.removeEntry(elementEntry);
				p.openElements.removeAt(idx);
			} else {
				element = aaRecreateElementFromEntry(p, elementEntry, intendedParent);
				if (lastElement === furthestBlock) p.activeFormattingElements.bookmark = elementEntry;
				p.treeAdapter.detachNode(lastElement);
				p.treeAdapter.appendChild(element, lastElement);
				lastElement = element;
			}
		}
		return lastElement;
	}
	function aaRecreateElementFromEntry(p, elementEntry, intendedParent) {
		const ns = p.treeAdapter.getNamespaceURI(elementEntry.element);
		const newElement = p._createElement(elementEntry.token.tagName, ns, elementEntry.token.attrs, intendedParent);
		p.openElements.replace(elementEntry.element, newElement);
		p.activeFormattingElements.replaceElement(elementEntry, newElement);
		return newElement;
	}
	function aaInsertLastNodeInCommonAncestor(p, commonAncestor, lastElement) {
		const tid = getTagID(p.treeAdapter.getTagName(commonAncestor));
		if (p._isElementCausesFosterParenting(tid)) p._fosterParentElement(lastElement);
		else {
			const ns = p.treeAdapter.getNamespaceURI(commonAncestor);
			if (tid === TAG_ID.TEMPLATE && ns === NS.HTML) commonAncestor = p.treeAdapter.getTemplateContent(commonAncestor);
			p.treeAdapter.appendChild(commonAncestor, lastElement);
		}
	}
	function aaReplaceFormattingElement(p, furthestBlock, formattingElementEntry) {
		const ns = p.treeAdapter.getNamespaceURI(formattingElementEntry.element);
		const { token } = formattingElementEntry;
		const newElement = p._createElement(token.tagName, ns, token.attrs, furthestBlock);
		p._adoptNodes(furthestBlock, newElement);
		p.treeAdapter.appendChild(furthestBlock, newElement);
		p.activeFormattingElements.insertElementAfterBookmark(newElement, token);
		p.activeFormattingElements.removeEntry(formattingElementEntry);
		const formattingIdx = p.openElements._indexOf(formattingElementEntry.element);
		let furthestBlockIdx = p.openElements.slotAbove(formattingIdx);
		while (p.openElements.items[furthestBlockIdx] !== furthestBlock) furthestBlockIdx = p.openElements.slotAbove(furthestBlockIdx);
		p.openElements.replaceFormattingElement(formattingIdx, furthestBlockIdx, newElement, token.tagID);
	}
	function callAdoptionAgency(p, token) {
		const { current, currentTagId } = p.openElements;
		if (currentTagId === token.tagID && p.treeAdapter.getNamespaceURI(current) === NS.HTML && !p.activeFormattingElements.getElementEntry(current)) {
			p.openElements.pop();
			return;
		}
		for (let i = 0; i < AA_OUTER_LOOP_ITER; i++) {
			const formattingElementEntry = aaObtainFormattingElementEntry(p, token);
			if (!formattingElementEntry) break;
			const furthestBlockIdx = aaObtainFurthestBlock(p, formattingElementEntry);
			if (furthestBlockIdx === -1) break;
			const furthestBlock = p.openElements.items[furthestBlockIdx];
			p.activeFormattingElements.bookmark = formattingElementEntry;
			const lastElement = aaInnerLoop(p, furthestBlockIdx, formattingElementEntry.element);
			const commonAncestor = p.openElements.getCommonAncestor(formattingElementEntry.element);
			p.treeAdapter.detachNode(lastElement);
			if (commonAncestor) aaInsertLastNodeInCommonAncestor(p, commonAncestor, lastElement);
			aaReplaceFormattingElement(p, furthestBlock, formattingElementEntry);
		}
	}
	function appendComment(p, token) {
		p._appendCommentNode(token, p.openElements.currentTmplContentOrNode);
	}
	function appendCommentToRootHtmlElement(p, token) {
		p._appendCommentNode(token, p.openElements.items[0]);
	}
	function appendCommentToDocument(p, token) {
		p._appendCommentNode(token, p.document);
	}
	function stopParsing(p, token) {
		p.stopped = true;
		if (token.location) {
			const target = p.fragmentContext ? 0 : 2;
			for (let i = p.openElements.stackTop; i >= target; i = p.openElements.slotBelow(i)) p._setEndLocation(p.openElements.items[i], token);
			if (!p.fragmentContext && p.openElements.stackTop >= 0) {
				const htmlElement = p.openElements.items[0];
				const htmlLocation = p.treeAdapter.getNodeSourceCodeLocation(htmlElement);
				if (htmlLocation && !htmlLocation.endTag) {
					p._setEndLocation(htmlElement, token);
					if (p.openElements.stackTop >= 1) {
						const bodyElement = p.openElements.items[1];
						const bodyLocation = p.treeAdapter.getNodeSourceCodeLocation(bodyElement);
						if (bodyLocation && !bodyLocation.endTag) p._setEndLocation(bodyElement, token);
					}
				}
			}
		}
	}
	function doctypeInInitialMode(p, token) {
		p._setDocumentType(token);
		const mode = token.forceQuirks ? DOCUMENT_MODE.QUIRKS : getDocumentMode(token);
		if (!isConforming(token)) p._err(token, ERR.nonConformingDoctype);
		p.treeAdapter.setDocumentMode(p.document, mode);
		p.insertionMode = InsertionMode.BEFORE_HTML;
	}
	function tokenInInitialMode(p, token) {
		p._err(token, ERR.missingDoctype, true);
		p.treeAdapter.setDocumentMode(p.document, DOCUMENT_MODE.QUIRKS);
		p.insertionMode = InsertionMode.BEFORE_HTML;
		p._processToken(token);
	}
	function startTagBeforeHtml(p, token) {
		if (token.tagID === TAG_ID.HTML) {
			p._insertElement(token, NS.HTML);
			p.insertionMode = InsertionMode.BEFORE_HEAD;
		} else tokenBeforeHtml(p, token);
	}
	function endTagBeforeHtml(p, token) {
		const tn = token.tagID;
		if (tn === TAG_ID.HTML || tn === TAG_ID.HEAD || tn === TAG_ID.BODY || tn === TAG_ID.BR) tokenBeforeHtml(p, token);
	}
	function tokenBeforeHtml(p, token) {
		p._insertFakeRootElement();
		p.insertionMode = InsertionMode.BEFORE_HEAD;
		p._processToken(token);
	}
	function startTagBeforeHead(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.HEAD:
				p._insertElement(token, NS.HTML);
				p.headElement = p.openElements.current;
				p.insertionMode = InsertionMode.IN_HEAD;
				break;
			default: tokenBeforeHead(p, token);
		}
	}
	function endTagBeforeHead(p, token) {
		const tn = token.tagID;
		if (tn === TAG_ID.HEAD || tn === TAG_ID.BODY || tn === TAG_ID.HTML || tn === TAG_ID.BR) tokenBeforeHead(p, token);
		else p._err(token, ERR.endTagWithoutMatchingOpenElement);
	}
	function tokenBeforeHead(p, token) {
		p._insertFakeElement(TAG_NAMES.HEAD, TAG_ID.HEAD);
		p.headElement = p.openElements.current;
		p.insertionMode = InsertionMode.IN_HEAD;
		p._processToken(token);
	}
	function startTagInHead(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.BASE:
			case TAG_ID.BASEFONT:
			case TAG_ID.BGSOUND:
			case TAG_ID.LINK:
			case TAG_ID.META:
				p._appendElement(token, NS.HTML);
				token.ackSelfClosing = true;
				break;
			case TAG_ID.TITLE:
				p._switchToTextParsing(token, TokenizerMode.RCDATA);
				break;
			case TAG_ID.NOSCRIPT:
				if (p.options.scriptingEnabled) p._switchToTextParsing(token, TokenizerMode.RAWTEXT);
				else {
					p._insertElement(token, NS.HTML);
					p.insertionMode = InsertionMode.IN_HEAD_NO_SCRIPT;
				}
				break;
			case TAG_ID.NOFRAMES:
			case TAG_ID.STYLE:
				p._switchToTextParsing(token, TokenizerMode.RAWTEXT);
				break;
			case TAG_ID.SCRIPT:
				p._switchToTextParsing(token, TokenizerMode.SCRIPT_DATA);
				break;
			case TAG_ID.TEMPLATE:
				p._insertTemplate(token);
				p.activeFormattingElements.insertMarker();
				p.framesetOk = false;
				p.insertionMode = InsertionMode.IN_TEMPLATE;
				p.tmplInsertionModeStack.push(InsertionMode.IN_TEMPLATE);
				break;
			case TAG_ID.HEAD:
				p._err(token, ERR.misplacedStartTagForHeadElement);
				break;
			default: tokenInHead(p, token);
		}
	}
	function endTagInHead(p, token) {
		switch (token.tagID) {
			case TAG_ID.HEAD:
				p.openElements.pop();
				p.insertionMode = InsertionMode.AFTER_HEAD;
				break;
			case TAG_ID.BODY:
			case TAG_ID.BR:
			case TAG_ID.HTML:
				tokenInHead(p, token);
				break;
			case TAG_ID.TEMPLATE:
				templateEndTagInHead(p, token);
				break;
			default: p._err(token, ERR.endTagWithoutMatchingOpenElement);
		}
	}
	function templateEndTagInHead(p, token) {
		if (p.openElements.tmplCount > 0) {
			p.openElements.generateImpliedEndTagsThoroughly();
			if (p.openElements.currentTagId !== TAG_ID.TEMPLATE) p._err(token, ERR.closingOfElementWithOpenChildElements);
			p.openElements.popUntilTagNamePopped(TAG_ID.TEMPLATE);
			p.activeFormattingElements.clearToLastMarker();
			p.tmplInsertionModeStack.pop();
			p._resetInsertionMode();
		} else p._err(token, ERR.endTagWithoutMatchingOpenElement);
	}
	function tokenInHead(p, token) {
		p.openElements.pop();
		p.insertionMode = InsertionMode.AFTER_HEAD;
		p._processToken(token);
	}
	function startTagInHeadNoScript(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.BASEFONT:
			case TAG_ID.BGSOUND:
			case TAG_ID.HEAD:
			case TAG_ID.LINK:
			case TAG_ID.META:
			case TAG_ID.NOFRAMES:
			case TAG_ID.STYLE:
				startTagInHead(p, token);
				break;
			case TAG_ID.NOSCRIPT:
				p._err(token, ERR.nestedNoscriptInHead);
				break;
			default: tokenInHeadNoScript(p, token);
		}
	}
	function endTagInHeadNoScript(p, token) {
		switch (token.tagID) {
			case TAG_ID.NOSCRIPT:
				p.openElements.pop();
				p.insertionMode = InsertionMode.IN_HEAD;
				break;
			case TAG_ID.BR:
				tokenInHeadNoScript(p, token);
				break;
			default: p._err(token, ERR.endTagWithoutMatchingOpenElement);
		}
	}
	function tokenInHeadNoScript(p, token) {
		const errCode = token.type === TokenType.EOF ? ERR.openElementsLeftAfterEof : ERR.disallowedContentInNoscriptInHead;
		p._err(token, errCode);
		p.openElements.pop();
		p.insertionMode = InsertionMode.IN_HEAD;
		p._processToken(token);
	}
	function startTagAfterHead(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.BODY:
				p._insertElement(token, NS.HTML);
				p.framesetOk = false;
				p.insertionMode = InsertionMode.IN_BODY;
				break;
			case TAG_ID.FRAMESET:
				p._insertElement(token, NS.HTML);
				p.insertionMode = InsertionMode.IN_FRAMESET;
				break;
			case TAG_ID.BASE:
			case TAG_ID.BASEFONT:
			case TAG_ID.BGSOUND:
			case TAG_ID.LINK:
			case TAG_ID.META:
			case TAG_ID.NOFRAMES:
			case TAG_ID.SCRIPT:
			case TAG_ID.STYLE:
			case TAG_ID.TEMPLATE:
			case TAG_ID.TITLE:
				p._err(token, ERR.abandonedHeadElementChild);
				p.openElements.push(p.headElement, TAG_ID.HEAD);
				startTagInHead(p, token);
				p.openElements.remove(p.headElement);
				break;
			case TAG_ID.HEAD:
				p._err(token, ERR.misplacedStartTagForHeadElement);
				break;
			default: tokenAfterHead(p, token);
		}
	}
	function endTagAfterHead(p, token) {
		switch (token.tagID) {
			case TAG_ID.BODY:
			case TAG_ID.HTML:
			case TAG_ID.BR:
				tokenAfterHead(p, token);
				break;
			case TAG_ID.TEMPLATE:
				templateEndTagInHead(p, token);
				break;
			default: p._err(token, ERR.endTagWithoutMatchingOpenElement);
		}
	}
	function tokenAfterHead(p, token) {
		p._insertFakeElement(TAG_NAMES.BODY, TAG_ID.BODY);
		p.insertionMode = InsertionMode.IN_BODY;
		modeInBody(p, token);
	}
	function modeInBody(p, token) {
		switch (token.type) {
			case TokenType.CHARACTER:
				characterInBody(p, token);
				break;
			case TokenType.WHITESPACE_CHARACTER:
				whitespaceCharacterInBody(p, token);
				break;
			case TokenType.COMMENT:
				appendComment(p, token);
				break;
			case TokenType.START_TAG:
				startTagInBody(p, token);
				break;
			case TokenType.END_TAG:
				endTagInBody(p, token);
				break;
			case TokenType.EOF: eofInBody(p, token);
		}
	}
	function whitespaceCharacterInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._insertCharacters(token);
	}
	function characterInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._insertCharacters(token);
		p.framesetOk = false;
	}
	function htmlStartTagInBody(p, token) {
		if (p.openElements.tmplCount === 0) p.treeAdapter.adoptAttributes(p.openElements.items[0], token.attrs);
	}
	function bodyStartTagInBody(p, token) {
		const bodyElement = p.openElements.tryPeekProperlyNestedBodyElement();
		if (bodyElement && p.openElements.tmplCount === 0) {
			p.framesetOk = false;
			p.treeAdapter.adoptAttributes(bodyElement, token.attrs);
		}
	}
	function framesetStartTagInBody(p, token) {
		const bodyElement = p.openElements.tryPeekProperlyNestedBodyElement();
		if (p.framesetOk && bodyElement) {
			p.treeAdapter.detachNode(bodyElement);
			p.openElements.popAllUpToHtmlElement();
			p._insertElement(token, NS.HTML);
			p.insertionMode = InsertionMode.IN_FRAMESET;
		}
	}
	function addressStartTagInBody(p, token) {
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._insertElement(token, NS.HTML);
	}
	function numberedHeaderStartTagInBody(p, token) {
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		if (p.openElements.currentTagId !== void 0 && NUMBERED_HEADERS$1.has(p.openElements.currentTagId)) p.openElements.pop();
		p._insertElement(token, NS.HTML);
	}
	function preStartTagInBody(p, token) {
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._insertElement(token, NS.HTML);
		p.skipNextNewLine = true;
		p.framesetOk = false;
	}
	function formStartTagInBody(p, token) {
		const inTemplate = p.openElements.tmplCount > 0;
		if (!p.formElement || inTemplate) {
			if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
			p._insertElement(token, NS.HTML);
			if (!inTemplate) p.formElement = p.openElements.current;
		}
	}
	function listItemStartTagInBody(p, token) {
		p.framesetOk = false;
		const idx = token.tagID === TAG_ID.LI ? p.openElements.indexOfTopmost(TAG_ID.LI) : Math.max(p.openElements.indexOfTopmost(TAG_ID.DD), p.openElements.indexOfTopmost(TAG_ID.DT));
		if (idx !== -1 && !p.openElements.hasListItemBoundaryAbove(idx)) {
			const elementId = p.openElements.tagIDs[idx];
			p.openElements.generateImpliedEndTagsWithExclusion(elementId);
			p.openElements.popUntilTagNamePopped(elementId);
		}
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._insertElement(token, NS.HTML);
	}
	function plaintextStartTagInBody(p, token) {
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._insertElement(token, NS.HTML);
		p.tokenizer.state = TokenizerMode.PLAINTEXT;
	}
	function buttonStartTagInBody(p, token) {
		if (p.openElements.hasInScope(TAG_ID.BUTTON)) {
			p.openElements.generateImpliedEndTags();
			p.openElements.popUntilTagNamePopped(TAG_ID.BUTTON);
		}
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
		p.framesetOk = false;
	}
	function aStartTagInBody(p, token) {
		const activeElementEntry = p.activeFormattingElements.getElementEntryInScopeWithTagName(TAG_NAMES.A);
		if (activeElementEntry) {
			callAdoptionAgency(p, token);
			p.openElements.remove(activeElementEntry.element);
			p.activeFormattingElements.removeEntry(activeElementEntry);
		}
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
		p.activeFormattingElements.pushElement(p.openElements.current, token);
	}
	function bStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
		p.activeFormattingElements.pushElement(p.openElements.current, token);
	}
	function nobrStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		if (p.openElements.hasInScope(TAG_ID.NOBR)) {
			callAdoptionAgency(p, token);
			p._reconstructActiveFormattingElements();
		}
		p._insertElement(token, NS.HTML);
		p.activeFormattingElements.pushElement(p.openElements.current, token);
	}
	function appletStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
		p.activeFormattingElements.insertMarker();
		p.framesetOk = false;
	}
	function tableStartTagInBody(p, token) {
		if (p.treeAdapter.getDocumentMode(p.document) !== DOCUMENT_MODE.QUIRKS && p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._insertElement(token, NS.HTML);
		p.framesetOk = false;
		p.insertionMode = InsertionMode.IN_TABLE;
	}
	function areaStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._appendElement(token, NS.HTML);
		p.framesetOk = false;
		token.ackSelfClosing = true;
	}
	function isHiddenInput(token) {
		const inputType = getTokenAttr(token, ATTRS.TYPE);
		return inputType != null && inputType.toLowerCase() === HIDDEN_INPUT_TYPE;
	}
	function inputStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._appendElement(token, NS.HTML);
		if (!isHiddenInput(token)) p.framesetOk = false;
		token.ackSelfClosing = true;
	}
	function paramStartTagInBody(p, token) {
		p._appendElement(token, NS.HTML);
		token.ackSelfClosing = true;
	}
	function hrStartTagInBody(p, token) {
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._appendElement(token, NS.HTML);
		p.framesetOk = false;
		token.ackSelfClosing = true;
	}
	function imageStartTagInBody(p, token) {
		token.tagName = TAG_NAMES.IMG;
		token.tagID = TAG_ID.IMG;
		areaStartTagInBody(p, token);
	}
	function textareaStartTagInBody(p, token) {
		p._insertElement(token, NS.HTML);
		p.skipNextNewLine = true;
		p.tokenizer.state = TokenizerMode.RCDATA;
		p.originalInsertionMode = p.insertionMode;
		p.framesetOk = false;
		p.insertionMode = InsertionMode.TEXT;
	}
	function xmpStartTagInBody(p, token) {
		if (p.openElements.hasInButtonScope(TAG_ID.P)) p._closePElement();
		p._reconstructActiveFormattingElements();
		p.framesetOk = false;
		p._switchToTextParsing(token, TokenizerMode.RAWTEXT);
	}
	function iframeStartTagInBody(p, token) {
		p.framesetOk = false;
		p._switchToTextParsing(token, TokenizerMode.RAWTEXT);
	}
	function rawTextStartTagInBody(p, token) {
		p._switchToTextParsing(token, TokenizerMode.RAWTEXT);
	}
	function selectStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
		p.framesetOk = false;
		p.insertionMode = p.insertionMode === InsertionMode.IN_TABLE || p.insertionMode === InsertionMode.IN_CAPTION || p.insertionMode === InsertionMode.IN_TABLE_BODY || p.insertionMode === InsertionMode.IN_ROW || p.insertionMode === InsertionMode.IN_CELL ? InsertionMode.IN_SELECT_IN_TABLE : InsertionMode.IN_SELECT;
	}
	function optgroupStartTagInBody(p, token) {
		if (p.openElements.currentTagId === TAG_ID.OPTION) p.openElements.pop();
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
	}
	function rbStartTagInBody(p, token) {
		if (p.openElements.hasInScope(TAG_ID.RUBY)) p.openElements.generateImpliedEndTags();
		p._insertElement(token, NS.HTML);
	}
	function rtStartTagInBody(p, token) {
		if (p.openElements.hasInScope(TAG_ID.RUBY)) p.openElements.generateImpliedEndTagsWithExclusion(TAG_ID.RTC);
		p._insertElement(token, NS.HTML);
	}
	function mathStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		adjustTokenMathMLAttrs(token);
		adjustTokenXMLAttrs(token);
		if (token.selfClosing) p._appendElement(token, NS.MATHML);
		else p._insertElement(token, NS.MATHML);
		token.ackSelfClosing = true;
	}
	function svgStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		adjustTokenSVGAttrs(token);
		adjustTokenXMLAttrs(token);
		if (token.selfClosing) p._appendElement(token, NS.SVG);
		else p._insertElement(token, NS.SVG);
		token.ackSelfClosing = true;
	}
	function genericStartTagInBody(p, token) {
		p._reconstructActiveFormattingElements();
		p._insertElement(token, NS.HTML);
	}
	function startTagInBody(p, token) {
		switch (token.tagID) {
			case TAG_ID.I:
			case TAG_ID.S:
			case TAG_ID.B:
			case TAG_ID.U:
			case TAG_ID.EM:
			case TAG_ID.TT:
			case TAG_ID.BIG:
			case TAG_ID.CODE:
			case TAG_ID.FONT:
			case TAG_ID.SMALL:
			case TAG_ID.STRIKE:
			case TAG_ID.STRONG:
				bStartTagInBody(p, token);
				break;
			case TAG_ID.A:
				aStartTagInBody(p, token);
				break;
			case TAG_ID.H1:
			case TAG_ID.H2:
			case TAG_ID.H3:
			case TAG_ID.H4:
			case TAG_ID.H5:
			case TAG_ID.H6:
				numberedHeaderStartTagInBody(p, token);
				break;
			case TAG_ID.P:
			case TAG_ID.DL:
			case TAG_ID.OL:
			case TAG_ID.UL:
			case TAG_ID.DIV:
			case TAG_ID.DIR:
			case TAG_ID.NAV:
			case TAG_ID.MAIN:
			case TAG_ID.MENU:
			case TAG_ID.ASIDE:
			case TAG_ID.CENTER:
			case TAG_ID.FIGURE:
			case TAG_ID.FOOTER:
			case TAG_ID.HEADER:
			case TAG_ID.HGROUP:
			case TAG_ID.DIALOG:
			case TAG_ID.DETAILS:
			case TAG_ID.ADDRESS:
			case TAG_ID.ARTICLE:
			case TAG_ID.SEARCH:
			case TAG_ID.SECTION:
			case TAG_ID.SUMMARY:
			case TAG_ID.FIELDSET:
			case TAG_ID.BLOCKQUOTE:
			case TAG_ID.FIGCAPTION:
				addressStartTagInBody(p, token);
				break;
			case TAG_ID.LI:
			case TAG_ID.DD:
			case TAG_ID.DT:
				listItemStartTagInBody(p, token);
				break;
			case TAG_ID.BR:
			case TAG_ID.IMG:
			case TAG_ID.WBR:
			case TAG_ID.AREA:
			case TAG_ID.EMBED:
			case TAG_ID.KEYGEN:
				areaStartTagInBody(p, token);
				break;
			case TAG_ID.HR:
				hrStartTagInBody(p, token);
				break;
			case TAG_ID.RB:
			case TAG_ID.RTC:
				rbStartTagInBody(p, token);
				break;
			case TAG_ID.RT:
			case TAG_ID.RP:
				rtStartTagInBody(p, token);
				break;
			case TAG_ID.PRE:
			case TAG_ID.LISTING:
				preStartTagInBody(p, token);
				break;
			case TAG_ID.XMP:
				xmpStartTagInBody(p, token);
				break;
			case TAG_ID.SVG:
				svgStartTagInBody(p, token);
				break;
			case TAG_ID.HTML:
				htmlStartTagInBody(p, token);
				break;
			case TAG_ID.BASE:
			case TAG_ID.LINK:
			case TAG_ID.META:
			case TAG_ID.STYLE:
			case TAG_ID.TITLE:
			case TAG_ID.SCRIPT:
			case TAG_ID.BGSOUND:
			case TAG_ID.BASEFONT:
			case TAG_ID.TEMPLATE:
				startTagInHead(p, token);
				break;
			case TAG_ID.BODY:
				bodyStartTagInBody(p, token);
				break;
			case TAG_ID.FORM:
				formStartTagInBody(p, token);
				break;
			case TAG_ID.NOBR:
				nobrStartTagInBody(p, token);
				break;
			case TAG_ID.MATH:
				mathStartTagInBody(p, token);
				break;
			case TAG_ID.TABLE:
				tableStartTagInBody(p, token);
				break;
			case TAG_ID.INPUT:
				inputStartTagInBody(p, token);
				break;
			case TAG_ID.PARAM:
			case TAG_ID.TRACK:
			case TAG_ID.SOURCE:
				paramStartTagInBody(p, token);
				break;
			case TAG_ID.IMAGE:
				imageStartTagInBody(p, token);
				break;
			case TAG_ID.BUTTON:
				buttonStartTagInBody(p, token);
				break;
			case TAG_ID.APPLET:
			case TAG_ID.OBJECT:
			case TAG_ID.MARQUEE:
				appletStartTagInBody(p, token);
				break;
			case TAG_ID.IFRAME:
				iframeStartTagInBody(p, token);
				break;
			case TAG_ID.SELECT:
				selectStartTagInBody(p, token);
				break;
			case TAG_ID.OPTION:
			case TAG_ID.OPTGROUP:
				optgroupStartTagInBody(p, token);
				break;
			case TAG_ID.NOEMBED:
			case TAG_ID.NOFRAMES:
				rawTextStartTagInBody(p, token);
				break;
			case TAG_ID.FRAMESET:
				framesetStartTagInBody(p, token);
				break;
			case TAG_ID.TEXTAREA:
				textareaStartTagInBody(p, token);
				break;
			case TAG_ID.NOSCRIPT:
				if (p.options.scriptingEnabled) rawTextStartTagInBody(p, token);
				else genericStartTagInBody(p, token);
				break;
			case TAG_ID.PLAINTEXT:
				plaintextStartTagInBody(p, token);
				break;
			case TAG_ID.COL:
			case TAG_ID.TH:
			case TAG_ID.TD:
			case TAG_ID.TR:
			case TAG_ID.HEAD:
			case TAG_ID.FRAME:
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
			case TAG_ID.CAPTION:
			case TAG_ID.COLGROUP: break;
			default: genericStartTagInBody(p, token);
		}
	}
	function bodyEndTagInBody(p, token) {
		if (p.openElements.hasInScope(TAG_ID.BODY)) {
			p.insertionMode = InsertionMode.AFTER_BODY;
			if (p.options.sourceCodeLocationInfo) {
				const bodyElement = p.openElements.tryPeekProperlyNestedBodyElement();
				if (bodyElement) p._setEndLocation(bodyElement, token);
			}
		}
	}
	function htmlEndTagInBody(p, token) {
		if (p.openElements.hasInScope(TAG_ID.BODY)) {
			p.insertionMode = InsertionMode.AFTER_BODY;
			endTagAfterBody(p, token);
		}
	}
	function addressEndTagInBody(p, token) {
		const tn = token.tagID;
		if (p.openElements.hasInScope(tn)) {
			p.openElements.generateImpliedEndTags();
			p.openElements.popUntilTagNamePopped(tn);
		}
	}
	function formEndTagInBody(p) {
		const inTemplate = p.openElements.tmplCount > 0;
		const { formElement } = p;
		if (!inTemplate) p.formElement = null;
		if ((formElement || inTemplate) && p.openElements.hasInScope(TAG_ID.FORM)) {
			p.openElements.generateImpliedEndTags();
			if (inTemplate) p.openElements.popUntilTagNamePopped(TAG_ID.FORM);
			else if (formElement) p.openElements.remove(formElement);
		}
	}
	function pEndTagInBody(p) {
		if (!p.openElements.hasInButtonScope(TAG_ID.P)) p._insertFakeElement(TAG_NAMES.P, TAG_ID.P);
		p._closePElement();
	}
	function liEndTagInBody(p) {
		if (p.openElements.hasInListItemScope(TAG_ID.LI)) {
			p.openElements.generateImpliedEndTagsWithExclusion(TAG_ID.LI);
			p.openElements.popUntilTagNamePopped(TAG_ID.LI);
		}
	}
	function ddEndTagInBody(p, token) {
		const tn = token.tagID;
		if (p.openElements.hasInScope(tn)) {
			p.openElements.generateImpliedEndTagsWithExclusion(tn);
			p.openElements.popUntilTagNamePopped(tn);
		}
	}
	function numberedHeaderEndTagInBody(p) {
		if (p.openElements.hasNumberedHeaderInScope()) {
			p.openElements.generateImpliedEndTags();
			p.openElements.popUntilNumberedHeaderPopped();
		}
	}
	function appletEndTagInBody(p, token) {
		const tn = token.tagID;
		if (p.openElements.hasInScope(tn)) {
			p.openElements.generateImpliedEndTags();
			p.openElements.popUntilTagNamePopped(tn);
			p.activeFormattingElements.clearToLastMarker();
		}
	}
	function brEndTagInBody(p) {
		p._reconstructActiveFormattingElements();
		p._insertFakeElement(TAG_NAMES.BR, TAG_ID.BR);
		p.openElements.pop();
		p.framesetOk = false;
	}
	function genericEndTagInBody(p, token) {
		const tid = token.tagID;
		const i = tid === TAG_ID.UNKNOWN ? p.openElements.indexOfTopmostByName(NS.HTML, token.tagName) : p.openElements.indexOfTopmost(tid);
		if (i > 0 && !p.openElements.hasSpecialElementAbove(i)) {
			p.openElements.generateImpliedEndTagsWithExclusion(tid);
			if (p.openElements.stackTop >= i) p.openElements.shortenToLength(i);
		}
	}
	function endTagInBody(p, token) {
		switch (token.tagID) {
			case TAG_ID.A:
			case TAG_ID.B:
			case TAG_ID.I:
			case TAG_ID.S:
			case TAG_ID.U:
			case TAG_ID.EM:
			case TAG_ID.TT:
			case TAG_ID.BIG:
			case TAG_ID.CODE:
			case TAG_ID.FONT:
			case TAG_ID.NOBR:
			case TAG_ID.SMALL:
			case TAG_ID.STRIKE:
			case TAG_ID.STRONG:
				callAdoptionAgency(p, token);
				break;
			case TAG_ID.P:
				pEndTagInBody(p);
				break;
			case TAG_ID.DL:
			case TAG_ID.UL:
			case TAG_ID.OL:
			case TAG_ID.DIR:
			case TAG_ID.DIV:
			case TAG_ID.NAV:
			case TAG_ID.PRE:
			case TAG_ID.MAIN:
			case TAG_ID.MENU:
			case TAG_ID.ASIDE:
			case TAG_ID.BUTTON:
			case TAG_ID.CENTER:
			case TAG_ID.FIGURE:
			case TAG_ID.FOOTER:
			case TAG_ID.HEADER:
			case TAG_ID.HGROUP:
			case TAG_ID.DIALOG:
			case TAG_ID.ADDRESS:
			case TAG_ID.ARTICLE:
			case TAG_ID.DETAILS:
			case TAG_ID.SEARCH:
			case TAG_ID.SECTION:
			case TAG_ID.SUMMARY:
			case TAG_ID.LISTING:
			case TAG_ID.FIELDSET:
			case TAG_ID.BLOCKQUOTE:
			case TAG_ID.FIGCAPTION:
				addressEndTagInBody(p, token);
				break;
			case TAG_ID.LI:
				liEndTagInBody(p);
				break;
			case TAG_ID.DD:
			case TAG_ID.DT:
				ddEndTagInBody(p, token);
				break;
			case TAG_ID.H1:
			case TAG_ID.H2:
			case TAG_ID.H3:
			case TAG_ID.H4:
			case TAG_ID.H5:
			case TAG_ID.H6:
				numberedHeaderEndTagInBody(p);
				break;
			case TAG_ID.BR:
				brEndTagInBody(p);
				break;
			case TAG_ID.BODY:
				bodyEndTagInBody(p, token);
				break;
			case TAG_ID.HTML:
				htmlEndTagInBody(p, token);
				break;
			case TAG_ID.FORM:
				formEndTagInBody(p);
				break;
			case TAG_ID.APPLET:
			case TAG_ID.OBJECT:
			case TAG_ID.MARQUEE:
				appletEndTagInBody(p, token);
				break;
			case TAG_ID.TEMPLATE:
				templateEndTagInHead(p, token);
				break;
			default: genericEndTagInBody(p, token);
		}
	}
	function eofInBody(p, token) {
		if (p.tmplInsertionModeStack.length > 0) eofInTemplate(p, token);
		else stopParsing(p, token);
	}
	function endTagInText(p, token) {
		var _a;
		if (token.tagID === TAG_ID.SCRIPT) (_a = p.scriptHandler) === null || _a === void 0 || _a.call(p, p.openElements.current);
		p.openElements.pop();
		p.insertionMode = p.originalInsertionMode;
	}
	function eofInText(p, token) {
		p._err(token, ERR.eofInElementThatCanContainOnlyText);
		p.openElements.pop();
		p.insertionMode = p.originalInsertionMode;
		p.onEof(token);
	}
	function characterInTable(p, token) {
		if (p.openElements.currentTagId !== void 0 && TABLE_STRUCTURE_TAGS.has(p.openElements.currentTagId)) {
			p.pendingCharacterTokens.length = 0;
			p.hasNonWhitespacePendingCharacterToken = false;
			p.originalInsertionMode = p.insertionMode;
			p.insertionMode = InsertionMode.IN_TABLE_TEXT;
			switch (token.type) {
				case TokenType.CHARACTER:
					characterInTableText(p, token);
					break;
				case TokenType.WHITESPACE_CHARACTER: whitespaceCharacterInTableText(p, token);
			}
		} else tokenInTable(p, token);
	}
	function captionStartTagInTable(p, token) {
		p.openElements.clearBackToTableContext();
		p.activeFormattingElements.insertMarker();
		p._insertElement(token, NS.HTML);
		p.insertionMode = InsertionMode.IN_CAPTION;
	}
	function colgroupStartTagInTable(p, token) {
		p.openElements.clearBackToTableContext();
		p._insertElement(token, NS.HTML);
		p.insertionMode = InsertionMode.IN_COLUMN_GROUP;
	}
	function colStartTagInTable(p, token) {
		p.openElements.clearBackToTableContext();
		p._insertFakeElement(TAG_NAMES.COLGROUP, TAG_ID.COLGROUP);
		p.insertionMode = InsertionMode.IN_COLUMN_GROUP;
		startTagInColumnGroup(p, token);
	}
	function tbodyStartTagInTable(p, token) {
		p.openElements.clearBackToTableContext();
		p._insertElement(token, NS.HTML);
		p.insertionMode = InsertionMode.IN_TABLE_BODY;
	}
	function tdStartTagInTable(p, token) {
		p.openElements.clearBackToTableContext();
		p._insertFakeElement(TAG_NAMES.TBODY, TAG_ID.TBODY);
		p.insertionMode = InsertionMode.IN_TABLE_BODY;
		startTagInTableBody(p, token);
	}
	function tableStartTagInTable(p, token) {
		if (p.openElements.hasInTableScope(TAG_ID.TABLE)) {
			p.openElements.popUntilTagNamePopped(TAG_ID.TABLE);
			p._resetInsertionMode();
			p._processStartTag(token);
		}
	}
	function inputStartTagInTable(p, token) {
		if (isHiddenInput(token)) p._appendElement(token, NS.HTML);
		else tokenInTable(p, token);
		token.ackSelfClosing = true;
	}
	function formStartTagInTable(p, token) {
		if (!p.formElement && p.openElements.tmplCount === 0) {
			p._insertElement(token, NS.HTML);
			p.formElement = p.openElements.current;
			p.openElements.pop();
		}
	}
	function startTagInTable(p, token) {
		switch (token.tagID) {
			case TAG_ID.TD:
			case TAG_ID.TH:
			case TAG_ID.TR:
				tdStartTagInTable(p, token);
				break;
			case TAG_ID.STYLE:
			case TAG_ID.SCRIPT:
			case TAG_ID.TEMPLATE:
				startTagInHead(p, token);
				break;
			case TAG_ID.COL:
				colStartTagInTable(p, token);
				break;
			case TAG_ID.FORM:
				formStartTagInTable(p, token);
				break;
			case TAG_ID.TABLE:
				tableStartTagInTable(p, token);
				break;
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
				tbodyStartTagInTable(p, token);
				break;
			case TAG_ID.INPUT:
				inputStartTagInTable(p, token);
				break;
			case TAG_ID.CAPTION:
				captionStartTagInTable(p, token);
				break;
			case TAG_ID.COLGROUP:
				colgroupStartTagInTable(p, token);
				break;
			default: tokenInTable(p, token);
		}
	}
	function endTagInTable(p, token) {
		switch (token.tagID) {
			case TAG_ID.TABLE:
				if (p.openElements.hasInTableScope(TAG_ID.TABLE)) {
					p.openElements.popUntilTagNamePopped(TAG_ID.TABLE);
					p._resetInsertionMode();
				}
				break;
			case TAG_ID.TEMPLATE:
				templateEndTagInHead(p, token);
				break;
			case TAG_ID.BODY:
			case TAG_ID.CAPTION:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.HTML:
			case TAG_ID.TBODY:
			case TAG_ID.TD:
			case TAG_ID.TFOOT:
			case TAG_ID.TH:
			case TAG_ID.THEAD:
			case TAG_ID.TR: break;
			default: tokenInTable(p, token);
		}
	}
	function tokenInTable(p, token) {
		const savedFosterParentingState = p.fosterParentingEnabled;
		p.fosterParentingEnabled = true;
		modeInBody(p, token);
		p.fosterParentingEnabled = savedFosterParentingState;
	}
	function whitespaceCharacterInTableText(p, token) {
		p.pendingCharacterTokens.push(token);
	}
	function characterInTableText(p, token) {
		p.pendingCharacterTokens.push(token);
		p.hasNonWhitespacePendingCharacterToken = true;
	}
	function tokenInTableText(p, token) {
		let i = 0;
		if (p.hasNonWhitespacePendingCharacterToken) for (; i < p.pendingCharacterTokens.length; i++) tokenInTable(p, p.pendingCharacterTokens[i]);
		else for (; i < p.pendingCharacterTokens.length; i++) p._insertCharacters(p.pendingCharacterTokens[i]);
		p.insertionMode = p.originalInsertionMode;
		p._processToken(token);
	}
	var TABLE_VOID_ELEMENTS = /* @__PURE__ */ new Set([
		TAG_ID.CAPTION,
		TAG_ID.COL,
		TAG_ID.COLGROUP,
		TAG_ID.TBODY,
		TAG_ID.TD,
		TAG_ID.TFOOT,
		TAG_ID.TH,
		TAG_ID.THEAD,
		TAG_ID.TR
	]);
	function startTagInCaption(p, token) {
		const tn = token.tagID;
		if (TABLE_VOID_ELEMENTS.has(tn)) {
			if (p.openElements.hasInTableScope(TAG_ID.CAPTION)) {
				p.openElements.generateImpliedEndTags();
				p.openElements.popUntilTagNamePopped(TAG_ID.CAPTION);
				p.activeFormattingElements.clearToLastMarker();
				p.insertionMode = InsertionMode.IN_TABLE;
				startTagInTable(p, token);
			}
		} else startTagInBody(p, token);
	}
	function endTagInCaption(p, token) {
		const tn = token.tagID;
		switch (tn) {
			case TAG_ID.CAPTION:
			case TAG_ID.TABLE:
				if (p.openElements.hasInTableScope(TAG_ID.CAPTION)) {
					p.openElements.generateImpliedEndTags();
					p.openElements.popUntilTagNamePopped(TAG_ID.CAPTION);
					p.activeFormattingElements.clearToLastMarker();
					p.insertionMode = InsertionMode.IN_TABLE;
					if (tn === TAG_ID.TABLE) endTagInTable(p, token);
				}
				break;
			case TAG_ID.BODY:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.HTML:
			case TAG_ID.TBODY:
			case TAG_ID.TD:
			case TAG_ID.TFOOT:
			case TAG_ID.TH:
			case TAG_ID.THEAD:
			case TAG_ID.TR: break;
			default: endTagInBody(p, token);
		}
	}
	function startTagInColumnGroup(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.COL:
				p._appendElement(token, NS.HTML);
				token.ackSelfClosing = true;
				break;
			case TAG_ID.TEMPLATE:
				startTagInHead(p, token);
				break;
			default: tokenInColumnGroup(p, token);
		}
	}
	function endTagInColumnGroup(p, token) {
		switch (token.tagID) {
			case TAG_ID.COLGROUP:
				if (p.openElements.currentTagId === TAG_ID.COLGROUP) {
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE;
				}
				break;
			case TAG_ID.TEMPLATE:
				templateEndTagInHead(p, token);
				break;
			case TAG_ID.COL: break;
			default: tokenInColumnGroup(p, token);
		}
	}
	function tokenInColumnGroup(p, token) {
		if (p.openElements.currentTagId === TAG_ID.COLGROUP) {
			p.openElements.pop();
			p.insertionMode = InsertionMode.IN_TABLE;
			p._processToken(token);
		}
	}
	function startTagInTableBody(p, token) {
		switch (token.tagID) {
			case TAG_ID.TR:
				p.openElements.clearBackToTableBodyContext();
				p._insertElement(token, NS.HTML);
				p.insertionMode = InsertionMode.IN_ROW;
				break;
			case TAG_ID.TH:
			case TAG_ID.TD:
				p.openElements.clearBackToTableBodyContext();
				p._insertFakeElement(TAG_NAMES.TR, TAG_ID.TR);
				p.insertionMode = InsertionMode.IN_ROW;
				startTagInRow(p, token);
				break;
			case TAG_ID.CAPTION:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
				if (p.openElements.hasTableBodyContextInTableScope()) {
					p.openElements.clearBackToTableBodyContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE;
					startTagInTable(p, token);
				}
				break;
			default: startTagInTable(p, token);
		}
	}
	function endTagInTableBody(p, token) {
		const tn = token.tagID;
		switch (token.tagID) {
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
				if (p.openElements.hasInTableScope(tn)) {
					p.openElements.clearBackToTableBodyContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE;
				}
				break;
			case TAG_ID.TABLE:
				if (p.openElements.hasTableBodyContextInTableScope()) {
					p.openElements.clearBackToTableBodyContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE;
					endTagInTable(p, token);
				}
				break;
			case TAG_ID.BODY:
			case TAG_ID.CAPTION:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.HTML:
			case TAG_ID.TD:
			case TAG_ID.TH:
			case TAG_ID.TR: break;
			default: endTagInTable(p, token);
		}
	}
	function startTagInRow(p, token) {
		switch (token.tagID) {
			case TAG_ID.TH:
			case TAG_ID.TD:
				p.openElements.clearBackToTableRowContext();
				p._insertElement(token, NS.HTML);
				p.insertionMode = InsertionMode.IN_CELL;
				p.activeFormattingElements.insertMarker();
				break;
			case TAG_ID.CAPTION:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
			case TAG_ID.TR:
				if (p.openElements.hasInTableScope(TAG_ID.TR)) {
					p.openElements.clearBackToTableRowContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE_BODY;
					startTagInTableBody(p, token);
				}
				break;
			default: startTagInTable(p, token);
		}
	}
	function endTagInRow(p, token) {
		switch (token.tagID) {
			case TAG_ID.TR:
				if (p.openElements.hasInTableScope(TAG_ID.TR)) {
					p.openElements.clearBackToTableRowContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE_BODY;
				}
				break;
			case TAG_ID.TABLE:
				if (p.openElements.hasInTableScope(TAG_ID.TR)) {
					p.openElements.clearBackToTableRowContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE_BODY;
					endTagInTableBody(p, token);
				}
				break;
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
				if (p.openElements.hasInTableScope(token.tagID) || p.openElements.hasInTableScope(TAG_ID.TR)) {
					p.openElements.clearBackToTableRowContext();
					p.openElements.pop();
					p.insertionMode = InsertionMode.IN_TABLE_BODY;
					endTagInTableBody(p, token);
				}
				break;
			case TAG_ID.BODY:
			case TAG_ID.CAPTION:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.HTML:
			case TAG_ID.TD:
			case TAG_ID.TH: break;
			default: endTagInTable(p, token);
		}
	}
	function startTagInCell(p, token) {
		const tn = token.tagID;
		if (TABLE_VOID_ELEMENTS.has(tn)) {
			if (p.openElements.hasInTableScope(TAG_ID.TD) || p.openElements.hasInTableScope(TAG_ID.TH)) {
				p._closeTableCell();
				startTagInRow(p, token);
			}
		} else startTagInBody(p, token);
	}
	function endTagInCell(p, token) {
		const tn = token.tagID;
		switch (tn) {
			case TAG_ID.TD:
			case TAG_ID.TH:
				if (p.openElements.hasInTableScope(tn)) {
					p.openElements.generateImpliedEndTags();
					p.openElements.popUntilTagNamePopped(tn);
					p.activeFormattingElements.clearToLastMarker();
					p.insertionMode = InsertionMode.IN_ROW;
				}
				break;
			case TAG_ID.TABLE:
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
			case TAG_ID.TR:
				if (p.openElements.hasInTableScope(tn)) {
					p._closeTableCell();
					endTagInRow(p, token);
				}
				break;
			case TAG_ID.BODY:
			case TAG_ID.CAPTION:
			case TAG_ID.COL:
			case TAG_ID.COLGROUP:
			case TAG_ID.HTML: break;
			default: endTagInBody(p, token);
		}
	}
	function startTagInSelect(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.OPTION:
				if (p.openElements.currentTagId === TAG_ID.OPTION) p.openElements.pop();
				p._insertElement(token, NS.HTML);
				break;
			case TAG_ID.OPTGROUP:
				if (p.openElements.currentTagId === TAG_ID.OPTION) p.openElements.pop();
				if (p.openElements.currentTagId === TAG_ID.OPTGROUP) p.openElements.pop();
				p._insertElement(token, NS.HTML);
				break;
			case TAG_ID.HR:
				if (p.openElements.currentTagId === TAG_ID.OPTION) p.openElements.pop();
				if (p.openElements.currentTagId === TAG_ID.OPTGROUP) p.openElements.pop();
				p._appendElement(token, NS.HTML);
				token.ackSelfClosing = true;
				break;
			case TAG_ID.INPUT:
			case TAG_ID.KEYGEN:
			case TAG_ID.TEXTAREA:
			case TAG_ID.SELECT:
				if (p.openElements.hasInSelectScope(TAG_ID.SELECT)) {
					p.openElements.popUntilTagNamePopped(TAG_ID.SELECT);
					p._resetInsertionMode();
					if (token.tagID !== TAG_ID.SELECT) p._processStartTag(token);
				}
				break;
			case TAG_ID.SCRIPT:
			case TAG_ID.TEMPLATE: startTagInHead(p, token);
		}
	}
	function endTagInSelect(p, token) {
		switch (token.tagID) {
			case TAG_ID.OPTGROUP:
				if (p.openElements.stackTop > 0 && p.openElements.currentTagId === TAG_ID.OPTION && p.openElements.tagIDs[p.openElements.slotBelow(p.openElements.stackTop)] === TAG_ID.OPTGROUP) p.openElements.pop();
				if (p.openElements.currentTagId === TAG_ID.OPTGROUP) p.openElements.pop();
				break;
			case TAG_ID.OPTION:
				if (p.openElements.currentTagId === TAG_ID.OPTION) p.openElements.pop();
				break;
			case TAG_ID.SELECT:
				if (p.openElements.hasInSelectScope(TAG_ID.SELECT)) {
					p.openElements.popUntilTagNamePopped(TAG_ID.SELECT);
					p._resetInsertionMode();
				}
				break;
			case TAG_ID.TEMPLATE: templateEndTagInHead(p, token);
		}
	}
	function startTagInSelectInTable(p, token) {
		const tn = token.tagID;
		if (tn === TAG_ID.CAPTION || tn === TAG_ID.TABLE || tn === TAG_ID.TBODY || tn === TAG_ID.TFOOT || tn === TAG_ID.THEAD || tn === TAG_ID.TR || tn === TAG_ID.TD || tn === TAG_ID.TH) {
			p.openElements.popUntilTagNamePopped(TAG_ID.SELECT);
			p._resetInsertionMode();
			p._processStartTag(token);
		} else startTagInSelect(p, token);
	}
	function endTagInSelectInTable(p, token) {
		const tn = token.tagID;
		if (tn === TAG_ID.CAPTION || tn === TAG_ID.TABLE || tn === TAG_ID.TBODY || tn === TAG_ID.TFOOT || tn === TAG_ID.THEAD || tn === TAG_ID.TR || tn === TAG_ID.TD || tn === TAG_ID.TH) {
			if (p.openElements.hasInTableScope(tn)) {
				p.openElements.popUntilTagNamePopped(TAG_ID.SELECT);
				p._resetInsertionMode();
				p.onEndTag(token);
			}
		} else endTagInSelect(p, token);
	}
	function startTagInTemplate(p, token) {
		switch (token.tagID) {
			case TAG_ID.BASE:
			case TAG_ID.BASEFONT:
			case TAG_ID.BGSOUND:
			case TAG_ID.LINK:
			case TAG_ID.META:
			case TAG_ID.NOFRAMES:
			case TAG_ID.SCRIPT:
			case TAG_ID.STYLE:
			case TAG_ID.TEMPLATE:
			case TAG_ID.TITLE:
				startTagInHead(p, token);
				break;
			case TAG_ID.CAPTION:
			case TAG_ID.COLGROUP:
			case TAG_ID.TBODY:
			case TAG_ID.TFOOT:
			case TAG_ID.THEAD:
				p.tmplInsertionModeStack[p.tmplInsertionModeStack.length - 1] = InsertionMode.IN_TABLE;
				p.insertionMode = InsertionMode.IN_TABLE;
				startTagInTable(p, token);
				break;
			case TAG_ID.COL:
				p.tmplInsertionModeStack[p.tmplInsertionModeStack.length - 1] = InsertionMode.IN_COLUMN_GROUP;
				p.insertionMode = InsertionMode.IN_COLUMN_GROUP;
				startTagInColumnGroup(p, token);
				break;
			case TAG_ID.TR:
				p.tmplInsertionModeStack[p.tmplInsertionModeStack.length - 1] = InsertionMode.IN_TABLE_BODY;
				p.insertionMode = InsertionMode.IN_TABLE_BODY;
				startTagInTableBody(p, token);
				break;
			case TAG_ID.TD:
			case TAG_ID.TH:
				p.tmplInsertionModeStack[p.tmplInsertionModeStack.length - 1] = InsertionMode.IN_ROW;
				p.insertionMode = InsertionMode.IN_ROW;
				startTagInRow(p, token);
				break;
			default:
				p.tmplInsertionModeStack[p.tmplInsertionModeStack.length - 1] = InsertionMode.IN_BODY;
				p.insertionMode = InsertionMode.IN_BODY;
				startTagInBody(p, token);
		}
	}
	function endTagInTemplate(p, token) {
		if (token.tagID === TAG_ID.TEMPLATE) templateEndTagInHead(p, token);
	}
	function eofInTemplate(p, token) {
		if (p.openElements.tmplCount > 0) {
			do {
				p.openElements.popUntilTagNamePopped(TAG_ID.TEMPLATE);
				p.activeFormattingElements.clearToLastMarker();
				p.tmplInsertionModeStack.pop();
			} while (p.openElements.tmplCount > 0);
			p._resetInsertionMode();
			p.onEof(token);
		} else stopParsing(p, token);
	}
	function startTagAfterBody(p, token) {
		if (token.tagID === TAG_ID.HTML) startTagInBody(p, token);
		else tokenAfterBody(p, token);
	}
	function endTagAfterBody(p, token) {
		var _a;
		if (token.tagID === TAG_ID.HTML) {
			if (!p.fragmentContext) p.insertionMode = InsertionMode.AFTER_AFTER_BODY;
			if (p.options.sourceCodeLocationInfo && p.openElements.tagIDs[0] === TAG_ID.HTML) {
				p._setEndLocation(p.openElements.items[0], token);
				const bodyElement = p.openElements.items[1];
				if (bodyElement && !((_a = p.treeAdapter.getNodeSourceCodeLocation(bodyElement)) === null || _a === void 0 ? void 0 : _a.endTag)) p._setEndLocation(bodyElement, token);
			}
		} else tokenAfterBody(p, token);
	}
	function tokenAfterBody(p, token) {
		p.insertionMode = InsertionMode.IN_BODY;
		modeInBody(p, token);
	}
	function startTagInFrameset(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.FRAMESET:
				p._insertElement(token, NS.HTML);
				break;
			case TAG_ID.FRAME:
				p._appendElement(token, NS.HTML);
				token.ackSelfClosing = true;
				break;
			case TAG_ID.NOFRAMES: startTagInHead(p, token);
		}
	}
	function endTagInFrameset(p, token) {
		if (token.tagID === TAG_ID.FRAMESET && !p.openElements.isRootHtmlElementCurrent()) {
			p.openElements.pop();
			if (!p.fragmentContext && p.openElements.currentTagId !== TAG_ID.FRAMESET) p.insertionMode = InsertionMode.AFTER_FRAMESET;
		}
	}
	function startTagAfterFrameset(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.NOFRAMES: startTagInHead(p, token);
		}
	}
	function endTagAfterFrameset(p, token) {
		if (token.tagID === TAG_ID.HTML) p.insertionMode = InsertionMode.AFTER_AFTER_FRAMESET;
	}
	function startTagAfterAfterBody(p, token) {
		if (token.tagID === TAG_ID.HTML) startTagInBody(p, token);
		else tokenAfterAfterBody(p, token);
	}
	function tokenAfterAfterBody(p, token) {
		p.insertionMode = InsertionMode.IN_BODY;
		modeInBody(p, token);
	}
	function startTagAfterAfterFrameset(p, token) {
		switch (token.tagID) {
			case TAG_ID.HTML:
				startTagInBody(p, token);
				break;
			case TAG_ID.NOFRAMES: startTagInHead(p, token);
		}
	}
	function nullCharacterInForeignContent(p, token) {
		token.chars = "�";
		p._insertCharacters(token);
	}
	function characterInForeignContent(p, token) {
		p._insertCharacters(token);
		p.framesetOk = false;
	}
	function popUntilHtmlOrIntegrationPoint(p) {
		while (p.treeAdapter.getNamespaceURI(p.openElements.current) !== NS.HTML && p.openElements.currentTagId !== void 0 && !p._isIntegrationPoint(p.openElements.currentTagId, p.openElements.current)) p.openElements.pop();
	}
	function startTagInForeignContent(p, token) {
		if (causesExit(token)) {
			popUntilHtmlOrIntegrationPoint(p);
			p._startTagOutsideForeignContent(token);
		} else {
			const current = p._getAdjustedCurrentElement();
			const currentNs = p.treeAdapter.getNamespaceURI(current);
			if (currentNs === NS.MATHML) adjustTokenMathMLAttrs(token);
			else if (currentNs === NS.SVG) {
				adjustTokenSVGTagName(token);
				adjustTokenSVGAttrs(token);
			}
			adjustTokenXMLAttrs(token);
			if (token.selfClosing) p._appendElement(token, currentNs);
			else p._insertElement(token, currentNs);
			token.ackSelfClosing = true;
		}
	}
	function endTagInForeignContent(p, token) {
		if (token.tagID === TAG_ID.P || token.tagID === TAG_ID.BR) {
			popUntilHtmlOrIntegrationPoint(p);
			p._endTagOutsideForeignContent(token);
			return;
		}
		if (p.openElements.stackTop === 0) return;
		const { tagName } = token;
		const adjustedTagName = SVG_TAG_NAMES_ADJUSTMENT_MAP.get(tagName);
		const contextNs = p.fragmentContext ? p.treeAdapter.getNamespaceURI(p.fragmentContext) : NS.HTML;
		const i = Math.max(p.openElements.indexOfTopmostByName(NS.SVG, tagName), p.openElements.indexOfTopmostByName(NS.MATHML, tagName), adjustedTagName === void 0 ? -1 : p.openElements.indexOfTopmostByName(NS.SVG, adjustedTagName), contextNs === NS.HTML || contextNs === NS.SVG || contextNs === NS.MATHML ? -1 : p.openElements.indexOfTopmostByName(contextNs, tagName));
		if (i > p.openElements.indexOfTopmostHtmlElement()) {
			token.tagName = p.treeAdapter.getTagName(p.openElements.items[i]);
			p.openElements.shortenToLength(i);
		} else p._endTagOutsideForeignContent(token);
	}
	TAG_NAMES.AREA, TAG_NAMES.BASE, TAG_NAMES.BASEFONT, TAG_NAMES.BGSOUND, TAG_NAMES.BR, TAG_NAMES.COL, TAG_NAMES.EMBED, TAG_NAMES.FRAME, TAG_NAMES.HR, TAG_NAMES.IMG, TAG_NAMES.INPUT, TAG_NAMES.KEYGEN, TAG_NAMES.LINK, TAG_NAMES.META, TAG_NAMES.PARAM, TAG_NAMES.SOURCE, TAG_NAMES.TRACK, TAG_NAMES.WBR;
	// node_modules/parse5/dist/index.js
	/**
	* Parses an HTML string.
	*
	* @param html Input HTML string.
	* @param options Parsing options.
	* @returns Document
	*
	* @example
	*
	* ```js
	* const parse5 = require('parse5');
	*
	* const document = parse5.parse('<!DOCTYPE html><html><head></head><body>Hi there!</body></html>');
	*
	* console.log(document.childNodes[1].tagName); //> 'html'
	*```
	*/
	function parse$2(html, options) {
		return Parser.parse(html, options);
	}
	// node_modules/domelementtype/dist/index.js
	/** Types of elements found in htmlparser2's DOM */
	var ElementType;
	(function(ElementType) {
		/** Type for the root element of a document */
		ElementType["Root"] = "root";
		/** Type for Text */
		ElementType["Text"] = "text";
		/** Type for <? ... ?> */
		ElementType["Directive"] = "directive";
		/** Type for <!-- ... --> */
		ElementType["Comment"] = "comment";
		/** Type for <script> tags */
		ElementType["Script"] = "script";
		/** Type for <style> tags */
		ElementType["Style"] = "style";
		/** Type for Any tag */
		ElementType["Tag"] = "tag";
		/** Type for <![CDATA[ ... ]]> */
		ElementType["CDATA"] = "cdata";
		/** Type for <!doctype ...> */
		ElementType["Doctype"] = "doctype";
	})(ElementType || (ElementType = {}));
	/**
	* Tests whether an element is a tag or not.
	* @param element Element to test
	* @param element.type Node type discriminator to check.
	*/
	function isTag$1(element) {
		return element.type === ElementType.Tag || element.type === ElementType.Script || element.type === ElementType.Style;
	}
	/** Type for the root element of a document */
	var Root = ElementType.Root;
	/** Type for Text */
	var Text$1 = ElementType.Text;
	/** Type for <? ... ?> */
	var Directive = ElementType.Directive;
	/** Type for <!-- ... --> */
	var Comment$1 = ElementType.Comment;
	/** Type for <script> tags */
	var Script = ElementType.Script;
	/** Type for <style> tags */
	var Style = ElementType.Style;
	/** Type for Any tag */
	var Tag = ElementType.Tag;
	/** Type for <![CDATA[ ... ]]> */
	var CDATA$1 = ElementType.CDATA;
	ElementType.Doctype;
	// node_modules/domhandler/dist/node.js
	/**
	* This object will be used as the prototype for Nodes when creating a
	* DOM-Level-1-compliant structure.
	*/
	var Node = class {
		constructor() {
			_defineProperty(this, "parent", null);
			_defineProperty(this, "prev", null);
			_defineProperty(this, "next", null);
			_defineProperty(this, "startIndex", null);
			_defineProperty(this, "endIndex", null);
		}
		/**
		* Same as {@link parent}.
		* [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
		*/
		get parentNode() {
			return this.parent;
		}
		set parentNode(parent) {
			this.parent = parent;
		}
		/**
		* Same as {@link prev}.
		* [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
		*/
		get previousSibling() {
			return this.prev;
		}
		set previousSibling(previous) {
			this.prev = previous;
		}
		/**
		* Same as {@link next}.
		* [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
		*/
		get nextSibling() {
			return this.next;
		}
		set nextSibling(next) {
			this.next = next;
		}
		/**
		* Clone this node, and optionally its children.
		* @param recursive Clone child nodes as well.
		* @returns A clone of the node.
		*/
		cloneNode(recursive = false) {
			return cloneNode(this, recursive);
		}
	};
	/**
	* A node that contains some data.
	*/
	var DataNode = class extends Node {
		/**
		* @param data The content of the data node
		*/
		constructor(data) {
			super();
			_defineProperty(this, "data", void 0);
			this.data = data;
		}
		/**
		* Same as {@link data}.
		* [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
		*/
		get nodeValue() {
			return this.data;
		}
		set nodeValue(data) {
			this.data = data;
		}
	};
	/**
	* Text within the document.
	*/
	var Text = class extends DataNode {
		constructor(..._args) {
			super(..._args);
			_defineProperty(this, "type", ElementType.Text);
		}
		get nodeType() {
			return 3;
		}
	};
	/**
	* Comments within the document.
	*/
	var Comment = class extends DataNode {
		constructor(..._args2) {
			super(..._args2);
			_defineProperty(this, "type", ElementType.Comment);
		}
		get nodeType() {
			return 8;
		}
	};
	/**
	* Processing instructions, including doc types.
	*/
	var ProcessingInstruction = class extends DataNode {
		constructor(name, data) {
			super(data);
			_defineProperty(this, "type", ElementType.Directive);
			_defineProperty(this, "name", void 0);
			_defineProperty(this, "x-name", void 0);
			_defineProperty(this, "x-publicId", void 0);
			_defineProperty(this, "x-systemId", void 0);
			this.name = name;
		}
		get nodeType() {
			return 1;
		}
	};
	/**
	* A node that can have children.
	*/
	var NodeWithChildren = class extends Node {
		/**
		* @param children Children of the node. Only certain node types can have children.
		*/
		constructor(children) {
			super();
			_defineProperty(this, "children", void 0);
			this.children = children;
		}
		/** First child of the node. */
		get firstChild() {
			var _this$children$;
			return (_this$children$ = this.children[0]) !== null && _this$children$ !== void 0 ? _this$children$ : null;
		}
		/** Last child of the node. */
		get lastChild() {
			return this.children.length > 0 ? this.children[this.children.length - 1] : null;
		}
		/**
		* Same as {@link children}.
		* [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
		*/
		get childNodes() {
			return this.children;
		}
		set childNodes(children) {
			this.children = children;
		}
	};
	/**
	* CDATA nodes.
	*/
	var CDATA = class extends NodeWithChildren {
		constructor(..._args3) {
			super(..._args3);
			_defineProperty(this, "type", ElementType.CDATA);
		}
		get nodeType() {
			return 4;
		}
	};
	/**
	* The root node of the document.
	*/
	var Document = class extends NodeWithChildren {
		constructor(..._args4) {
			super(..._args4);
			_defineProperty(this, "type", ElementType.Root);
		}
		get nodeType() {
			return 9;
		}
	};
	/**
	* An element within the DOM.
	*/
	var Element = class extends NodeWithChildren {
		/**
		* @param name Name of the tag, eg. `div`, `span`.
		* @param attribs Object mapping attribute names to attribute values.
		* @param children Children of the node.
		* @param type Node type used for the new node instance.
		*/
		constructor(name, attribs, children = [], type = name === "script" ? ElementType.Script : name === "style" ? ElementType.Style : ElementType.Tag) {
			super(children);
			_defineProperty(this, "name", void 0);
			_defineProperty(this, "attribs", void 0);
			_defineProperty(this, "type", void 0);
			_defineProperty(this, "namespace", void 0);
			_defineProperty(this, "x-attribsNamespace", void 0);
			_defineProperty(this, "x-attribsPrefix", void 0);
			this.name = name;
			this.attribs = attribs;
			this.type = type;
		}
		get nodeType() {
			return 1;
		}
		/**
		* Same as {@link name}.
		* [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
		*/
		get tagName() {
			return this.name;
		}
		set tagName(name) {
			this.name = name;
		}
		get attributes() {
			return Object.keys(this.attribs).map((name) => {
				var _this$xAttribsNamesp, _this$xAttribsPrefix;
				return {
					name,
					value: this.attribs[name],
					namespace: (_this$xAttribsNamesp = this["x-attribsNamespace"]) === null || _this$xAttribsNamesp === void 0 ? void 0 : _this$xAttribsNamesp[name],
					prefix: (_this$xAttribsPrefix = this["x-attribsPrefix"]) === null || _this$xAttribsPrefix === void 0 ? void 0 : _this$xAttribsPrefix[name]
				};
			});
		}
	};
	/**
	* Checks if `node` is an element node.
	* @param node Node to check.
	* @returns `true` if the node is an element node.
	*/
	function isTag(node) {
		return isTag$1(node);
	}
	/**
	* Checks if `node` is a CDATA node.
	* @param node Node to check.
	* @returns `true` if the node is a CDATA node.
	*/
	function isCDATA(node) {
		return node.type === ElementType.CDATA;
	}
	/**
	* Checks if `node` is a text node.
	* @param node Node to check.
	* @returns `true` if the node is a text node.
	*/
	function isText(node) {
		return node.type === ElementType.Text;
	}
	/**
	* Checks if `node` is a comment node.
	* @param node Node to check.
	* @returns `true` if the node is a comment node.
	*/
	function isComment(node) {
		return node.type === ElementType.Comment;
	}
	/**
	* Checks if `node` is a directive node.
	* @param node Node to check.
	* @returns `true` if the node is a directive node.
	*/
	function isDirective(node) {
		return node.type === ElementType.Directive;
	}
	/**
	* Checks if `node` is a document node.
	* @param node Node to check.
	* @returns `true` if the node is a document node.
	*/
	function isDocument(node) {
		return node.type === ElementType.Root;
	}
	/**
	* Checks if `node` has children.
	* @param node Node to check.
	* @returns `true` if the node has children.
	*/
	function hasChildren(node) {
		return Object.hasOwn(node, "children");
	}
	/**
	* Clone a node, and optionally its children.
	* @param node Node to clone.
	* @param recursive Clone child nodes as well.
	* @returns A clone of the node.
	*/
	function cloneNode(node, recursive = false) {
		let result;
		if (isText(node)) result = new Text(node.data);
		else if (isComment(node)) result = new Comment(node.data);
		else if (isTag(node)) {
			const children = recursive ? cloneChildren(node.children) : [];
			const clone = new Element(node.name, _objectSpread2({}, node.attribs), children);
			for (const child of children) child.parent = clone;
			if (node.namespace != null) clone.namespace = node.namespace;
			if (node["x-attribsNamespace"]) clone["x-attribsNamespace"] = _objectSpread2({}, node["x-attribsNamespace"]);
			if (node["x-attribsPrefix"]) clone["x-attribsPrefix"] = _objectSpread2({}, node["x-attribsPrefix"]);
			result = clone;
		} else if (isCDATA(node)) {
			const children = recursive ? cloneChildren(node.children) : [];
			const clone = new CDATA(children);
			for (const child of children) child.parent = clone;
			result = clone;
		} else if (isDocument(node)) {
			const children = recursive ? cloneChildren(node.children) : [];
			const clone = new Document(children);
			for (const child of children) child.parent = clone;
			if (node["x-mode"]) clone["x-mode"] = node["x-mode"];
			result = clone;
		} else if (isDirective(node)) {
			const instruction = new ProcessingInstruction(node.name, node.data);
			if (node["x-name"] != null) {
				instruction["x-name"] = node["x-name"];
				instruction["x-publicId"] = node["x-publicId"];
				instruction["x-systemId"] = node["x-systemId"];
			}
			result = instruction;
		} else throw new Error(`Not implemented yet: ${node.type}`);
		result.startIndex = node.startIndex;
		result.endIndex = node.endIndex;
		if (node.sourceCodeLocation != null) result.sourceCodeLocation = node.sourceCodeLocation;
		return result;
	}
	/**
	* Clone a list of child nodes.
	* @param childs The child nodes to clone.
	* @returns A list of cloned child nodes.
	*/
	function cloneChildren(childs) {
		const children = childs.map((child) => cloneNode(child, true));
		for (let index = 1; index < children.length; index++) {
			children[index].prev = children[index - 1];
			children[index - 1].next = children[index];
		}
		return children;
	}
	// node_modules/parse5-htmlparser2-tree-adapter/dist/index.js
	function enquoteDoctypeId(id) {
		const quote = id.includes("\"") ? "'" : "\"";
		return quote + id + quote;
	}
	/** @internal */
	function serializeDoctypeContent(name, publicId, systemId) {
		let str = "!DOCTYPE ";
		if (name) str += name;
		if (publicId) str += ` PUBLIC ${enquoteDoctypeId(publicId)}`;
		else if (systemId) str += " SYSTEM";
		if (systemId) str += ` ${enquoteDoctypeId(systemId)}`;
		return str;
	}
	var adapter = {
		isCommentNode: isComment,
		isElementNode: isTag,
		isTextNode: isText,
		createDocument() {
			const node = new Document([]);
			node["x-mode"] = DOCUMENT_MODE.NO_QUIRKS;
			return node;
		},
		createDocumentFragment() {
			return new Document([]);
		},
		createElement(tagName, namespaceURI, attrs) {
			const attribs = Object.create(null);
			const attribsNamespace = Object.create(null);
			const attribsPrefix = Object.create(null);
			for (let i = 0; i < attrs.length; i++) {
				const attrName = attrs[i].name;
				attribs[attrName] = attrs[i].value;
				attribsNamespace[attrName] = attrs[i].namespace;
				attribsPrefix[attrName] = attrs[i].prefix;
			}
			const node = new Element(tagName, attribs, []);
			node.namespace = namespaceURI;
			node["x-attribsNamespace"] = attribsNamespace;
			node["x-attribsPrefix"] = attribsPrefix;
			return node;
		},
		createCommentNode(data) {
			return new Comment(data);
		},
		createTextNode(value) {
			return new Text(value);
		},
		appendChild(parentNode, newNode) {
			const prev = parentNode.children[parentNode.children.length - 1];
			if (prev) {
				prev.next = newNode;
				newNode.prev = prev;
			}
			parentNode.children.push(newNode);
			newNode.parent = parentNode;
		},
		insertBefore(parentNode, newNode, referenceNode) {
			const { children } = parentNode;
			const insertionIdx = children[children.length - 1] === referenceNode ? children.length - 1 : children.indexOf(referenceNode);
			const { prev } = referenceNode;
			if (prev) {
				prev.next = newNode;
				newNode.prev = prev;
			}
			referenceNode.prev = newNode;
			newNode.next = referenceNode;
			parentNode.children.splice(insertionIdx, 0, newNode);
			newNode.parent = parentNode;
		},
		setTemplateContent(templateElement, contentElement) {
			adapter.appendChild(templateElement, contentElement);
		},
		getTemplateContent(templateElement) {
			return templateElement.children[0];
		},
		setDocumentType(document, name, publicId, systemId) {
			const data = serializeDoctypeContent(name, publicId, systemId);
			let doctypeNode = document.children.find((node) => isDirective(node) && node.name === "!doctype");
			if (doctypeNode) doctypeNode.data = data !== null && data !== void 0 ? data : null;
			else {
				doctypeNode = new ProcessingInstruction("!doctype", data);
				adapter.appendChild(document, doctypeNode);
			}
			doctypeNode["x-name"] = name;
			doctypeNode["x-publicId"] = publicId;
			doctypeNode["x-systemId"] = systemId;
		},
		setDocumentMode(document, mode) {
			document["x-mode"] = mode;
		},
		getDocumentMode(document) {
			return document["x-mode"];
		},
		detachNode(node) {
			if (node.parent) {
				const { children } = node.parent;
				const idx = children[children.length - 1] === node ? children.length - 1 : children.indexOf(node);
				const { prev, next } = node;
				node.prev = null;
				node.next = null;
				if (prev) prev.next = next;
				if (next) next.prev = prev;
				children.splice(idx, 1);
				node.parent = null;
			}
		},
		insertText(parentNode, text) {
			const lastChild = parentNode.children[parentNode.children.length - 1];
			if (lastChild && isText(lastChild)) lastChild.data += text;
			else adapter.appendChild(parentNode, adapter.createTextNode(text));
		},
		insertTextBefore(parentNode, text, referenceNode) {
			const prevNode = referenceNode.prev;
			if (prevNode && isText(prevNode)) prevNode.data += text;
			else adapter.insertBefore(parentNode, adapter.createTextNode(text), referenceNode);
		},
		adoptAttributes(recipient, attrs) {
			for (let i = 0; i < attrs.length; i++) {
				const attrName = attrs[i].name;
				if (recipient.attribs[attrName] === void 0) {
					recipient.attribs[attrName] = attrs[i].value;
					recipient["x-attribsNamespace"][attrName] = attrs[i].namespace;
					recipient["x-attribsPrefix"][attrName] = attrs[i].prefix;
				}
			}
		},
		getFirstChild(node) {
			return node.children[0];
		},
		getChildNodes(node) {
			return node.children;
		},
		getParentNode(node) {
			return node.parent;
		},
		getAttrList(element) {
			return element.attributes;
		},
		getTagName(element) {
			return element.name;
		},
		getNamespaceURI(element) {
			return element.namespace;
		},
		getTextNodeContent(textNode) {
			return textNode.data;
		},
		getCommentNodeContent(commentNode) {
			return commentNode.data;
		},
		getDocumentTypeNodeName(doctypeNode) {
			var _a;
			return (_a = doctypeNode["x-name"]) !== null && _a !== void 0 ? _a : "";
		},
		getDocumentTypeNodePublicId(doctypeNode) {
			var _a;
			return (_a = doctypeNode["x-publicId"]) !== null && _a !== void 0 ? _a : "";
		},
		getDocumentTypeNodeSystemId(doctypeNode) {
			var _a;
			return (_a = doctypeNode["x-systemId"]) !== null && _a !== void 0 ? _a : "";
		},
		isDocumentTypeNode(node) {
			return isDirective(node) && node.name === "!doctype";
		},
		setNodeSourceCodeLocation(node, location) {
			if (location) {
				node.startIndex = location.startOffset;
				node.endIndex = location.endOffset;
			}
			node.sourceCodeLocation = location;
		},
		getNodeSourceCodeLocation(node) {
			return node.sourceCodeLocation;
		},
		updateNodeSourceCodeLocation(node, endLocation) {
			if (endLocation.endOffset != null) node.endIndex = endLocation.endOffset;
			node.sourceCodeLocation = _objectSpread2(_objectSpread2({}, node.sourceCodeLocation), endLocation);
		}
	};
	// src/html/dom.ts
	var NOT_IN_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
	var SURROGATES = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g;
	/** Text without the characters XML doesn't allow */
	var withoutInvalidCharacters = (text) => text.replace(NOT_IN_XML, "").replace(SURROGATES, (match) => match.length === 2 ? match : "");
	var withValidValues = (attributes) => attributes.map((attribute) => _objectSpread2(_objectSpread2({}, attribute), {}, { value: withoutInvalidCharacters(attribute.value) }));
	var TREE_ADAPTER = _objectSpread2(_objectSpread2({}, adapter), {}, {
		createElement: (tagName, namespaceURI, attributes) => adapter.createElement(tagName, namespaceURI, withValidValues(attributes)),
		adoptAttributes: (recipient, attributes) => adapter.adoptAttributes(recipient, withValidValues(attributes)),
		insertText: (parent, text) => {
			const valid = withoutInvalidCharacters(text);
			if (valid !== "") adapter.insertText(parent, valid);
		},
		insertTextBefore: (parent, text, reference) => {
			const valid = withoutInvalidCharacters(text);
			if (valid !== "") adapter.insertTextBefore(parent, valid, reference);
		}
	});
	/** Parses HTML as a browser does, without the characters XML doesn't allow in its text and attribute values */
	var parseHtml = (html) => parse$2(html, { treeAdapter: TREE_ADAPTER });
	/** Whether a node is an element: `<script>` and `<style>` are elements of their own types */
	var isElement = (node) => node.type === "tag" || node.type === "script" || node.type === "style";
	/** An element's children that are elements */
	var elementsOf = (element) => element.children.filter(isElement);
	/**
	* The text in a node and the elements in it, in order, read without recursion, so no depth of elements is too deep
	*
	* @param skipped - Elements in it whose text is left out
	*/
	var textOf = (node, skipped = /* @__PURE__ */ new Set()) => {
		const stack = [node];
		let text = "";
		while (stack.length > 0) {
			const current = stack.pop();
			if (skipped.has(current)) continue;
			if (current.type === "text") text += current.data;
			else if ("children" in current) for (let index = current.children.length - 1; index >= 0; index--) stack.push(current.children[index]);
		}
		return text;
	};
	/** An element and the elements in it, in order, read without recursion, so no depth of elements is too deep */
	var descendantsOf = (element) => {
		const elements = [];
		const stack = [element];
		while (stack.length > 0) {
			const current = stack.pop();
			elements.push(current);
			const children = elementsOf(current);
			for (let index = children.length - 1; index >= 0; index--) stack.push(children[index]);
		}
		return elements;
	};
	/** Whether an element has a class */
	var hasClass = (element, name) => {
		var _element$attribs$clas;
		return ((_element$attribs$clas = element.attribs.class) !== null && _element$attribs$clas !== void 0 ? _element$attribs$clas : "").split(/\s+/).includes(name);
	};
	/**
	* The id in a link's fragment, such as `fn:1` for `#fn%3A1`, without the characters XML doesn't allow that it has
	* percent-encoded, as they were left out of the ids it goes to as the HTML was parsed
	*/
	var decodeFragment = (fragment) => {
		try {
			return withoutInvalidCharacters(decodeURIComponent(fragment));
		} catch (_unused) {
			return fragment;
		}
	};
	/**
	* A link's address as a URL parser reads it, without the tabs and new lines anywhere in it, and the control characters
	* and spaces around it, with a delete character percent-encoded. The other control characters, which XML doesn't
	* allow, were left out as the HTML was parsed
	*/
	var hrefOf = (element) => {
		var _element$attribs$href;
		return (_element$attribs$href = element.attribs.href) === null || _element$attribs$href === void 0 ? void 0 : _element$attribs$href.replace(/[\t\n\r]/g, "").replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, "").replace(/\u007F/g, "%7F");
	};
	// src/html/css/css-syntax.ts
	/** The closing bracket of each opening one */
	var CLOSING_BRACKETS = /* @__PURE__ */ new Map([
		["(", ")"],
		["[", "]"],
		["{", "}"]
	]);
	/**
	* The CSS without its comments, each of which is a space, as it separates what is on either side of it. A comment
	* that isn't closed runs to the end. Comments in strings are part of the strings. Each of its new lines is a `\n`, as CSS
	* reads them: https://www.w3.org/TR/css-syntax-3/#input-preprocessing
	*/
	var withoutComments = (written) => {
		const css = written.replace(/\r\n?|\f/g, "\n");
		let result = "";
		let index = 0;
		while (index < css.length) {
			const character = css[index];
			if (character === "/" && css[index + 1] === "*") {
				const end = css.indexOf("*/", index + 2);
				result += " ";
				index = end === -1 ? css.length : end + 2;
			} else if (character === "\"" || character === "'") {
				const end = endOfString(css, index);
				result += css.slice(index, end);
				index = end;
			} else {
				result += character;
				index++;
			}
		}
		return result;
	};
	var ESCAPED_CODE = /^[\da-f]{1,6}[ \t\n]?/i;
	/** The index after the string that starts at `start`, after its closing quote, or at the end of a line it doesn't close */
	var endOfString = (css, start) => {
		const quote = css[start];
		let index = start + 1;
		while (index < css.length && css[index] !== quote && css[index] !== "\n") {
			var _ESCAPED_CODE$exec$0$, _ESCAPED_CODE$exec;
			index += css[index] === "\\" ? 1 + ((_ESCAPED_CODE$exec$0$ = (_ESCAPED_CODE$exec = ESCAPED_CODE.exec(css.slice(index + 1, index + 8))) === null || _ESCAPED_CODE$exec === void 0 ? void 0 : _ESCAPED_CODE$exec[0].length) !== null && _ESCAPED_CODE$exec$0$ !== void 0 ? _ESCAPED_CODE$exec$0$ : 1) : 1;
		}
		return Math.min(index + 1, css.length);
	};
	/**
	* The index of the first of the characters given, from `start`, that isn't in a string or in brackets, in CSS without
	* comments, or its length if there is none. A closing bracket without an opening one is skipped over, as is anything
	* after a backslash.
	*/
	var indexOfTopLevel = (css, start, characters) => {
		const closing = [];
		let index = start;
		while (index < css.length) {
			const character = css[index];
			if (character === "\\") {
				index += 2;
				continue;
			}
			if (character === "\"" || character === "'") {
				index = endOfString(css, index);
				continue;
			}
			const closer = CLOSING_BRACKETS.get(character);
			if (closing.length === 0 && characters.includes(character)) return index;
			if (closer !== void 0) closing.push(closer);
			else if (character === closing[closing.length - 1]) closing.pop();
			index++;
		}
		return css.length;
	};
	/**
	* Splits CSS without comments at each of the characters given that isn't in a string or in brackets. A closing
	* bracket without an opening one is skipped over, as is anything after a backslash.
	*/
	var splitTopLevel = (css, separators) => {
		const parts = [];
		let start = 0;
		let end = indexOfTopLevel(css, start, separators);
		while (end < css.length) {
			parts.push(css.slice(start, end));
			start = end + 1;
			end = indexOfTopLevel(css, start, separators);
		}
		parts.push(css.slice(start));
		return parts;
	};
	var PROPERTY = /^(?:--[^\s:]+|-?[a-z_][a-z0-9_-]*)$/i;
	var IMPORTANT = /!\s*important\s*$/i;
	/**
	* Reads the declarations of a `style` attribute, or of a rule's block. A declaration without a property, a colon or
	* a value is left out, as is one with a block in it, such as a nested rule.
	*/
	var parseDeclarations = (css) => splitTopLevel(withoutComments(css), ";").flatMap((text) => {
		const colon = splitTopLevel(text, ":")[0].length;
		const property = text.slice(0, colon).trim();
		const written = text.slice(colon + 1).trim();
		const important = IMPORTANT.test(written);
		const value = important ? written.replace(IMPORTANT, "").trim() : written;
		if (colon === text.length || !PROPERTY.test(property) || value === "" || value.includes("{")) return [];
		return [{
			property: property.startsWith("--") ? property : property.toLowerCase(),
			value,
			important
		}];
	});
	/**
	* Whether a media query list, such as that of `@media` or of a `<style media>`, is for print: a list is when one of
	* its queries is for print, or for all media without conditions, as docx/html writes a document to be printed. A
	* query that only holds on screens of some width can't be known, and isn't.
	*/
	var isForPrint = (media) => {
		const uncommented = withoutComments(media);
		return uncommented.trim() === "" || splitTopLevel(uncommented.toLowerCase(), ",").some((query) => {
			if (/^[ \t\r\n\f]*not[ \t\r\n\f]+(?:screen|speech)(?:[ \t\r\n\f]+and[ \t\r\n\f]+[^ \t\r\n\f][^]*)?[ \t\r\n\f]*$/.test(query)) return true;
			const words = query.trim().replace(/^only\s+/, "").split(/\s+/);
			return words[0] === "print" || words.length === 1 && words[0] === "all";
		});
	};
	var GROUPING_RULES = /* @__PURE__ */ new Set([
		"media",
		"supports",
		"layer"
	]);
	/**
	* Reads the style rules of a style sheet, in order, with those in `@media` blocks for print, and in `@supports` and
	* `@layer` blocks. Other at-rules, such as `@import`, `@font-face` and `@page`, are left out, as are rules whose
	* selectors are empty and the HTML comment marks a style sheet in a `<style>` can have.
	*
	* A rule with nested rules gives one for each part of its own declarations: those before, between and after them.
	*
	* Where a layer is named first decides its importance, even without rules in it, so each `@layer` also gives a rule
	* without selectors for each of its layers.
	*/
	var parseStyleSheet = (css) => rulesOf(withoutComments(css), []);
	/** CSS's keywords that every property takes, and that can't be names */
	var CSS_WIDE_KEYWORD = /^(?:inherit|initial|unset|revert|revert-layer)$/i;
	var ESCAPE$1 = /\\(?:([0-9a-f]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|[\r\n\f])|([^]))/gi;
	/**
	* Text with its CSS escapes read, such as `\5B8B\4F53` for the font 宋体 and `Segoe\ UI`. The code of no character is
	* U+FFFD: https://www.w3.org/TR/css-syntax-3/#consume-escaped-code-point
	*/
	var readAllEscapes = (text) => text.replace(ESCAPE$1, (_, hex, newLine, character) => {
		if (hex === void 0) return newLine === void 0 ? character : "";
		const code = Number.parseInt(hex, 16);
		return code === 0 || code > 1114111 || code >= 55296 && code <= 57343 ? "�" : String.fromCodePoint(code);
	});
	/** Whether a layer's name is an identifier other than CSS's keywords. An escape in it stands for a character of it */
	var isLayerName = (name) => /^(?:--|-?[a-z_\u0080-\uffff])[\w\u0080-\uffff-]*$/i.test(name.replace(/\\(?:[0-9a-f]{1,6}(?:\r\n|[ \t\r\n\f])?|[^\r\n\f])/gi, "x")) && !CSS_WIDE_KEYWORD.test(readAllEscapes(name));
	/** Text without CSS's white space around it, but with a space at its end that a backslash escapes */
	var trimUnescaped = (text) => {
		const started = text.replace(/^[ \t\r\n\f]+/, "");
		const trimmed = started.replace(new RegExp("(?<![ \\t\\r\\n\\f])[ \\t\\r\\n\\f]+$", ""), "");
		return new RegExp("(?<!\\\\)(?:\\\\\\\\)*\\\\$", "").test(trimmed) ? started.slice(0, trimmed.length + 1) : trimmed;
	};
	/**
	* The layers an `@layer` names, such as `base, components.buttons`, in the layer it is in. There are none when it
	* isn't valid: one with a block has one name at most, and one without a block has at least one
	*/
	var layersOf = (names, parent, hasBlock) => {
		if (hasBlock && names === "") return [[...parent, Symbol("layer")]];
		const paths = splitTopLevel(names, ",").map((path) => splitTopLevel(trimUnescaped(path), "."));
		return paths.flat().every(isLayerName) && !(hasBlock && paths.length > 1) ? paths.map((path) => [...parent, ...path]) : [];
	};
	var DEEPEST_BLOCK = 32;
	/** The rules of a style sheet, or of the block of an at-rule or of a rule. The block of a rule has its own declarations */
	var rulesOf = (css, layer, rule, depth = 0) => {
		if (depth > DEEPEST_BLOCK) return [];
		const rules = [];
		const addRules = (added) => {
			for (const each of added) rules.push(each);
		};
		let index = 0;
		let declarationsStart = 0;
		const addDeclarations = (end) => {
			const declarations = rule ? parseDeclarations(css.slice(declarationsStart, end)) : [];
			if (rule && declarations.length > 0) addRules([_objectSpread2(_objectSpread2({}, rule), {}, {
				layer,
				declarations
			})]);
		};
		while (index < css.length) {
			const blockStart = indexOfTopLevel(css, index, "{;");
			const prelude = trimUnescaped(css.slice(index, blockStart).split("<!--").join(" ").split("-->").join(" "));
			const atRule = /^@([a-z-]+)(?![\w\u0080-\uffff\\-])[ \t\r\n\f]*([^]*)$/i.exec(prelude);
			const isLayer = (atRule === null || atRule === void 0 ? void 0 : atRule[1].toLowerCase()) === "layer";
			const layers = isLayer ? layersOf(atRule[2], layer, css[blockStart] === "{") : [];
			for (const named of layers) rules.push({
				layer: named,
				selectors: "",
				declarations: []
			});
			if (css[blockStart] !== "{" || rule && /^--[^\s:]*\s*:/.test(prelude)) {
				index = indexOfTopLevel(css, blockStart, ";") + 1;
				continue;
			}
			const blockEnd = indexOfTopLevel(css, blockStart + 1, "}");
			const block = css.slice(blockStart + 1, blockEnd);
			addDeclarations(index);
			index = blockEnd + 1;
			declarationsStart = index;
			if (atRule) {
				const [, name, condition] = atRule;
				const isUsed = isLayer ? layers.length > 0 : name.toLowerCase() !== "media" || isForPrint(condition);
				if (GROUPING_RULES.has(name.toLowerCase()) && isUsed) {
					var _layers$;
					addRules(rulesOf(block, (_layers$ = layers[0]) !== null && _layers$ !== void 0 ? _layers$ : layer, rule, depth + 1));
				}
			} else if (prelude !== "") addRules(rulesOf(block, layer, {
				layer,
				selectors: prelude,
				declarations: [],
				parent: rule
			}, depth + 1));
		}
		addDeclarations(css.length);
		return rules;
	};
	// src/html/css/css-values.ts
	/**
	* Reads CSS values: lengths, with `calc()`, `min()`, `max()` and `clamp()`, and the words of a value.
	*
	* @module
	*/
	/** The size of each absolute unit, in points */
	var POINTS = {
		px: .75,
		pt: 1,
		pc: 12,
		in: 72,
		cm: 72 / 2.54,
		mm: 72 / 25.4,
		q: 72 / 101.6
	};
	/** The size of these units, relative to the font size: an `ex` and a `ch` are about half a letter's height and width */
	var FONT_RELATIVE = {
		em: 1,
		ex: .5,
		ch: .5,
		cap: .7,
		ic: 1,
		lh: 1.2
	};
	var LARGEST = Math.pow(2, 25);
	/** A number no larger than the largest one, as browsers read larger ones, or undefined for one too big for JavaScript, such as `1e999` */
	var clamped = (value) => Number.isFinite(value) ? Math.min(Math.max(value, -LARGEST), LARGEST) : void 0;
	/** The functions that work out a number or a length, each with what is in its brackets */
	var MATH_FUNCTION = /^(calc|min|max|clamp)\(([^]*)\)$/;
	/** Whether a value is one of CSS's math functions, such as `calc(1px + 2px)` */
	var isMathFunction = (value) => MATH_FUNCTION.test(value.trim().toLowerCase());
	var DEEPEST_CALC = 100;
	var NUMBER$1 = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z%]*)$/i;
	var ESCAPE = String.raw`\\(?:[0-9a-f]{1,6}[ \t\n]?|[^])`;
	var NAME = String.raw`(?:[\w\u0080-\uffff-]+|${ESCAPE})+`;
	var TOKENS = new RegExp(String.raw`([ \t\r\n\f]+)|("(?:[^"\\\n]+|${ESCAPE})*"?|'(?:[^'\\\n]+|${ESCAPE})*'?|[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?(?:%|(?!-?\.?\d)${NAME})?|#?${NAME})|[^]`, "gi");
	/**
	* The words of a value, such as `1px`, `solid` and `rgb(0, 0, 0)`, split at the spaces that aren't in brackets or strings.
	*
	* They are also split where CSS needs no space, as minified CSS has none there: `0-15px`, `5%auto`, `12px"Open Sans"` and
	* `url(a.png)#fff` are two words each. What a slash or a comma is between is one, such as `12px/1.5`.
	*/
	var wordsOf = (value) => {
		const closing = [];
		let isAfterWord = false;
		return value.replace(TOKENS, (text, space, word) => {
			const isSplit = closing.length === 0 && (space !== void 0 || word !== void 0 && isAfterWord);
			const closer = CLOSING_BRACKETS.get(text);
			const isEnd = text === closing[closing.length - 1];
			if (closer !== void 0) closing.push(closer);
			else if (isEnd) closing.pop();
			isAfterWord = word !== void 0 || isEnd;
			return isSplit ? `\u0000${word !== null && word !== void 0 ? word : ""}` : text;
		}).split("\0").filter((word) => word !== "");
	};
	/** The values of a list, such as the fonts of `font-family`, split at the commas that aren't in brackets or strings */
	var listOf = (value) => splitTopLevel(value, ",").map((item) => item.trim());
	/**
	* Reads a number, such as `1.5` or `-2e3`, or a math function of numbers, such as `calc(1.25 / 0.875)`, or undefined
	* for anything else.
	*/
	var parseNumber = (value) => {
		const math = MATH_FUNCTION.exec(value.trim().toLowerCase());
		const result = math ? workOut(math[1], math[2]) : void 0;
		const amount = (result === null || result === void 0 ? void 0 : result.unit) === "" ? result.value : readNumber(value);
		return amount === void 0 ? void 0 : clamped(amount);
	};
	/** A number of any size, as the numbers in a `calc()` can be larger than what it comes to */
	var readNumber = (value) => {
		const match = NUMBER$1.exec(value.trim());
		return match && match[2] === "" ? Number(match[1]) : void 0;
	};
	/**
	* Reads a length, such as `12px`, `1.5em`, `50%`, `calc(1em + 2px)` or `max(12px, 1em)`, or `0` without a unit. Viewport
	* units are undefined, as a document has no viewport.
	*
	* @param value - The length
	* @param relativeTo - What relative lengths are of, which a math function with lengths of different kinds needs
	*/
	var parseLength = (value, relativeTo) => {
		const length = readLength(value, relativeTo);
		const amount = length && clamped(length.value);
		return length && amount !== void 0 ? {
			unit: length.unit,
			value: amount
		} : void 0;
	};
	/** A length of any size, as the lengths in a `calc()` can be larger than what it comes to */
	var readLength = (value, relativeTo) => {
		const text = value.trim().toLowerCase();
		const math = MATH_FUNCTION.exec(text);
		if (math) {
			const result = workOut(math[1], math[2], relativeTo);
			return (result === null || result === void 0 ? void 0 : result.unit) === "" ? void 0 : result;
		}
		const match = NUMBER$1.exec(text);
		if (!match) return;
		const [, written, unit] = match;
		const amount = Number(written);
		if (unit === "") return amount === 0 ? {
			unit: "pt",
			value: 0
		} : void 0;
		if (unit === "%") return {
			unit: "%",
			value: amount
		};
		if (unit === "rem") return {
			unit: "rem",
			value: amount
		};
		if (POINTS[unit] !== void 0) return {
			unit: "pt",
			value: amount * POINTS[unit]
		};
		return FONT_RELATIVE[unit] === void 0 ? void 0 : {
			unit: "em",
			value: amount * FONT_RELATIVE[unit]
		};
	};
	/**
	* Amounts in one unit, to be added up or compared: their own, or points when they are of different kinds, such as
	* `1em` and `12px`. They are undefined when one is, when numbers are among lengths, and when what a length is relative
	* to isn't known, such as a percentage of a width.
	*/
	var inOneUnit = (amounts, relativeTo) => {
		const known = amounts.filter((amount) => amount !== void 0);
		if (known.length < amounts.length) return;
		if (known.every(({ unit }) => unit === known[0].unit)) return known;
		const points = known.map((amount) => relativeTo && amount.unit !== "" ? toPoints(amount, relativeTo.fontSize, relativeTo.rootFontSize, relativeTo.percentOf) : void 0);
		return points.includes(void 0) ? void 0 : points.map((value) => ({
			unit: "pt",
			value
		}));
	};
	/**
	* Works out a math function: the sum in a `calc()`, the smallest of the sums in a `min()`, the largest of those in a
	* `max()`, or the second of the three in a `clamp()`, which is no smaller than the first and no larger than the third.
	*
	* @param name - The function's name
	* @param content - What is in its brackets
	* @param relativeTo - What relative lengths are of
	* @param depth - How many brackets the content is in, with the function's own
	*/
	var workOut = (name, content, relativeTo, depth = 1) => {
		if (name === "calc") return calculate(content, relativeTo, depth);
		const sums = listOf(content);
		if (name === "clamp" && sums.length !== 3) return;
		const amounts = inOneUnit((name === "clamp" ? sums.filter((sum, i) => i === 1 || sum !== "none") : sums).map((sum) => calculate(sum, relativeTo, depth)), relativeTo);
		if (amounts === void 0) return;
		const smaller = (a, b) => b.value < a.value ? b : a;
		const larger = (a, b) => b.value > a.value ? b : a;
		if (name === "clamp") {
			if (sums[0] === "none") return amounts.reduce(smaller);
			if (sums[2] === "none") return amounts.reduce(larger);
			const [smallest, preferred, largest] = amounts;
			return larger(smallest, smaller(preferred, largest));
		}
		return amounts.reduce(name === "min" ? smaller : larger);
	};
	/**
	* Works out the sum in a math function: sums and differences of numbers or of lengths, and products and quotients of
	* them with numbers, in brackets or not. Anything else is undefined, as are brackets too deep in each other, and lengths
	* of different kinds, such as `100% - 2em`, without knowing what they are relative to.
	*
	* @param expression - What is in the brackets
	* @param relativeTo - What relative lengths are of
	* @param depth - How many brackets the expression is in, with the function's own
	*/
	var calculate = (expression, relativeTo, depth) => {
		if (depth > DEEPEST_CALC) return;
		const terms = splitTopLevel(expression.replace(/\s([+-])\s/g, "\0$1"), "\0");
		let total;
		for (const term of terms) {
			const [, sign, rest] = /^([+-]?)([^]*)$/.exec(term.trim());
			const amount = product(rest, relativeTo, depth);
			const amounts = inOneUnit(total === void 0 ? [amount] : [total, amount], relativeTo);
			if (amounts === void 0) return;
			const { unit, value } = amounts[amounts.length - 1];
			total = {
				unit,
				value: (amounts.length > 1 ? amounts[0].value : 0) + (sign === "-" ? -value : value)
			};
		}
		return total !== void 0 && Number.isFinite(total.value) ? total : void 0;
	};
	/** Amounts multiplied or divided by numbers, such as `2 * 3em / 4`, or an amount in brackets */
	var product = (term, relativeTo, depth) => {
		const factors = splitTopLevel(term.replace(/\s*([*/])\s*/g, "$1"), "");
		let length;
		let multiplier = 1;
		for (const factor of factors) {
			const divide = factor.startsWith("/");
			const text = factor.replace(/^[*/]/, "").trim();
			const scalar = readNumber(text);
			const bracketed = MATH_FUNCTION.exec(text.startsWith("(") ? `calc${text}` : text);
			const amount = scalar !== void 0 ? {
				unit: "",
				value: scalar
			} : bracketed ? workOut(bracketed[1], bracketed[2].replaceAll("", ""), relativeTo, depth + 1) : readLength(text);
			if ((amount === null || amount === void 0 ? void 0 : amount.unit) === "") {
				multiplier = divide ? multiplier / amount.value : multiplier * amount.value;
				continue;
			}
			if (amount === void 0 || divide || length !== void 0) return;
			length = amount;
		}
		if (!Number.isFinite(multiplier)) return;
		return length === void 0 ? {
			unit: "",
			value: multiplier
		} : {
			unit: length.unit,
			value: length.value * multiplier
		};
	};
	/**
	* A length in points: an `em` of the font size, a `rem` of the root's font size and a percentage of what it is
	* relative to, or undefined when a percentage has nothing to be relative to.
	*/
	var toPoints = (length, fontSize, rootFontSize, percentOf) => {
		switch (length.unit) {
			case "pt": return length.value;
			case "em": return clamped(length.value * fontSize);
			case "rem": return clamped(length.value * rootFontSize);
			default: return percentOf === void 0 ? void 0 : length.value * percentOf / 100;
		}
	};
	/** Whether a value is one of CSS's keywords that every property takes */
	var isCssWideKeyword = (value) => CSS_WIDE_KEYWORD.test(value.trim());
	/** Text with its CSS escapes read, without the characters XML doesn't allow that they stand for */
	var readEscapes = (text) => withoutInvalidCharacters(readAllEscapes(text));
	/** A string's text without its quotes, or the value as it is when it isn't a string, with its escapes read */
	var unquote = (value) => {
		const text = value.trim();
		const quoted = /^(["'])([^]*?)\1?$/.exec(text);
		return readEscapes(quoted ? quoted[2] : text);
	};
	// src/html/css/css-color.ts
	/**
	* CSS colours, read into their channels and written as Word writes them: `parseColor` and `toHex`.
	*
	* @module
	*/
	var NAMED_COLORS = new Map(Object.entries({
		aliceblue: "f0f8ff",
		antiquewhite: "faebd7",
		aqua: "00ffff",
		aquamarine: "7fffd4",
		azure: "f0ffff",
		beige: "f5f5dc",
		bisque: "ffe4c4",
		black: "000000",
		blanchedalmond: "ffebcd",
		blue: "0000ff",
		blueviolet: "8a2be2",
		brown: "a52a2a",
		burlywood: "deb887",
		cadetblue: "5f9ea0",
		chartreuse: "7fff00",
		chocolate: "d2691e",
		coral: "ff7f50",
		cornflowerblue: "6495ed",
		cornsilk: "fff8dc",
		crimson: "dc143c",
		cyan: "00ffff",
		darkblue: "00008b",
		darkcyan: "008b8b",
		darkgoldenrod: "b8860b",
		darkgray: "a9a9a9",
		darkgreen: "006400",
		darkgrey: "a9a9a9",
		darkkhaki: "bdb76b",
		darkmagenta: "8b008b",
		darkolivegreen: "556b2f",
		darkorange: "ff8c00",
		darkorchid: "9932cc",
		darkred: "8b0000",
		darksalmon: "e9967a",
		darkseagreen: "8fbc8f",
		darkslateblue: "483d8b",
		darkslategray: "2f4f4f",
		darkslategrey: "2f4f4f",
		darkturquoise: "00ced1",
		darkviolet: "9400d3",
		deeppink: "ff1493",
		deepskyblue: "00bfff",
		dimgray: "696969",
		dimgrey: "696969",
		dodgerblue: "1e90ff",
		firebrick: "b22222",
		floralwhite: "fffaf0",
		forestgreen: "228b22",
		fuchsia: "ff00ff",
		gainsboro: "dcdcdc",
		ghostwhite: "f8f8ff",
		gold: "ffd700",
		goldenrod: "daa520",
		gray: "808080",
		green: "008000",
		greenyellow: "adff2f",
		grey: "808080",
		honeydew: "f0fff0",
		hotpink: "ff69b4",
		indianred: "cd5c5c",
		indigo: "4b0082",
		ivory: "fffff0",
		khaki: "f0e68c",
		lavender: "e6e6fa",
		lavenderblush: "fff0f5",
		lawngreen: "7cfc00",
		lemonchiffon: "fffacd",
		lightblue: "add8e6",
		lightcoral: "f08080",
		lightcyan: "e0ffff",
		lightgoldenrodyellow: "fafad2",
		lightgray: "d3d3d3",
		lightgreen: "90ee90",
		lightgrey: "d3d3d3",
		lightpink: "ffb6c1",
		lightsalmon: "ffa07a",
		lightseagreen: "20b2aa",
		lightskyblue: "87cefa",
		lightslategray: "778899",
		lightslategrey: "778899",
		lightsteelblue: "b0c4de",
		lightyellow: "ffffe0",
		lime: "00ff00",
		limegreen: "32cd32",
		linen: "faf0e6",
		magenta: "ff00ff",
		maroon: "800000",
		mediumaquamarine: "66cdaa",
		mediumblue: "0000cd",
		mediumorchid: "ba55d3",
		mediumpurple: "9370db",
		mediumseagreen: "3cb371",
		mediumslateblue: "7b68ee",
		mediumspringgreen: "00fa9a",
		mediumturquoise: "48d1cc",
		mediumvioletred: "c71585",
		midnightblue: "191970",
		mintcream: "f5fffa",
		mistyrose: "ffe4e1",
		moccasin: "ffe4b5",
		navajowhite: "ffdead",
		navy: "000080",
		oldlace: "fdf5e6",
		olive: "808000",
		olivedrab: "6b8e23",
		orange: "ffa500",
		orangered: "ff4500",
		orchid: "da70d6",
		palegoldenrod: "eee8aa",
		palegreen: "98fb98",
		paleturquoise: "afeeee",
		palevioletred: "db7093",
		papayawhip: "ffefd5",
		peachpuff: "ffdab9",
		peru: "cd853f",
		pink: "ffc0cb",
		plum: "dda0dd",
		powderblue: "b0e0e6",
		purple: "800080",
		rebeccapurple: "663399",
		red: "ff0000",
		rosybrown: "bc8f8f",
		royalblue: "4169e1",
		saddlebrown: "8b4513",
		salmon: "fa8072",
		sandybrown: "f4a460",
		seagreen: "2e8b57",
		seashell: "fff5ee",
		sienna: "a0522d",
		silver: "c0c0c0",
		skyblue: "87ceeb",
		slateblue: "6a5acd",
		slategray: "708090",
		slategrey: "708090",
		snow: "fffafa",
		springgreen: "00ff7f",
		steelblue: "4682b4",
		tan: "d2b48c",
		teal: "008080",
		thistle: "d8bfd8",
		tomato: "ff6347",
		turquoise: "40e0d0",
		violet: "ee82ee",
		wheat: "f5deb3",
		white: "ffffff",
		whitesmoke: "f5f5f5",
		yellow: "ffff00",
		yellowgreen: "9acd32",
		transparent: "00000000",
		windowtext: "000000"
	}));
	var XYZ_TO_LINEAR_SRGB = [
		[
			12831 / 3959,
			-329 / 214,
			-1974 / 3959
		],
		[
			-851781 / 878810,
			1648619 / 878810,
			36519 / 878810
		],
		[
			705 / 12673,
			-2585 / 12673,
			705 / 667
		]
	];
	var LINEAR_P3_TO_XYZ = [
		[
			608311 / 1250200,
			189793 / 714400,
			198249 / 0xf42e0
		],
		[
			35783 / 156275,
			247089 / 357200,
			198249 / 2500400
		],
		[
			0,
			32229 / 714400,
			5220557 / 5000800
		]
	];
	var D50_TO_D65 = [
		[
			.955473421488075,
			-.02309845494876471,
			.06325924320057072
		],
		[
			-.0283697093338637,
			1.0099953980813041,
			.021041441191917323
		],
		[
			.012314014864481998,
			-.020507649298898964,
			1.330365926242124
		]
	];
	var OKLAB_TO_LMS = [
		[
			1,
			.3963377773761749,
			.2158037573099136
		],
		[
			1,
			-.1055613458156586,
			-.0638541728258133
		],
		[
			1,
			-.0894841775298119,
			-1.2914855480194092
		]
	];
	var LMS_TO_XYZ = [
		[
			1.2268798758459243,
			-.5578149944602171,
			.2813910456659647
		],
		[
			-.0405757452148008,
			1.112286803280317,
			-.0717110580655164
		],
		[
			-.0763729366746601,
			-.4214933324022432,
			1.5869240198367816
		]
	];
	var D50_WHITE_X = .3457 / .3585;
	var D50_WHITE_Z = .2958 / .3585;
	var LAB_EPSILON = 216 / 24389;
	var LAB_KAPPA = 24389 / 27;
	var WHITE = {
		red: 255,
		green: 255,
		blue: 255,
		alpha: 1
	};
	var VALUE = /^([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(%|deg|rad|grad|turn|)$/;
	var FUNCTION_CALL = /^([a-z-]+)\(([^()]*)\)$/;
	var HEX_DIGITS = /^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/;
	var COLOR_MIX = /^color-mix\((?:\s*in\s+([a-z-]+)\s*,)?([^]*)\)$/;
	var DEEPEST_MIX = 32;
	var numberOrPercentage = (hundredPercent) => /* @__PURE__ */ new Map([["", 1], ["%", hundredPercent]]);
	var ONE = numberOrPercentage(1);
	var HUNDRED = numberOrPercentage(100);
	var BYTE = numberOrPercentage(255);
	var ONLY_NUMBER = /* @__PURE__ */ new Map([["", 1]]);
	var ONLY_PERCENTAGE = /* @__PURE__ */ new Map([["%", 100]]);
	var ONLY_PERCENTAGE_OF_BYTE = /* @__PURE__ */ new Map([["%", 255]]);
	var HUE = /* @__PURE__ */ new Map([
		["", 1],
		["deg", 1],
		["rad", 180 / Math.PI],
		["grad", .9],
		["turn", 360]
	]);
	/** Keeps a value from 0 to the most it can be, with NaN, which huge values can come to, as 0 */
	var clamp = (value, most) => value > 0 ? Math.min(value, most) : 0;
	var dot = ([a, b, c], [x, y, z]) => a * x + b * y + c * z;
	var multiply = ([first, second, third], vector) => [
		dot(first, vector),
		dot(second, vector),
		dot(third, vector)
	];
	var each = ([a, b, c], change) => [
		change(a),
		change(b),
		change(c)
	];
	var cross = ([a, b, c], [x, y, z]) => [
		b * z - c * y,
		c * x - a * z,
		a * y - b * x
	];
	/** Undoes `multiply`, by Cramer's rule */
	var divide = ([first, second, third], [x, y, z]) => {
		const [a, b, c] = [
			cross(second, third),
			cross(third, first),
			cross(first, second)
		];
		return each([
			0,
			1,
			2
		], (index) => (a[index] * x + b[index] * y + c[index] * z) / dot(first, a));
	};
	var toLinear = (value) => {
		const size = Math.abs(value);
		return size <= .04045 ? value / 12.92 : Math.sign(value) * Math.pow((size + .055) / 1.055, 2.4);
	};
	var fromLinear = (value) => {
		const size = Math.abs(value);
		return size <= .0031308 ? value * 12.92 : Math.sign(value) * (1.055 * Math.pow(size, 1 / 2.4) - .055);
	};
	var toBytes$1 = (rgb) => each(rgb, (value) => value * 255);
	var fromXyz = (xyz) => toBytes$1(each(multiply(XYZ_TO_LINEAR_SRGB, xyz), fromLinear));
	var fromXyzD50 = (xyz) => fromXyz(multiply(D50_TO_D65, xyz));
	var fromHsl = (hue, saturation, lightness) => {
		const degrees = (hue % 360 + 360) % 360;
		const amount = saturation * Math.min(lightness, 1 - lightness);
		const channel = (offset) => {
			const k = (offset + degrees / 30) % 12;
			return lightness - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
		};
		return [
			channel(0),
			channel(8),
			channel(4)
		];
	};
	var fromHwb = (hue, whiteness, blackness) => {
		if (whiteness + blackness >= 1) {
			const gray = whiteness / (whiteness + blackness);
			return [
				gray,
				gray,
				gray
			];
		}
		return each(fromHsl(hue, 1, .5), (value) => value * (1 - whiteness - blackness) + whiteness);
	};
	var undoLabCurve = (f) => Math.pow(f, 3) > LAB_EPSILON ? Math.pow(f, 3) : (116 * f - 16) / LAB_KAPPA;
	var fromLab = (lightness, a, b) => {
		const y = (clamp(lightness, 100) + 16) / 116;
		return fromXyzD50([
			undoLabCurve(y + a / 500) * D50_WHITE_X,
			undoLabCurve(y),
			undoLabCurve(y - b / 200) * D50_WHITE_Z
		]);
	};
	var fromOklab = (lightness, a, b) => fromXyz(multiply(LMS_TO_XYZ, each(multiply(OKLAB_TO_LMS, [
		clamp(lightness, 1),
		a,
		b
	]), (value) => Math.pow(value, 3))));
	/** The a and b of a colour given by its chroma and hue, as lch() and oklch() give it */
	var fromPolar = (chroma, hue) => {
		const angle = hue * Math.PI / 180;
		const length = Math.max(chroma, 0);
		return [length * Math.cos(angle), length * Math.sin(angle)];
	};
	var toLinearRgb = ({ red, green, blue }) => each([
		red,
		green,
		blue
	], (value) => toLinear(value / 255));
	var toOklab = (color) => divide(OKLAB_TO_LMS, each(divide(LMS_TO_XYZ, divide(XYZ_TO_LINEAR_SRGB, toLinearRgb(color))), Math.cbrt));
	/** A colour's lightness, chroma and, if it has one, hue, from 0 to 360 */
	var toOklch = (color) => {
		var _color$hue;
		const [lightness, a, b] = toOklab(color);
		const chroma = Math.hypot(a, b);
		const hue = (_color$hue = color.hue) !== null && _color$hue !== void 0 ? _color$hue : chroma > 4e-6 ? Math.atan2(b, a) * 180 / Math.PI : void 0;
		return [
			lightness,
			chroma,
			hue && (hue % 360 + 360) % 360
		];
	};
	/** Reads a value, such as `50%` or `0.5turn`, in the units it can be given in. `none` is 0, but not in the legacy syntax */
	var readValue = (text, units, legacy) => {
		var _VALUE$exec;
		if (text === "none") return legacy ? void 0 : 0;
		const [, amount, unit] = (_VALUE$exec = VALUE.exec(text)) !== null && _VALUE$exec !== void 0 ? _VALUE$exec : [];
		const worth = units.get(unit);
		if (worth === void 0) return;
		return unit === "%" ? Number(amount) * worth / 100 : Number(amount) * worth;
	};
	var readChannels = (texts, units, legacy) => {
		if (texts.length !== units.length) return;
		const values = units.map((unitsOfChannel, index) => readValue(texts[index], unitsOfChannel, legacy));
		return values.every((value) => value !== void 0) ? values : void 0;
	};
	/**
	* A colour function, which reads its channels in the units given for each, then turns them into sRGB. Only the
	* functions with a legacy syntax have legacy units: some have more than one way, such as rgb(), which takes all
	* numbers or all percentages.
	*/
	var colorFunction = (toRgb, units, legacyUnits = []) => (texts, legacy) => {
		const channels = legacy ? legacyUnits.map((way) => readChannels(texts, way, true)).find((read) => read !== void 0) : readChannels(texts, units, false);
		return channels && toRgb(channels);
	};
	var RGB = colorFunction(([red, green, blue]) => each([
		red,
		green,
		blue
	], (value) => clamp(value, 255)), [
		BYTE,
		BYTE,
		BYTE
	], [[
		ONLY_NUMBER,
		ONLY_NUMBER,
		ONLY_NUMBER
	], [
		ONLY_PERCENTAGE_OF_BYTE,
		ONLY_PERCENTAGE_OF_BYTE,
		ONLY_PERCENTAGE_OF_BYTE
	]]);
	var HSL = colorFunction(([hue, saturation, lightness]) => toBytes$1(fromHsl(hue, Math.max(saturation, 0) / 100, lightness / 100)), [
		HUE,
		HUNDRED,
		HUNDRED
	], [[
		HUE,
		ONLY_PERCENTAGE,
		ONLY_PERCENTAGE
	]]);
	var FUNCTIONS = /* @__PURE__ */ new Map([
		["rgb", RGB],
		["rgba", RGB],
		["hsl", HSL],
		["hsla", HSL],
		["hwb", colorFunction(([hue, whiteness, blackness]) => toBytes$1(fromHwb(hue, whiteness / 100, blackness / 100)), [
			HUE,
			HUNDRED,
			HUNDRED
		])],
		["lab", colorFunction(([lightness, a, b]) => fromLab(lightness, a, b), [
			HUNDRED,
			numberOrPercentage(125),
			numberOrPercentage(125)
		])],
		["lch", colorFunction(([lightness, chroma, hue]) => fromLab(lightness, ...fromPolar(chroma, hue)), [
			HUNDRED,
			numberOrPercentage(150),
			HUE
		])],
		["oklab", colorFunction(([lightness, a, b]) => fromOklab(lightness, a, b), [
			ONE,
			numberOrPercentage(.4),
			numberOrPercentage(.4)
		])],
		["oklch", colorFunction(([lightness, chroma, hue]) => fromOklab(lightness, ...fromPolar(chroma, hue)), [
			ONE,
			numberOrPercentage(.4),
			HUE
		])]
	]);
	var XYZ = colorFunction(([x, y, z]) => fromXyz([
		x,
		y,
		z
	]), [
		ONE,
		ONE,
		ONE
	]);
	var COLOR_SPACES = /* @__PURE__ */ new Map([
		["srgb", colorFunction(([red, green, blue]) => toBytes$1([
			red,
			green,
			blue
		]), [
			ONE,
			ONE,
			ONE
		])],
		["srgb-linear", colorFunction(([red, green, blue]) => toBytes$1(each([
			red,
			green,
			blue
		], fromLinear)), [
			ONE,
			ONE,
			ONE
		])],
		["display-p3", colorFunction(([red, green, blue]) => fromXyz(multiply(LINEAR_P3_TO_XYZ, each([
			red,
			green,
			blue
		], toLinear))), [
			ONE,
			ONE,
			ONE
		])],
		["xyz", XYZ],
		["xyz-d65", XYZ],
		["xyz-d50", colorFunction(([x, y, z]) => fromXyzD50([
			x,
			y,
			z
		]), [
			ONE,
			ONE,
			ONE
		])]
	]);
	var MIX_SPACES = /* @__PURE__ */ new Map([
		["srgb", [({ red, green, blue }) => [
			red,
			green,
			blue
		], (rgb) => rgb]],
		["oklab", [toOklab, (channels) => fromOklab(...channels)]],
		["oklch", [toOklch, ([lightness, chroma, hue]) => fromOklab(lightness, ...fromPolar(chroma, hue))]]
	]);
	var colorOf$2 = ([red, green, blue], alpha) => ({
		red,
		green,
		blue,
		alpha: clamp(alpha, 1)
	});
	var parseHex = (digits) => {
		if (!HEX_DIGITS.test(digits)) return;
		const long = digits.length < 6 ? [...digits].map((digit) => digit.repeat(2)).join("") : digits;
		const [red, green, blue, alpha = 255] = Array.from({ length: long.length / 2 }, (_, index) => parseInt(long.slice(index * 2, index * 2 + 2), 16));
		return colorOf$2([
			red,
			green,
			blue
		], alpha / 255);
	};
	var argumentsOf = (body) => {
		if (body.includes(",")) {
			const parts = body.split(",").map((part) => part.trim());
			return parts.length <= 4 ? {
				channels: parts.slice(0, 3),
				alpha: parts[3],
				legacy: true
			} : void 0;
		}
		const [channels, alpha, ...more] = body.split("/");
		return more.length === 0 ? {
			channels: wordsOf(channels),
			alpha: alpha === null || alpha === void 0 ? void 0 : alpha.trim(),
			legacy: false
		} : void 0;
	};
	var parseFunction = (name, body) => {
		var _COLOR_SPACES$get, _FUNCTIONS$get;
		const parsed = argumentsOf(body);
		if (parsed === void 0) return;
		const { channels, alpha = "1", legacy } = parsed;
		const [space, ...spaceChannels] = channels;
		const rgb = name === "color" ? (_COLOR_SPACES$get = COLOR_SPACES.get(space)) === null || _COLOR_SPACES$get === void 0 ? void 0 : _COLOR_SPACES$get(spaceChannels, legacy) : (_FUNCTIONS$get = FUNCTIONS.get(name)) === null || _FUNCTIONS$get === void 0 ? void 0 : _FUNCTIONS$get(channels, legacy);
		const opacity = readValue(alpha, ONE, legacy);
		const hue = name === "oklch" ? readValue(channels[2], HUE, true) : void 0;
		return rgb && opacity !== void 0 ? _objectSpread2(_objectSpread2({}, colorOf$2(rgb, opacity)), {}, { hue }) : void 0;
	};
	/** Reads one of the colours of a color-mix(), with its percentage, which can be before or after it */
	var readMixed = (text, depth) => {
		const words = wordsOf(text);
		const [color] = words.map((word) => readColor(word, depth)).filter((read) => read !== void 0);
		const [share] = words.map((word) => parseLength(word)).filter((length) => (length === null || length === void 0 ? void 0 : length.unit) === "%" && length.value >= 0 && length.value <= 100);
		return color && words.length === (share ? 2 : 1) ? _objectSpread2(_objectSpread2({}, color), {}, { share: share === null || share === void 0 ? void 0 : share.value }) : void 0;
	};
	/** Mixes the two colours of a color-mix(): https://drafts.csswg.org/css-color-5/#color-mix-result */
	var parseMix = (texts, depth, space = "oklab") => {
		var _MIX_SPACES$get, _first$share, _second$share, _second$share2, _ref;
		const [fromRgb, toRgb] = (_MIX_SPACES$get = MIX_SPACES.get(space)) !== null && _MIX_SPACES$get !== void 0 ? _MIX_SPACES$get : [];
		const [first, second, ...more] = texts.map((text) => readMixed(text, depth));
		if (!fromRgb || !toRgb || !first || !second || more.length > 0) return;
		const share = (_first$share = first.share) !== null && _first$share !== void 0 ? _first$share : 100 - ((_second$share = second.share) !== null && _second$share !== void 0 ? _second$share : 50);
		const otherShare = (_second$share2 = second.share) !== null && _second$share2 !== void 0 ? _second$share2 : 100 - share;
		const total = share + otherShare;
		const progress = total > 0 ? otherShare / total : .5;
		const weight = (1 - progress) * first.alpha;
		const otherWeight = progress * second.alpha;
		const alpha = weight + otherWeight;
		const mix = (value, other) => (value * weight + other * otherWeight) / (alpha || 1);
		const [a, b, c] = fromRgb(first);
		const [x, y, z] = fromRgb(second);
		const start = (_ref = c !== null && c !== void 0 ? c : z) !== null && _ref !== void 0 ? _ref : 0;
		const end = z !== null && z !== void 0 ? z : start;
		const turn = end - start;
		const hue = start + (Math.abs(turn) > 180 ? turn - 360 * Math.sign(turn) : turn) * progress;
		const mixed = colorOf$2(toRgb([
			mix(a, x),
			mix(b, y),
			space === "oklch" ? hue : mix(start, end)
		]), alpha * Math.min(total, 100) / 100);
		return space === "oklch" && (c !== null && c !== void 0 ? c : z) !== void 0 ? _objectSpread2(_objectSpread2({}, mixed), {}, { hue }) : mixed;
	};
	/** Reads a colour in lower case, other than `currentcolor`, without clipping it to sRGB */
	var readColor = (text, depth = 0) => {
		const hex = text.startsWith("#") ? text.slice(1) : NAMED_COLORS.get(text);
		if (hex !== void 0) return parseHex(hex);
		const mix = depth < DEEPEST_MIX && COLOR_MIX.exec(text);
		const call = FUNCTION_CALL.exec(text);
		return mix ? parseMix(listOf(mix[2]), depth + 1, mix[1]) : call ? parseFunction(call[1], call[2]) : void 0;
	};
	/**
	* Reads a CSS colour value, as CSS Color 4 writes it: hex such as `#f80` or `#ff880080`, `rgb()`, `rgba()`, `hsl()`,
	* `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()` in sRGB, linear sRGB, Display P3 or XYZ, the
	* 148 named colours, `transparent`, and `windowtext`, which is black, as Word's HTML has it for its automatic colour,
	* and CSS Color 5's `color-mix()` of two colours in sRGB, Oklab or Oklch. Case and the whitespace around it
	* don't matter.
	*
	* Colours outside sRGB are clipped to it.
	*
	* @param value - The value, such as `"rgb(255 128 0 / 50%)"`
	* @param currentColor - What `currentcolor` is in a `color-mix()`, as hex digits. Black, unless given
	* @returns The colour, `"currentcolor"` for the `currentcolor` keyword in any case, or undefined for anything it
	* doesn't read as a colour, including `inherit`, `initial`, `unset`, `var(...)` and the other system colours
	*
	* @example
	* ```typescript
	* parseColor("hsl(30 100% 50%)"); // { red: 255, green: 127.5, blue: 0, alpha: 1 }
	* ```
	*/
	var parseColor = (value, currentColor = "000000") => {
		const text = value.trim().toLowerCase();
		if (text === "currentcolor") return "currentcolor";
		const color = readColor(text.replace(/\bcurrentcolor\b/g, `#${currentColor}`.toLowerCase()));
		return color && {
			red: clamp(color.red, 255),
			green: clamp(color.green, 255),
			blue: clamp(color.blue, 255),
			alpha: color.alpha
		};
	};
	/**
	* The colour as Word writes it: six uppercase hex digits with no `#`, such as `"FF8000"`.
	*
	* A partly transparent colour is blended over the background, as Word's text and shading have no transparency.
	*
	* @param color - The colour
	* @param background - What the colour is blended over if it's partly transparent, taken as opaque. White, unless given
	* @returns The hex digits, or undefined for a fully transparent colour (alpha 0), which has none
	*
	* @example
	* ```typescript
	* toHex({ red: 255, green: 0, blue: 0, alpha: 0.5 }); // "FF8080"
	* ```
	*/
	var toHex = ({ red, green, blue, alpha }, background = WHITE) => {
		if (alpha <= 0) return;
		const blend = (front, back) => Math.round(clamp(alpha * front + (1 - alpha) * back, 255)).toString(16).padStart(2, "0");
		return `${blend(red, background.red)}${blend(green, background.green)}${blend(blue, background.blue)}`.toUpperCase();
	};
	// src/html/css/css-shorthands.ts
	/**
	* Turns CSS's shorthand properties, such as `margin` and `border`, into the properties they set, such as `margin-top`
	* and `border-left-color`, and its other names for properties, such as `page-break-before`, into the names docx/html
	* reads.
	*
	* @module
	*/
	var SIDES$2 = [
		"top",
		"right",
		"bottom",
		"left"
	];
	/** The four sides' values from one to four values, as `margin` and `padding` give them */
	var sidesOf = (values) => {
		switch (values.length) {
			case 1: return [
				values[0],
				values[0],
				values[0],
				values[0]
			];
			case 2: return [
				values[0],
				values[1],
				values[0],
				values[1]
			];
			case 3: return [
				values[0],
				values[1],
				values[2],
				values[1]
			];
			case 4: return values;
			default: return;
		}
	};
	var LENGTH_PERCENTAGE = /^(?:[+-]?(?:0*\.0+|0+)(?:e[+-]?\d+)?|[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?(?:%|r?(?:em|ex|ch|cap|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|px|cm|mm|q|in|pt|pc)|(?!-(?:moz|ms|o)-)[a-z-]+\([^]*\))$/i;
	var OTHER_COLOR = /^(?:(?:rgba?|hsla?|hwb|(?:ok)?(?:lab|lch)|color|color-mix|light-dark|contrast-color)\([^]*\)|accentcolor(?:text)?|(?:active|visited|link|canvas|field|gray|highlight|mark|selecteditem|button|menu|info|(?:inactive)?caption)text|canvas|field|highlight|mark|selecteditem|button(?:border|face|highlight|shadow)|(?:in)?active(?:border|caption)|appworkspace|background|infobackground|menu|scrollbar|threed(?:face|highlight|(?:dark|light)?shadow)|window(?:frame)?)$/i;
	/** Whether a word is a colour, which docx/html can read or not */
	var isColor = (word) => parseColor(word) !== void 0 || OTHER_COLOR.test(word);
	/**
	* The word of each kind, such as a colour, in any order, or undefined when a word is of no kind, or more than one is of
	* the same kind
	*/
	var oneOfEach = (words, kinds) => {
		const found = words.map((word) => kinds.findIndex((isOfKind) => isOfKind(word)));
		return found.includes(-1) || new Set(found).size < found.length ? void 0 : kinds.map((_, kind) => words.find((_word, index) => found[index] === kind));
	};
	var BORDER_STYLES$1 = /* @__PURE__ */ new Set([
		"none",
		"hidden",
		"dotted",
		"dashed",
		"solid",
		"double",
		"groove",
		"ridge",
		"inset",
		"outset"
	]);
	var BORDER_WIDTHS$1 = /* @__PURE__ */ new Set([
		"thin",
		"medium",
		"thick"
	]);
	var ANY_SIZES = {
		fontSize: 12,
		rootFontSize: 12
	};
	/**
	* Whether a word is a border's width: a keyword, or a length in any unit, such as `1px` or `0.25em`, but not a percentage
	* or a negative length. A `calc()`, or another math function, that comes to a negative length is one, as CSS takes it as
	* zero rather than leaving the border out: https://www.w3.org/TR/css-values-4/#calc-range
	*/
	var isBorderWidth = (word) => {
		const length = parseLength(word, ANY_SIZES);
		return BORDER_WIDTHS$1.has(word.toLowerCase()) || length !== void 0 && length.unit !== "%" && (length.value >= 0 || isMathFunction(word));
	};
	/** A border's width, style and colour, from a `border` value, such as `1px solid red`, in any order */
	var borderParts = (value) => {
		var _width$, _style$, _color$;
		const words = wordsOf(value);
		const width = words.filter(isBorderWidth);
		const style = words.filter((word) => BORDER_STYLES$1.has(word.toLowerCase()));
		const color = words.filter((word) => !isBorderWidth(word) && !BORDER_STYLES$1.has(word.toLowerCase()));
		return words.length === 0 || width.length > 1 || style.length > 1 || color.length > 1 || color.length === 1 && !parseColor(color[0]) ? void 0 : [
			(_width$ = width[0]) !== null && _width$ !== void 0 ? _width$ : "medium",
			(_style$ = style[0]) !== null && _style$ !== void 0 ? _style$ : "none",
			(_color$ = color[0]) !== null && _color$ !== void 0 ? _color$ : "currentcolor"
		];
	};
	var border = (sides, value) => {
		const parts = borderParts(value);
		return parts && sides.flatMap((side) => [
			[`border-${side}-width`, parts[0]],
			[`border-${side}-style`, parts[1]],
			[`border-${side}-color`, parts[2]]
		]);
	};
	/** Whether a word is a value that the property of a side, such as `margin-top` or `border-left-color`, can have */
	var isSideValue = ([property, word]) => {
		const keyword = word.toLowerCase();
		if (property.startsWith("margin")) return keyword === "auto" || LENGTH_PERCENTAGE.test(word);
		if (property.endsWith("-style")) return BORDER_STYLES$1.has(keyword);
		if (property.endsWith("-color")) return isColor(word);
		const isLength = LENGTH_PERCENTAGE.test(word) && !(parseFloat(word) < 0);
		return property.startsWith("padding") ? isLength : BORDER_WIDTHS$1.has(keyword) || isLength && !word.endsWith("%");
	};
	var fourSides = (property, value) => {
		var _sidesOf;
		const sides = (_sidesOf = sidesOf(wordsOf(value))) === null || _sidesOf === void 0 ? void 0 : _sidesOf.map((sideValue, index) => [property(SIDES$2[index]), sideValue]);
		return (sides === null || sides === void 0 ? void 0 : sides.every(isSideValue)) ? sides : void 0;
	};
	var twoValues = (first, second, value) => {
		const words = wordsOf(value);
		if (words.length === 0 || words.length > 2) return;
		const [start, end = start] = words;
		return [[first, start], [second, end]];
	};
	var twoSides = (first, second, value) => {
		const sides = twoValues(first, second, value);
		return (sides === null || sides === void 0 ? void 0 : sides.every(isSideValue)) ? sides : void 0;
	};
	var FONT_STYLES = /* @__PURE__ */ new Set([
		"italic",
		"oblique",
		"normal"
	]);
	var FONT_VARIANTS = /* @__PURE__ */ new Set(["small-caps"]);
	var FONT_WEIGHTS = /* @__PURE__ */ new Set([
		"bold",
		"bolder",
		"lighter"
	]);
	var FONT_STRETCH = /^(?:(?:ultra|extra|semi)-)?(?:condensed|expanded)$/;
	var ANGLE = /^[+-]?[\d.]+(?:e[+-]?\d+)?(?:deg|grad|rad|turn)$/i;
	var ANGLE_IN_FUNCTION = /\d(?:deg|g?rad|turn)\b|\ba(?:cos|sin|tan2?)\(/i;
	var FONT_NAME = /^-*[a-z_\u0080-\uffff][\w\u0080-\uffff-]*$/i;
	var FONT_SIZES$1 = /* @__PURE__ */ new Set([
		"xx-small",
		"x-small",
		"small",
		"medium",
		"large",
		"x-large",
		"xx-large",
		"xxx-large",
		"smaller",
		"larger"
	]);
	/** Whether a word is a font's weight: a keyword, or a number from 1 to 1000 */
	var isFontWeight = (word) => {
		var _parseNumber;
		const weight = (_parseNumber = parseNumber(word)) !== null && _parseNumber !== void 0 ? _parseNumber : 0;
		return FONT_WEIGHTS.has(word) || weight >= 1 && weight <= 1e3;
	};
	/** Whether a word is an angle: a number of one of its units, or a function of angles, such as `calc(5deg + 5deg)` */
	var isAngle = (word) => ANGLE.test(word) || LENGTH_PERCENTAGE.test(word) && ANGLE_IN_FUNCTION.test(word);
	/** Whether a value is a font's family: a string, or one or more names */
	var isFontFamily = (value) => {
		const words = wordsOf(value.replace(ESCAPE$1, "x"));
		return words.length === 1 && /^["']/.test(value) || words.length > 0 && !isCssWideKeyword(value) && words.every((word) => FONT_NAME.test(word));
	};
	/** Whether a word is a line height: `normal`, or a number, a length or a percentage that isn't negative */
	var isLineHeight = (word) => word.toLowerCase() === "normal" || (parseNumber(word) !== void 0 || LENGTH_PERCENTAGE.test(word)) && !(parseFloat(word) < 0);
	/**
	* The properties `font` sets: its style, variant, weight and stretch, in any order, then its size, with a line height
	* after a slash, and its families. A system font, such as `caption`, is left out, as its size and family can't be
	* known.
	*/
	var font = (value) => {
		const words = wordsOf(splitTopLevel(value, "/").map((part) => part.trim()).join("/"));
		const isObliqueAngle = (word, index) => index > 0 && words[index - 1].toLowerCase() === "oblique" && isAngle(word);
		const sizeIndex = words.findIndex((word, index) => {
			const [fontSize] = splitTopLevel(word, "/");
			return FONT_SIZES$1.has(fontSize.toLowerCase()) || LENGTH_PERCENTAGE.test(fontSize) && !parseNumber(fontSize) && !isObliqueAngle(word, index);
		});
		if (sizeIndex === -1 || sizeIndex === words.length - 1) return;
		const before = words.slice(0, sizeIndex).filter((word, index) => !isObliqueAngle(word, index)).map((word) => word.toLowerCase());
		const [size, lineHeight = "normal"] = splitTopLevel(words[sizeIndex], "/");
		const family = words.slice(sizeIndex + 1).join(" ");
		const parts = oneOfEach(before.filter((word) => word !== "normal"), [
			(word) => FONT_STYLES.has(word),
			(word) => FONT_VARIANTS.has(word),
			isFontWeight,
			(word) => FONT_STRETCH.test(word)
		]);
		if (!parts || parseFloat(size) < 0 || !isLineHeight(lineHeight) || !listOf(family).every(isFontFamily)) return;
		const [style = "normal", variant = "normal", weight = "normal"] = parts;
		return [
			["font-style", style],
			["font-variant-caps", variant],
			["font-weight", weight],
			["font-size", size],
			["line-height", lineHeight],
			["font-family", family]
		];
	};
	var BACKGROUND_KEYWORD = /^(?:none|left|right|top|bottom|center|auto|cover|contain|(?:no-)?repeat|repeat-[xy]|space|round|scroll|fixed|local|(?:border|padding|content)-box|text)$/i;
	/**
	* The colour of a `background`, which is the only part of it a paragraph, a run or a cell can have. It is transparent for
	* one without a colour, and undefined for one that isn't valid
	*/
	var background = (value) => {
		const colors = listOf(value).map((layer) => wordsOf(layer).flatMap((word) => splitTopLevel(word, "/")).filter((word) => word !== "" && (isColor(word) || !(BACKGROUND_KEYWORD.test(word) || LENGTH_PERCENTAGE.test(word)))));
		const last = colors[colors.length - 1];
		const [color = "transparent"] = last;
		return last.length > 1 || colors.flat().length > last.length || !isColor(color) ? void 0 : [["background-color", color]];
	};
	var DECORATION_LINES = /* @__PURE__ */ new Set([
		"underline",
		"overline",
		"line-through",
		"blink",
		"none"
	]);
	var DECORATION_STYLES = /* @__PURE__ */ new Set([
		"solid",
		"double",
		"dotted",
		"dashed",
		"wavy"
	]);
	/** The lines of a `text-decoration-line`, or undefined for a value that isn't one */
	var decorationLinesOf = (value) => {
		const words = wordsOf(value.toLowerCase());
		return words.every((word) => DECORATION_LINES.has(word)) && new Set(words).size === words.length && (words.length <= 1 || !words.includes("none")) ? words : void 0;
	};
	/** The line, style and colour of a `text-decoration`, such as `underline wavy 2px red`, in any order, without its thickness */
	var textDecoration = (value) => {
		const words = wordsOf(value);
		const isLine = (word) => DECORATION_LINES.has(word.toLowerCase());
		const lines = words.filter(isLine).join(" ");
		const others = oneOfEach(words.filter((word) => !isLine(word)), [
			(word) => DECORATION_STYLES.has(word.toLowerCase()),
			isColor,
			(word) => /^(?:auto|from-font)$/i.test(word) || LENGTH_PERCENTAGE.test(word)
		]);
		if (!others || !decorationLinesOf(lines)) return;
		const [style = "solid", color = "currentcolor"] = others;
		return [
			["text-decoration-line", lines || "none"],
			["text-decoration-style", style],
			["text-decoration-color", color]
		];
	};
	var WHITE_SPACES = /* @__PURE__ */ new Map([
		["normal", "collapse"],
		["pre", "preserve"],
		["pre-wrap", "preserve"],
		["pre-line", "preserve-breaks"]
	]);
	var WHITE_SPACE_COLLAPSES = /* @__PURE__ */ new Set([
		"collapse",
		"preserve",
		"preserve-breaks",
		"break-spaces"
	]);
	var TEXT_WRAP_MODES = /* @__PURE__ */ new Set(["wrap", "nowrap"]);
	/**
	* What a `white-space` does with spaces and new lines: one of its own keywords, such as `pre-wrap`, or a
	* `white-space-collapse`, a `text-wrap-mode` or both, in any order, such as `preserve nowrap`. Whether the text wraps is
	* left out, as Word's always does
	*/
	var whiteSpace = (value) => {
		var _collapses$;
		const words = wordsOf(value.toLowerCase());
		const keyword = words.length === 1 ? WHITE_SPACES.get(words[0]) : void 0;
		if (keyword) return [["white-space-collapse", keyword]];
		const collapses = words.filter((word) => WHITE_SPACE_COLLAPSES.has(word));
		const modes = words.filter((word) => TEXT_WRAP_MODES.has(word));
		return collapses.length > 1 || modes.length > 1 || collapses.length + modes.length !== words.length ? void 0 : [["white-space-collapse", (_collapses$ = collapses[0]) !== null && _collapses$ !== void 0 ? _collapses$ : "collapse"]];
	};
	/** The type of a `list-style`, such as `square inside`, whose other parts docx/html leaves out. It is `disc` for one without */
	var listStyle = (value) => {
		var _ref, _words$find;
		const words = wordsOf(value).filter((word) => !/^(?:inside|outside|url\(.*\))$/i.test(word));
		return [["list-style-type", (_ref = (_words$find = words.find((word) => word.toLowerCase() !== "none")) !== null && _words$find !== void 0 ? _words$find : words[0]) !== null && _ref !== void 0 ? _ref : "disc"]];
	};
	var PAGE_BREAKS = {
		always: "page",
		left: "page",
		right: "page",
		avoid: "avoid",
		auto: "auto"
	};
	/**
	* The properties a shorthand sets, or another name for a property sets, a property as it is, and undefined for a
	* shorthand whose value isn't valid, which is left out, as a browser leaves it out. Logical properties, such as
	* `margin-inline-start`, are the physical ones of left-to-right text. A CSS-wide keyword, such as `inherit`, is the
	* value of each property a shorthand sets.
	*/
	var expandShorthand = (property, value) => {
		if (isCssWideKeyword(value)) {
			const keyword = value.trim();
			return [
				"0",
				"none",
				"currentcolor",
				"normal",
				"medium serif"
			].map((text) => expandShorthand(property, text)).find((expanded) => expanded !== void 0).map(([longhand]) => [longhand, keyword]);
		}
		switch (property) {
			case "margin":
			case "padding": return fourSides((side) => `${property}-${side}`, value);
			case "margin-inline":
			case "padding-inline": return twoSides(`${property.split("-")[0]}-left`, `${property.split("-")[0]}-right`, value);
			case "margin-block":
			case "padding-block": return twoSides(`${property.split("-")[0]}-top`, `${property.split("-")[0]}-bottom`, value);
			case "overflow": return twoValues("overflow-x", "overflow-y", value);
			case "border": return border(SIDES$2, value);
			case "border-top":
			case "border-right":
			case "border-bottom":
			case "border-left": return border([property.slice(7)], value);
			case "border-inline": return border(["left", "right"], value);
			case "border-block": return border(["top", "bottom"], value);
			case "border-inline-start": return border(["left"], value);
			case "border-inline-end": return border(["right"], value);
			case "border-block-start": return border(["top"], value);
			case "border-block-end": return border(["bottom"], value);
			case "border-width":
			case "border-style":
			case "border-color": return fourSides((side) => `border-${side}-${property.slice(7)}`, value);
			case "font": return font(value);
			case "font-variant": return [["font-variant-caps", wordsOf(value).some((word) => /^(?:all-)?small-caps$/i.test(word)) ? "small-caps" : "normal"]];
			case "background": return background(value);
			case "text-decoration": return textDecoration(value);
			case "white-space": return whiteSpace(value);
			case "list-style": return listStyle(value);
			case "page-break-before":
			case "page-break-after":
			case "page-break-inside":
				var _PAGE_BREAKS$value$tr;
				return [[property.replace("page-", ""), (_PAGE_BREAKS$value$tr = PAGE_BREAKS[value.trim().toLowerCase()]) !== null && _PAGE_BREAKS$value$tr !== void 0 ? _PAGE_BREAKS$value$tr : value]];
			default: {
				const logical = /^(margin|padding|border)-(inline|block)-(start|end)(-width|-style|-color)?$/.exec(property);
				if (logical) {
					const [, box, axis, edge, part = ""] = logical;
					return [[`${box}-${axis === "inline" ? edge === "start" ? "left" : "right" : edge === "start" ? "top" : "bottom"}${part}`, value]];
				}
				const borders = /^border-(inline|block)-(width|style|color)$/.exec(property);
				if (borders) {
					const [, axis, part] = borders;
					return twoSides(`border-${axis === "inline" ? "left" : "top"}-${part}`, `border-${axis === "inline" ? "right" : "bottom"}-${part}`, value);
				}
				return [[property, value]];
			}
		}
	};
	// src/html/css/computed-style.ts
	/**
	* The property that the `styleMap` option's selectors give the elements they match, with the id of a Word style. It
	* can't be a property of CSS's, or a custom property, which is inherited
	*/
	var WORD_STYLE = "-docx-word-style";
	/**
	* The `text-align` that the user agent's style sheet gives a `<th>`: the center, unless the text of the row it is in is
	* aligned, which it inherits: https://html.spec.whatwg.org/multipage/rendering.html#tables-2. It can't be a value of CSS's
	*/
	var UNALIGNED_CENTER = "-docx-center";
	/** The largest font size, 10,000 pixels, as in browsers, so `em`s in elements in each other can't grow without end */
	var LARGEST_FONT_SIZE = 7500;
	/** The style of the root of a document, which every element's is worked out from */
	var ROOT_STYLE = {
		baseFontSize: 12,
		rootFontSize: 12,
		fontWeight: 400,
		whiteSpaceCollapse: "collapse",
		hidden: false,
		bordersCollapse: false,
		decorations: {},
		customProperties: /* @__PURE__ */ new Map(),
		display: "block",
		containsMargins: false,
		overflow: {
			x: "visible",
			y: "visible"
		},
		columns: {},
		margin: {},
		padding: {
			top: 0,
			right: 0,
			bottom: 0,
			left: 0
		},
		hasSidePadding: false,
		borderColor: {
			top: "currentcolor",
			right: "currentcolor",
			bottom: "currentcolor",
			left: "currentcolor"
		},
		border: {},
		hiddenBorders: []
	};
	var FONT_SIZE_KEYWORDS = /* @__PURE__ */ new Map([
		["xx-small", 6.75],
		["x-small", 7.5],
		["small", 9.75],
		["medium", 12],
		["large", 13.5],
		["x-large", 18],
		["xx-large", 24],
		["xxx-large", 36]
	]);
	var GENERIC_FAMILIES = /* @__PURE__ */ new Map([
		["serif", "Times New Roman"],
		["sans-serif", "Arial"],
		["monospace", "Courier New"],
		["ui-monospace", "Courier New"],
		["cursive", "Comic Sans MS"],
		["fantasy", "Impact"],
		["system-ui", void 0],
		["ui-serif", void 0],
		["ui-sans-serif", void 0],
		["ui-rounded", void 0],
		["math", void 0],
		["emoji", void 0],
		["fangsong", void 0],
		["-apple-system", void 0],
		["blinkmacsystemfont", void 0]
	]);
	var BORDER_WIDTHS = {
		thin: .75,
		medium: 2.25,
		thick: 3.75
	};
	var OBLIQUE_ANGLE = /^oblique\s+([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)$/i;
	var DEGREES = {
		deg: 1,
		grad: .9,
		rad: 180 / Math.PI,
		turn: 360
	};
	/** The values of `display` whose elements' margins can join those of the blocks in them */
	var JOINS_MARGINS = /* @__PURE__ */ new Set([
		"block",
		"list-item",
		"inline",
		"contents"
	]);
	/** Whether an element is a block in a line of text */
	var isInlineBlock = (display) => /^inline-(?:block|flex|grid|table)$/.test(display);
	/** A side of a box */
	var SIDES$1 = [
		"top",
		"right",
		"bottom",
		"left"
	];
	/** The value a property has in its first cascaded value that `read` reads, `inherit` for the parent's, or the default */
	var valueOf = (cascaded, property, read, { inherited, initial, inherits }) => {
		var _cascaded$values$get;
		for (const value of (_cascaded$values$get = cascaded.values.get(property)) !== null && _cascaded$values$get !== void 0 ? _cascaded$values$get : []) {
			if (isCssWideKeyword(value)) {
				const keyword = value.trim().toLowerCase();
				return keyword === "inherit" || keyword === "unset" && inherits ? inherited : initial;
			}
			const parsed = read(value);
			if (parsed !== void 0) return parsed;
		}
		return inherits ? inherited : initial;
	};
	var keywordOf = (...keywords) => (value) => {
		const keyword = value.trim().toLowerCase();
		return keywords.find((candidate) => candidate === keyword);
	};
	var TEXT_ALIGN = keywordOf("left", "right", "center", "justify", "start", "end");
	/** A border's style, or undefined for what isn't one */
	var borderStyleOf = keywordOf("none", "hidden", "dotted", "dashed", "solid", "double", "groove", "ridge", "inset", "outset");
	/**
	* Whether CSS takes off the underline that a browser gives a link, by a `text-decoration` without one, such as `none` or
	* another line, or by `initial`, `unset` or `inherit`, but not by `revert`, which is the browser's own style
	*/
	var removesUnderline = ({ values }, parent) => {
		var _values$get;
		const line = (_values$get = values.get("text-decoration-line")) === null || _values$get === void 0 ? void 0 : _values$get.find((value) => isCssWideKeyword(value) || decorationLinesOf(value) !== void 0);
		return !(line === void 0 || /\b(?:underline|revert)\b/i.test(line) || /\binherit\b/i.test(line) && parent.decorations.underline !== void 0);
	};
	/**
	* A `font-style`. `oblique` can have an angle after it, from -90 to 90 degrees, which Word's italics can't: text at any
	* angle but 0 is italic
	*/
	var fontStyleOf = (value) => {
		const angle = OBLIQUE_ANGLE.exec(value.trim());
		if (!angle) return keywordOf("italic", "oblique", "normal")(value);
		const degrees = Number(angle[1]) * DEGREES[angle[2].toLowerCase()];
		return Math.abs(degrees) > 90 ? void 0 : degrees === 0 ? "normal" : "oblique";
	};
	/**
	* A colour's hex digits, blended over white when it is partly transparent, "transparent" when it is all transparent,
	* and the text's colour for `currentcolor`, or what's given instead for that keyword on its own
	*/
	var colorOf$1 = (value, currentColor, keyword = currentColor) => {
		var _toHex;
		const color = parseColor(value, currentColor);
		return color === "currentcolor" ? keyword : color && ((_toHex = toHex(color)) !== null && _toHex !== void 0 ? _toHex : "transparent");
	};
	/** The first family of a `font-family` that Word can have, or a font for its generic family */
	var fontFamilyOf = (value) => {
		for (const family of listOf(value)) {
			const isString = /^["']/.test(family);
			const text = unquote(family);
			const name = isString ? text : text.replace(/[ \t\r\n\f]+/g, " ");
			const generic = isString ? "" : name.toLowerCase();
			if (GENERIC_FAMILIES.has(generic)) {
				const font = GENERIC_FAMILIES.get(generic);
				if (font) return font;
			} else if (name !== "") return name;
		}
	};
	/** A font weight from 1 to 1000, of a number or keyword, with `bolder` and `lighter` relative to the parent's */
	var fontWeightOf = (value, parent) => {
		const keyword = value.trim().toLowerCase();
		switch (keyword) {
			case "normal": return 400;
			case "bold": return 700;
			case "bolder": return parent < 350 ? 400 : parent < 550 ? 700 : 900;
			case "lighter": return parent < 550 ? 100 : parent < 750 ? 400 : 700;
			default: {
				const weight = parseNumber(keyword);
				return weight !== void 0 && weight >= 1 && weight <= 1e3 ? weight : void 0;
			}
		}
	};
	/** A length, with `em`s of the font size, in points, or undefined for a percentage, which has nothing to be of */
	var pointsOf = (value, fontSize, rootFontSize) => {
		const length = parseLength(value, {
			fontSize,
			rootFontSize
		});
		return length && toPoints(length, fontSize, rootFontSize);
	};
	var sizeOf$1 = (fontSize, rootFontSize, keywords) => (value) => {
		if (keywords.includes(value.trim().toLowerCase())) return "none";
		const length = parseLength(value, {
			fontSize,
			rootFontSize
		});
		if (length === void 0 || length.value < 0) return;
		return length.unit === "%" ? { percent: length.value } : { points: toPoints(length, fontSize, rootFontSize) };
	};
	/** Whether a property's own value turns something on, or off where it was on, and undefined if it says nothing */
	var turnedOnOrOff = (on, parent) => on === true ? true : on === false && parent !== void 0 ? false : parent;
	/**
	* Works out an element's style.
	*
	* @param cascaded - The element's cascaded values
	* @param parent - Its parent's style
	* @param language - Its `lang` attribute, if it has one
	*/
	var computeStyle = (cascaded, parent, language) => {
		var _own3, _own4, _paddingOf, _paddingOf2, _own6, _cascaded$values$get2;
		const inheritedFrom = (property, read, inherited, initial) => valueOf(cascaded, property, read, {
			inherited,
			initial,
			inherits: true
		});
		const direction = inheritedFrom("direction", keywordOf("ltr", "rtl"), parent.direction);
		const directed = direction === "rtl" ? _objectSpread2(_objectSpread2({}, cascaded), {}, { values: cascaded.rightToLeftValues }) : cascaded;
		const own = (property, read, inherited) => valueOf(directed, property, read, {
			inherited,
			initial: void 0,
			inherits: false
		});
		const fontSize = inheritedFrom("font-size", (value) => {
			const keyword = value.trim().toLowerCase();
			if (keyword === "smaller" || keyword === "larger") return keyword === "smaller" ? parent.baseFontSize / 1.2 : parent.baseFontSize * 1.2;
			const keywordSize = FONT_SIZE_KEYWORDS.get(keyword);
			if (keywordSize !== void 0) return keywordSize;
			const length = parseLength(value, {
				fontSize: parent.baseFontSize,
				rootFontSize: parent.rootFontSize,
				percentOf: parent.baseFontSize
			});
			return length && length.value >= 0 ? toPoints(length, parent.baseFontSize, parent.rootFontSize, parent.baseFontSize) : void 0;
		}, parent.fontSize);
		const baseFontSize = Math.min(fontSize !== null && fontSize !== void 0 ? fontSize : parent.baseFontSize, LARGEST_FONT_SIZE);
		const rootFontSize = parent === ROOT_STYLE ? baseFontSize : parent.rootFontSize;
		const color = inheritedFrom("color", (value) => colorOf$1(value, parent.color), parent.color);
		const currentColor = color === "transparent" ? void 0 : color;
		const fontWeight = inheritedFrom("font-weight", (value) => fontWeightOf(value, parent.fontWeight), parent.fontWeight, 400);
		const ownWeight = cascaded.values.has("font-weight") ? fontWeight >= 600 : void 0;
		const italic = inheritedFrom("font-style", fontStyleOf, void 0, "normal");
		const smallCaps = inheritedFrom("font-variant-caps", keywordOf("small-caps", "all-small-caps", "normal"), void 0, "normal");
		const borderColorOf = (side) => {
			var _own;
			return (_own = own(`border-${side}-color`, (value) => colorOf$1(value, currentColor, "currentcolor"), parent.borderColor[side])) !== null && _own !== void 0 ? _own : "currentcolor";
		};
		const borderColor = {
			top: borderColorOf("top"),
			right: borderColorOf("right"),
			bottom: borderColorOf("bottom"),
			left: borderColorOf("left")
		};
		const styleOfBorder = (side) => {
			var _parent$border$side;
			return own(`border-${side}-style`, borderStyleOf, parent.hiddenBorders.includes(side) ? "hidden" : (_parent$border$side = parent.border[side]) === null || _parent$border$side === void 0 ? void 0 : _parent$border$side.style);
		};
		/** A border's style and width, whatever its colour */
		const borderLineOf = (side) => {
			var _own2, _parent$border$side2;
			const style = styleOfBorder(side);
			if (style === void 0 || style === "none" || style === "hidden") return;
			const width = (_own2 = own(`border-${side}-width`, (value) => {
				var _BORDER_WIDTHS$value$;
				return (_BORDER_WIDTHS$value$ = BORDER_WIDTHS[value.trim().toLowerCase()]) !== null && _BORDER_WIDTHS$value$ !== void 0 ? _BORDER_WIDTHS$value$ : pointsOf(value, baseFontSize, rootFontSize);
			}, (_parent$border$side2 = parent.border[side]) === null || _parent$border$side2 === void 0 ? void 0 : _parent$border$side2.width)) !== null && _own2 !== void 0 ? _own2 : BORDER_WIDTHS.medium;
			return width <= 0 ? void 0 : {
				style,
				width
			};
		};
		const borderOf = (side) => {
			const line = borderLineOf(side);
			const sideColor = borderColor[side];
			return line === void 0 || sideColor === "transparent" ? void 0 : _objectSpread2(_objectSpread2({}, line), {}, { color: sideColor === "currentcolor" ? currentColor !== null && currentColor !== void 0 ? currentColor : "000000" : sideColor });
		};
		const lengthWithAuto = (property, inherited) => own(property, (value) => value.trim().toLowerCase() === "auto" ? "auto" : pointsOf(value, baseFontSize, rootFontSize), inherited);
		const paddingOf = (side) => own(`padding-${side}`, (value) => nonNegative(pointsOf(value, baseFontSize, rootFontSize)), parent.padding[side]);
		const paddingLeft = paddingOf("left");
		const paddingRight = paddingOf("right");
		const size = (property, cssProperty, keywords) => {
			const value = own(cssProperty, sizeOf$1(baseFontSize, rootFontSize, keywords), parent[property]);
			return value === "none" ? void 0 : value;
		};
		const decorationLines = own("text-decoration-line", decorationLinesOf, void 0);
		const decorationStyle = (_own3 = own("text-decoration-style", keywordOf("solid", "double", "dotted", "dashed", "wavy"), void 0)) !== null && _own3 !== void 0 ? _own3 : "solid";
		const decorationColor = own("text-decoration-color", (value) => colorOf$1(value, currentColor), void 0);
		const decoration = _objectSpread2({ style: decorationStyle }, decorationColor && decorationColor !== "transparent" ? { color: decorationColor } : {});
		const display = (_own4 = own("display", (value) => wordsOf(value.toLowerCase())[0], parent.display)) !== null && _own4 !== void 0 ? _own4 : "inline";
		const itemContainer = display === "flex" || display === "grid" || display === "inline-flex" || display === "inline-grid" ? display : display === "contents" ? parent.itemContainer : void 0;
		const decorations = _objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2({}, isInlineBlock(display) && !parent.itemContainer ? {} : parent.decorations), (decorationLines === null || decorationLines === void 0 ? void 0 : decorationLines.includes("underline")) ? { underline: decoration } : {}), (decorationLines === null || decorationLines === void 0 ? void 0 : decorationLines.includes("line-through")) ? { lineThrough: decoration } : {}), (decorationLines === null || decorationLines === void 0 ? void 0 : decorationLines.includes("overline")) ? { overline: decoration } : {});
		const breakOf = (value) => {
			const keyword = value.trim().toLowerCase();
			if ([
				"page",
				"left",
				"right",
				"recto",
				"verso",
				"always",
				"all"
			].includes(keyword)) return "page";
			return keyword === "column" ? "column" : [
				"auto",
				"avoid",
				"avoid-page",
				"avoid-column"
			].includes(keyword) ? "auto" : void 0;
		};
		const breakBefore = own("break-before", breakOf, parent.breakBefore);
		const breakAfter = own("break-after", breakOf, parent.breakAfter);
		const [startSide, endSide] = parent.blockDirection === "rtl" ? ["right", "left"] : ["left", "right"];
		const float = own("float", keywordOf("left", "right", "none", "inline-start", "inline-end"), parent.float);
		const position = own("position", keywordOf("static", "relative", "absolute", "fixed", "sticky"), parent.position);
		const isInFlow = !parent.itemContainer && (float === void 0 || float === "none") && position !== "absolute" && position !== "fixed";
		const blockDirection = display === "inline" && isInFlow || display === "contents" ? parent.blockDirection : direction;
		const overflowOf = (axis) => {
			var _own5;
			return (_own5 = own(`overflow-${axis}`, keywordOf("visible", "clip", "hidden", "auto", "scroll"), parent.overflow[axis])) !== null && _own5 !== void 0 ? _own5 : "visible";
		};
		const overflow = {
			x: overflowOf("x"),
			y: overflowOf("y")
		};
		const scrolls = [overflow.x, overflow.y].some((value) => value !== "visible" && value !== "clip");
		const hasTransparentBorder = ["top", "bottom"].some((side) => borderColor[side] === "transparent" && borderLineOf(side));
		const columns = Object.fromEntries([
			"columns",
			"column-count",
			"column-width"
		].map((property) => [property, own(property, (value) => value, parent.columns[property])]));
		const hasColumns = Object.values(columns).some((value) => /\d/.test(value !== null && value !== void 0 ? value : ""));
		const containsMargins = !isInFlow || !JOINS_MARGINS.has(display) || scrolls || hasTransparentBorder || hasColumns;
		const verticalAlign = own("vertical-align", (value) => {
			const keyword = keywordOf("super", "sub", "top", "middle", "bottom", "baseline", "text-top", "text-bottom")(value);
			if (keyword) return keyword === "text-top" ? "top" : keyword === "text-bottom" ? "bottom" : keyword;
			const length = parseLength(value, {
				fontSize: baseFontSize,
				rootFontSize,
				percentOf: baseFontSize
			});
			return length && { raise: toPoints(length, baseFontSize, rootFontSize, baseFontSize) };
		}, parent.verticalAlign);
		const lineHeight = inheritedFrom("line-height", (value) => {
			if (value.trim().toLowerCase() === "normal") return "normal";
			const multiple = parseNumber(value);
			if (multiple !== void 0) return multiple >= 0 ? { multiple } : void 0;
			const length = parseLength(value, {
				fontSize: baseFontSize,
				rootFontSize,
				percentOf: baseFontSize
			});
			if (length === void 0 || length.value < 0) return;
			return length.unit === "%" ? { lines: length.value / 100 } : { points: toPoints(length, baseFontSize, rootFontSize) };
		}, parent.lineHeight);
		const textAlign = inheritedFrom("text-align", (value) => {
			const keyword = value.trim().toLowerCase().replace(/^-(?:webkit|moz)-/, "");
			if (keyword === UNALIGNED_CENTER) return parent.textAlign === void 0 || parent.textAlign === "start" ? "center" : parent.textAlign;
			return keyword === "match-parent" ? parent.textAlign : TEXT_ALIGN(keyword);
		}, parent.textAlign);
		const blockAlign = inheritedFrom("text-align", (value) => {
			var _parent$blockAlign;
			const prefixed = /^\s*-(?:webkit|moz)-(left|center|right)\s*$/i.exec(value);
			if (prefixed) return keywordOf("left", "center", "right")(prefixed[1]);
			return keywordOf("match-parent", UNALIGNED_CENTER)(value) ? (_parent$blockAlign = parent.blockAlign) !== null && _parent$blockAlign !== void 0 ? _parent$blockAlign : "none" : TEXT_ALIGN(value) && "none";
		}, parent.blockAlign);
		const backgroundColor = own("background-color", (value) => colorOf$1(value, currentColor !== null && currentColor !== void 0 ? currentColor : "000000"), parent.backgroundColor);
		return _objectSpread2(_objectSpread2(_objectSpread2({
			color: currentColor,
			fontFamily: inheritedFrom("font-family", fontFamilyOf, parent.fontFamily),
			fontSize: fontSize === void 0 ? void 0 : Math.min(Math.max(fontSize, 1), 1638),
			baseFontSize,
			rootFontSize,
			fontWeight,
			bold: turnedOnOrOff(ownWeight, parent.bold),
			italic: turnedOnOrOff(italic === void 0 ? void 0 : italic !== "normal", parent.italic),
			smallCaps: turnedOnOrOff(smallCaps === void 0 ? void 0 : smallCaps !== "normal", parent.smallCaps),
			textTransform: inheritedFrom("text-transform", keywordOf("uppercase", "lowercase", "capitalize", "none"), parent.textTransform),
			letterSpacing: inheritedFrom("letter-spacing", (value) => value.trim().toLowerCase() === "normal" ? 0 : pointsOf(value, baseFontSize, rootFontSize), parent.letterSpacing),
			lineHeight: lineHeight === "normal" ? void 0 : lineHeight,
			textAlign,
			blockAlign: blockAlign === "none" ? void 0 : blockAlign,
			textIndent: inheritedFrom("text-indent", (value) => pointsOf(wordsOf(value)[0], baseFontSize, rootFontSize), parent.textIndent),
			whiteSpaceCollapse: inheritedFrom("white-space-collapse", keywordOf("collapse", "preserve", "preserve-breaks", "break-spaces"), parent.whiteSpaceCollapse, "collapse"),
			direction,
			captionSide: inheritedFrom("caption-side", keywordOf("top", "bottom"), parent.captionSide),
			listStyleType: inheritedFrom("list-style-type", (value) => /^["']/.test(value.trim()) ? value.trim() : /^[a-z-]+$/i.test(value.trim()) ? value.trim().toLowerCase() : void 0, parent.listStyleType),
			hidden: inheritedFrom("visibility", (value) => {
				const keyword = keywordOf("visible", "hidden", "collapse")(value);
				return keyword && keyword !== "visible";
			}, parent.hidden, false),
			language: language !== null && language !== void 0 ? language : parent.language,
			bordersCollapse: inheritedFrom("border-collapse", (value) => {
				const keyword = keywordOf("collapse", "separate")(value);
				return keyword && keyword === "collapse";
			}, parent.bordersCollapse, false),
			decorations,
			customProperties: cascaded.customProperties,
			display
		}, itemContainer ? { itemContainer } : {}), blockDirection ? { blockDirection } : {}), {}, {
			containsMargins,
			overflow,
			columns,
			margin: {
				top: lengthWithAuto("margin-top", parent.margin.top),
				right: lengthWithAuto("margin-right", parent.margin.right),
				bottom: lengthWithAuto("margin-bottom", parent.margin.bottom),
				left: lengthWithAuto("margin-left", parent.margin.left)
			},
			padding: {
				top: (_paddingOf = paddingOf("top")) !== null && _paddingOf !== void 0 ? _paddingOf : 0,
				right: paddingRight !== null && paddingRight !== void 0 ? paddingRight : 0,
				bottom: (_paddingOf2 = paddingOf("bottom")) !== null && _paddingOf2 !== void 0 ? _paddingOf2 : 0,
				left: paddingLeft !== null && paddingLeft !== void 0 ? paddingLeft : 0
			},
			hasSidePadding: paddingRight !== void 0 || paddingLeft !== void 0,
			borderColor,
			border: {
				top: borderOf("top"),
				right: borderOf("right"),
				bottom: borderOf("bottom"),
				left: borderOf("left")
			},
			hiddenBorders: SIDES$1.filter((side) => styleOfBorder(side) === "hidden"),
			backgroundColor: backgroundColor === "transparent" ? void 0 : backgroundColor,
			width: size("width", "width", ["auto"]),
			height: size("height", "height", ["auto"]),
			maxWidth: size("maxWidth", "max-width", ["none"]),
			maxHeight: size("maxHeight", "max-height", ["none"]),
			minWidth: size("minWidth", "min-width", ["auto"]),
			minHeight: size("minHeight", "min-height", ["auto"]),
			verticalAlign: verticalAlign === "baseline" ? void 0 : verticalAlign,
			float: float === "none" ? void 0 : float === "inline-start" ? startSide : float === "inline-end" ? endSide : float,
			position: position === "absolute" || position === "fixed" ? position : void 0,
			breakBefore: breakBefore === "auto" ? void 0 : breakBefore,
			breakAfter: breakAfter === "auto" ? void 0 : breakAfter,
			breakInside: ((_own6 = own("break-inside", keywordOf("avoid", "avoid-page", "auto", "avoid-column"), parent.breakInside)) === null || _own6 === void 0 ? void 0 : _own6.startsWith("avoid")) ? "avoid" : void 0,
			tableLayout: own("table-layout", keywordOf("fixed", "auto"), parent.tableLayout) === "fixed" ? "fixed" : void 0,
			wordStyle: (_cascaded$values$get2 = cascaded.values.get("-docx-word-style")) === null || _cascaded$values$get2 === void 0 ? void 0 : _cascaded$values$get2.map(unquote)[0]
		});
	};
	var nonNegative = (points) => points !== void 0 && points >= 0 ? points : void 0;
	// node_modules/boolbase/dist/index.js
	function trueFunc() {
		return true;
	}
	function falseFunc() {
		return false;
	}
	// node_modules/css-what/dist/types.js
	/** Discriminants for selector token kinds. */
	var SelectorType;
	(function(SelectorType) {
		SelectorType["Attribute"] = "attribute";
		SelectorType["Pseudo"] = "pseudo";
		SelectorType["PseudoElement"] = "pseudo-element";
		SelectorType["Tag"] = "tag";
		SelectorType["Universal"] = "universal";
		SelectorType["Adjacent"] = "adjacent";
		SelectorType["Child"] = "child";
		SelectorType["Descendant"] = "descendant";
		SelectorType["Parent"] = "parent";
		SelectorType["Sibling"] = "sibling";
		SelectorType["ColumnCombinator"] = "column-combinator";
	})(SelectorType || (SelectorType = {}));
	/** Operators available for attribute selectors. */
	var AttributeAction;
	(function(AttributeAction) {
		AttributeAction["Any"] = "any";
		AttributeAction["Element"] = "element";
		AttributeAction["End"] = "end";
		AttributeAction["Equals"] = "equals";
		AttributeAction["Exists"] = "exists";
		AttributeAction["Hyphen"] = "hyphen";
		AttributeAction["Not"] = "not";
		AttributeAction["Start"] = "start";
	})(AttributeAction || (AttributeAction = {}));
	// node_modules/css-what/dist/parse.js
	var reName = /^[^#\\{}@(]?(?:\\(?:[\da-f]{1,6}\s?|.)|[\w\u00B0-\uFFFF-])+/;
	var reEscape = /\\([\da-f]{1,6}\s?|(\s)|.)/gi;
	var CharCode;
	(function(CharCode) {
		CharCode[CharCode["LeftParenthesis"] = 40] = "LeftParenthesis";
		CharCode[CharCode["RightParenthesis"] = 41] = "RightParenthesis";
		CharCode[CharCode["LeftSquareBracket"] = 91] = "LeftSquareBracket";
		CharCode[CharCode["RightSquareBracket"] = 93] = "RightSquareBracket";
		CharCode[CharCode["Comma"] = 44] = "Comma";
		CharCode[CharCode["Period"] = 46] = "Period";
		CharCode[CharCode["Colon"] = 58] = "Colon";
		CharCode[CharCode["SingleQuote"] = 39] = "SingleQuote";
		CharCode[CharCode["DoubleQuote"] = 34] = "DoubleQuote";
		CharCode[CharCode["Plus"] = 43] = "Plus";
		CharCode[CharCode["Tilde"] = 126] = "Tilde";
		CharCode[CharCode["QuestionMark"] = 63] = "QuestionMark";
		CharCode[CharCode["ExclamationMark"] = 33] = "ExclamationMark";
		CharCode[CharCode["Slash"] = 47] = "Slash";
		CharCode[CharCode["Equal"] = 61] = "Equal";
		CharCode[CharCode["Dollar"] = 36] = "Dollar";
		CharCode[CharCode["Pipe"] = 124] = "Pipe";
		CharCode[CharCode["Circumflex"] = 94] = "Circumflex";
		CharCode[CharCode["Asterisk"] = 42] = "Asterisk";
		CharCode[CharCode["GreaterThan"] = 62] = "GreaterThan";
		CharCode[CharCode["LessThan"] = 60] = "LessThan";
		CharCode[CharCode["Hash"] = 35] = "Hash";
		CharCode[CharCode["LowerI"] = 105] = "LowerI";
		CharCode[CharCode["LowerS"] = 115] = "LowerS";
		CharCode[CharCode["BackSlash"] = 92] = "BackSlash";
		CharCode[CharCode["Space"] = 32] = "Space";
		CharCode[CharCode["Tab"] = 9] = "Tab";
		CharCode[CharCode["NewLine"] = 10] = "NewLine";
		CharCode[CharCode["FormFeed"] = 12] = "FormFeed";
		CharCode[CharCode["CarriageReturn"] = 13] = "CarriageReturn";
	})(CharCode || (CharCode = {}));
	var actionTypes = /* @__PURE__ */ new Map([
		[CharCode.Tilde, AttributeAction.Element],
		[CharCode.Circumflex, AttributeAction.Start],
		[CharCode.Dollar, AttributeAction.End],
		[CharCode.Asterisk, AttributeAction.Any],
		[CharCode.ExclamationMark, AttributeAction.Not],
		[CharCode.Pipe, AttributeAction.Hyphen]
	]);
	var unpackPseudos = /* @__PURE__ */ new Set([
		"has",
		"not",
		"matches",
		"is",
		"where",
		"host",
		"host-context"
	]);
	/**
	* Pseudo elements defined in CSS Level 1 and CSS Level 2 can be written with
	* a single colon; eg. :before will turn into ::before.
	* @see {@link https://www.w3.org/TR/2018/WD-selectors-4-20181121/#pseudo-element-syntax}
	*/
	var pseudosToPseudoElements = /* @__PURE__ */ new Set([
		"before",
		"after",
		"first-line",
		"first-letter"
	]);
	/**
	* Checks whether a specific selector is a traversal.
	* This is useful eg. in swapping the order of elements that
	* are not traversals.
	* @param selector Selector to check.
	*/
	function isTraversal$1(selector) {
		switch (selector.type) {
			case SelectorType.Adjacent:
			case SelectorType.Child:
			case SelectorType.Descendant:
			case SelectorType.Parent:
			case SelectorType.Sibling:
			case SelectorType.ColumnCombinator: return true;
			case SelectorType.Attribute:
			case SelectorType.Pseudo:
			case SelectorType.PseudoElement:
			case SelectorType.Tag:
			case SelectorType.Universal: return false;
		}
	}
	var stripQuotesFromPseudos = /* @__PURE__ */ new Set(["contains", "icontains"]);
	function funescape(_, escaped, escapedWhitespace) {
		const codePoint = Number.parseInt(escaped, 16);
		if (Number.isNaN(codePoint) || escapedWhitespace) return escaped;
		if (codePoint === 0 || codePoint > 1114111) return "�";
		return String.fromCodePoint(codePoint);
	}
	function unescapeCSS(cssString) {
		return cssString.replace(reEscape, funescape);
	}
	function isQuote(c) {
		return c === CharCode.SingleQuote || c === CharCode.DoubleQuote;
	}
	function isWhitespace(c) {
		return c === CharCode.Space || c === CharCode.Tab || c === CharCode.NewLine || c === CharCode.FormFeed || c === CharCode.CarriageReturn;
	}
	/**
	* Parses `selector`.
	* @param selector Selector to parse.
	* @returns Returns a two-dimensional array.
	* The first dimension represents selectors separated by commas (eg. `sub1, sub2`),
	* the second contains the relevant tokens for that selector.
	*/
	function parse$1(selector) {
		const subselects = [];
		const endIndex = parseSelector(subselects, selector, 0);
		if (endIndex < selector.length) throw new Error(`Unmatched selector: ${selector.slice(endIndex)}`);
		return subselects;
	}
	function parseSelector(subselects, selector, selectorIndex) {
		let tokens = [];
		function getName(offset) {
			const match = selector.slice(selectorIndex + offset).match(reName);
			if (!match) throw new Error(`Expected name, found ${selector.slice(selectorIndex)}`);
			const [name] = match;
			selectorIndex += offset + name.length;
			return unescapeCSS(name);
		}
		function stripWhitespace(offset) {
			selectorIndex += offset;
			while (selectorIndex < selector.length && isWhitespace(selector.charCodeAt(selectorIndex))) selectorIndex++;
		}
		function readValueWithParenthesis() {
			selectorIndex += 1;
			const start = selectorIndex;
			for (let counter = 1; selectorIndex < selector.length; selectorIndex++) switch (selector.charCodeAt(selectorIndex)) {
				case CharCode.BackSlash:
					selectorIndex += 1;
					break;
				case CharCode.LeftParenthesis:
					counter += 1;
					break;
				case CharCode.RightParenthesis:
					counter -= 1;
					if (counter === 0) return unescapeCSS(selector.slice(start, selectorIndex++));
			}
			throw new Error("Parenthesis not matched");
		}
		function ensureNotTraversal() {
			if (tokens.length > 0 && isTraversal$1(tokens[tokens.length - 1])) throw new Error("Did not expect successive traversals.");
		}
		function addTraversal(type) {
			if (tokens.length > 0 && tokens[tokens.length - 1].type === SelectorType.Descendant) {
				tokens[tokens.length - 1].type = type;
				return;
			}
			ensureNotTraversal();
			tokens.push({ type });
		}
		function addSpecialAttribute(name, action) {
			tokens.push({
				type: SelectorType.Attribute,
				name,
				action,
				value: getName(1),
				namespace: null,
				ignoreCase: "quirks"
			});
		}
		/**
		* We have finished parsing the current part of the selector.
		*
		* Remove descendant tokens at the end if they exist,
		* and return the last index, so that parsing can be
		* picked up from here.
		*/
		function finalizeSubselector() {
			if (tokens.length > 0 && tokens[tokens.length - 1].type === SelectorType.Descendant) tokens.pop();
			if (tokens.length === 0) throw new Error("Empty sub-selector");
			subselects.push(tokens);
		}
		stripWhitespace(0);
		if (selector.length === selectorIndex) return selectorIndex;
		const stack = [];
		loop: while (selectorIndex < selector.length) {
			const firstChar = selector.charCodeAt(selectorIndex);
			switch (firstChar) {
				case CharCode.Space:
				case CharCode.Tab:
				case CharCode.NewLine:
				case CharCode.FormFeed:
				case CharCode.CarriageReturn:
					if (tokens.length === 0 || tokens[0].type !== SelectorType.Descendant) {
						ensureNotTraversal();
						tokens.push({ type: SelectorType.Descendant });
					}
					stripWhitespace(1);
					break;
				case CharCode.GreaterThan:
					addTraversal(SelectorType.Child);
					stripWhitespace(1);
					break;
				case CharCode.LessThan:
					addTraversal(SelectorType.Parent);
					stripWhitespace(1);
					break;
				case CharCode.Tilde:
					addTraversal(SelectorType.Sibling);
					stripWhitespace(1);
					break;
				case CharCode.Plus:
					addTraversal(SelectorType.Adjacent);
					stripWhitespace(1);
					break;
				case CharCode.Period:
					addSpecialAttribute("class", AttributeAction.Element);
					break;
				case CharCode.Hash:
					addSpecialAttribute("id", AttributeAction.Equals);
					break;
				case CharCode.LeftSquareBracket: {
					stripWhitespace(1);
					let name;
					let namespace = null;
					if (selector.charCodeAt(selectorIndex) === CharCode.Pipe) name = getName(1);
					else if (selector.startsWith("*|", selectorIndex)) {
						namespace = "*";
						name = getName(2);
					} else {
						name = getName(0);
						if (selector.charCodeAt(selectorIndex) === CharCode.Pipe && selector.charCodeAt(selectorIndex + 1) !== CharCode.Equal) {
							namespace = name;
							name = getName(1);
						}
					}
					while (selector.charCodeAt(selectorIndex) === CharCode.Colon) name += `:${getName(1)}`;
					stripWhitespace(0);
					let action = AttributeAction.Exists;
					const possibleAction = actionTypes.get(selector.charCodeAt(selectorIndex));
					if (possibleAction) {
						action = possibleAction;
						if (selector.charCodeAt(selectorIndex + 1) !== CharCode.Equal) throw new Error("Expected `=`");
						stripWhitespace(2);
					} else if (selector.charCodeAt(selectorIndex) === CharCode.Equal) {
						action = AttributeAction.Equals;
						stripWhitespace(1);
					}
					let value = "";
					let ignoreCase = null;
					if (action !== "exists") {
						if (isQuote(selector.charCodeAt(selectorIndex))) {
							const quote = selector.charCodeAt(selectorIndex);
							selectorIndex += 1;
							const sectionStart = selectorIndex;
							while (selectorIndex < selector.length && selector.charCodeAt(selectorIndex) !== quote) selectorIndex += selector.charCodeAt(selectorIndex) === CharCode.BackSlash ? 2 : 1;
							if (selector.charCodeAt(selectorIndex) !== quote) throw new Error("Attribute value didn't end");
							value = unescapeCSS(selector.slice(sectionStart, selectorIndex));
							selectorIndex += 1;
						} else {
							const valueStart = selectorIndex;
							while (selectorIndex < selector.length && !isWhitespace(selector.charCodeAt(selectorIndex)) && selector.charCodeAt(selectorIndex) !== CharCode.RightSquareBracket) selectorIndex += selector.charCodeAt(selectorIndex) === CharCode.BackSlash ? 2 : 1;
							value = unescapeCSS(selector.slice(valueStart, selectorIndex));
						}
						stripWhitespace(0);
						switch (selector.charCodeAt(selectorIndex) | 32) {
							case CharCode.LowerI:
								ignoreCase = true;
								stripWhitespace(1);
								break;
							case CharCode.LowerS:
								ignoreCase = false;
								stripWhitespace(1);
						}
					}
					if (selector.charCodeAt(selectorIndex) !== CharCode.RightSquareBracket) throw new Error("Attribute selector didn't terminate");
					selectorIndex += 1;
					const attributeSelector = {
						type: SelectorType.Attribute,
						name,
						action,
						value,
						namespace,
						ignoreCase
					};
					tokens.push(attributeSelector);
					break;
				}
				case CharCode.Colon: {
					if (selector.charCodeAt(selectorIndex + 1) === CharCode.Colon) {
						tokens.push({
							type: SelectorType.PseudoElement,
							name: getName(2).toLowerCase(),
							data: selector.charCodeAt(selectorIndex) === CharCode.LeftParenthesis ? readValueWithParenthesis() : null
						});
						break;
					}
					const name = getName(1).toLowerCase();
					if (pseudosToPseudoElements.has(name)) {
						tokens.push({
							type: SelectorType.PseudoElement,
							name,
							data: null
						});
						break;
					}
					let data = null;
					if (selector.charCodeAt(selectorIndex) === CharCode.LeftParenthesis) {
						if (unpackPseudos.has(name)) {
							if (isQuote(selector.charCodeAt(selectorIndex + 1))) throw new Error(`Pseudo-selector ${name} cannot be quoted`);
							data = [];
							stripWhitespace(1);
							if (selectorIndex === selector.length) throw new Error(`Missing closing parenthesis in :${name} (${selector})`);
						} else {
							data = readValueWithParenthesis();
							if (stripQuotesFromPseudos.has(name)) {
								const quot = data.charCodeAt(0);
								if (quot === data.charCodeAt(data.length - 1) && isQuote(quot)) data = data.slice(1, -1);
							}
							data = unescapeCSS(data);
						}
					}
					tokens.push({
						type: SelectorType.Pseudo,
						name,
						data
					});
					if (Array.isArray(data)) {
						stack.push({
							subselects,
							tokens,
							name
						});
						subselects = data;
						tokens = [];
					}
					break;
				}
				case CharCode.Comma:
					finalizeSubselector();
					tokens = [];
					stripWhitespace(1);
					break;
				default: {
					if (selector.startsWith("/*", selectorIndex)) {
						const endIndex = selector.indexOf("*/", selectorIndex + 2);
						if (endIndex === -1) throw new Error("Comment was not terminated");
						selectorIndex = endIndex + 2;
						if (tokens.length === 0) stripWhitespace(0);
						break;
					}
					let namespace = null;
					let name;
					if (firstChar === CharCode.Asterisk) {
						selectorIndex += 1;
						name = "*";
					} else if (firstChar === CharCode.Pipe) {
						name = "";
						if (selector.charCodeAt(selectorIndex + 1) === CharCode.Pipe) {
							addTraversal(SelectorType.ColumnCombinator);
							stripWhitespace(2);
							break;
						}
					} else if (reName.test(selector.slice(selectorIndex))) name = getName(0);
					else if (stack.length > 0 && firstChar === CharCode.RightParenthesis) {
						finalizeSubselector();
						({subselects, tokens} = stack[stack.length - 1]);
						stack.pop();
						selectorIndex += 1;
						break;
					} else break loop;
					if (selector.charCodeAt(selectorIndex) === CharCode.Pipe && selector.charCodeAt(selectorIndex + 1) !== CharCode.Pipe) {
						namespace = name;
						if (selector.charCodeAt(selectorIndex + 1) === CharCode.Asterisk) {
							name = "*";
							selectorIndex += 2;
						} else name = getName(1);
					}
					tokens.push(name === "*" ? {
						type: SelectorType.Universal,
						namespace
					} : {
						type: SelectorType.Tag,
						name,
						namespace
					});
				}
			}
		}
		finalizeSubselector();
		if (stack.length > 0) throw new Error(`Missing closing parenthesis in :${stack[stack.length - 1].name} (${selector})`);
		return selectorIndex;
	}
	// node_modules/domutils/dist/querying.js
	function filter(isMatch, node, shouldRecurse = true, limit = Number.POSITIVE_INFINITY) {
		return find(isMatch, Array.isArray(node) ? node : [node], shouldRecurse, limit);
	}
	function find(isMatch, nodes, shouldRecurse, limit) {
		const result = [];
		if (limit <= 0) return result;
		if (!shouldRecurse) {
			const searchedNodes = Array.isArray(nodes) ? nodes : [nodes];
			for (let index = 0; index < searchedNodes.length; index++) {
				const node = searchedNodes[index];
				if (!isMatch(node)) continue;
				result.push(node);
				if (--limit <= 0) break;
			}
			return result;
		}
		/** Stack of the arrays we are looking at. */
		const nodeStack = [Array.isArray(nodes) ? nodes : [nodes]];
		/** Stack of the indices within the arrays. */
		const indexStack = [0];
		while (true) {
			const top = nodeStack.length - 1;
			if (indexStack[top] >= nodeStack[top].length) {
				if (indexStack.length === 1) return result;
				nodeStack.pop();
				indexStack.pop();
				continue;
			}
			const element = nodeStack[top][indexStack[top]++];
			if (isMatch(element)) {
				result.push(element);
				if (--limit <= 0) return result;
			}
			if (hasChildren(element) && element.children.length > 0) {
				indexStack.push(0);
				nodeStack.push(element.children);
			}
		}
	}
	function findOne$1(isMatch, nodes, shouldRecurse = true) {
		const searchedNodes = Array.isArray(nodes) ? nodes : [nodes];
		for (const node of searchedNodes) {
			if (isTag(node) && isMatch(node)) return node;
			if (!(shouldRecurse && hasChildren(node))) continue;
			const { children } = node;
			if (children.length > 0) {
				const found = findOneNested(isMatch, children, 1);
				if (found) return found;
			}
		}
		return null;
	}
	/**
	* `findOne` that recurses for the first levels of nesting only.
	*
	* @param isMatch Function to test nodes on.
	* @param nodes Array of nodes to search.
	* @param depth Number of levels above `nodes` that were searched recursively.
	* @returns The first node that passes `isMatch`.
	*/
	function findOneNested(isMatch, nodes, depth) {
		if (depth > 256) {
			const root = nodes[Symbol.iterator]();
			const stack = [{
				iterator: root,
				next: root.next
			}];
			let found = null;
			let failure;
			try {
				while (stack.length > 0) {
					const list = stack.pop();
					const next = Reflect.apply(list.next, list.iterator, []);
					if (next.done) continue;
					const node = next.value;
					stack.push(list);
					if (isTag(node) && isMatch(node)) {
						found = node;
						break;
					}
					if (!hasChildren(node)) continue;
					const { children } = node;
					if (children.length > 0) {
						const iterator = children[Symbol.iterator]();
						stack.push({
							iterator,
							next: iterator.next
						});
					}
				}
			} catch (error) {
				failure = { error };
			}
			while (stack.length > 0) try {
				var _stack$pop, _stack$pop$iterator, _stack$pop$iterator$r;
				(_stack$pop = stack.pop()) === null || _stack$pop === void 0 || (_stack$pop$iterator$r = (_stack$pop$iterator = _stack$pop.iterator).return) === null || _stack$pop$iterator$r === void 0 || _stack$pop$iterator$r.call(_stack$pop$iterator);
			} catch (error) {
				var _failure;
				(_failure = failure) !== null && _failure !== void 0 || (failure = { error });
			}
			if (failure) throw failure.error;
			return found;
		}
		for (const node of nodes) {
			if (isTag(node) && isMatch(node)) return node;
			if (!hasChildren(node)) continue;
			const { children } = node;
			if (children.length > 0) {
				const found = findOneNested(isMatch, children, depth + 1);
				if (found) return found;
			}
		}
		return null;
	}
	/**
	* Checks if a tree of nodes contains at least one node passing a test.
	*
	* @category Querying
	* @param isMatch Function to test nodes on.
	* @param nodes Array of nodes to search.
	* @returns Whether a tree of nodes contains at least one node passing the test.
	*/
	function existsOne(isMatch, nodes) {
		return findOne$1(isMatch, nodes) !== null;
	}
	function findAll$1(isMatch, nodes) {
		const result = [];
		const nodeStack = [Array.isArray(nodes) ? nodes : [nodes]];
		const indexStack = [0];
		while (true) {
			const top = nodeStack.length - 1;
			if (indexStack[top] >= nodeStack[top].length) {
				if (nodeStack.length === 1) return result;
				nodeStack.pop();
				indexStack.pop();
				continue;
			}
			const element = nodeStack[top][indexStack[top]++];
			if (isTag(element) && isMatch(element)) result.push(element);
			if (hasChildren(element) && element.children.length > 0) {
				indexStack.push(0);
				nodeStack.push(element.children);
			}
		}
	}
	// node_modules/domutils/dist/traversal.js
	/**
	* Get a node's children.
	*
	* @category Traversal
	* @param element Node to get the children of.
	* @returns `element`'s children, or an empty array.
	*/
	function getChildren(element) {
		return hasChildren(element) ? element.children : [];
	}
	function getParent(element) {
		return element.parent || null;
	}
	/**
	* Gets an elements siblings, including the element itself.
	*
	* Attempts to get the children through the element's parent first. If we don't
	* have a parent (the element is a root node), we walk the element's `prev` &
	* `next` to get all remaining nodes.
	*
	* @category Traversal
	* @param element Element to get the siblings of.
	* @returns `element`'s siblings, including `element`.
	*/
	function getSiblings(element) {
		const parent = getParent(element);
		if (parent != null) return getChildren(parent);
		const siblings = [element];
		let { prev, next } = element;
		while (prev != null) {
			siblings.push(prev);
			({prev} = prev);
		}
		if (siblings.length > 1) siblings.reverse();
		while (next != null) {
			siblings.push(next);
			({next} = next);
		}
		return siblings;
	}
	/**
	* Gets an attribute from an element.
	*
	* @category Traversal
	* @param element Element to check.
	* @param name Attribute name to retrieve.
	* @returns The element's attribute value, or `undefined`.
	*/
	function getAttributeValue(element, name) {
		const { attribs } = element;
		return attribs != null && Object.hasOwn(attribs, name) ? attribs[name] : void 0;
	}
	/**
	* Checks whether an element has an attribute.
	*
	* @category Traversal
	* @param element Element to check.
	* @param name Attribute name to look for.
	* @returns Returns whether `element` has the attribute `name`.
	*/
	function hasAttrib(element, name) {
		const { attribs } = element;
		return attribs != null && Object.hasOwn(attribs, name) && attribs[name] != null;
	}
	/**
	* Get the tag name of an element.
	*
	* @category Traversal
	* @param element The element to get the name for.
	* @returns The tag name of `element`.
	*/
	function getName(element) {
		return element.name;
	}
	/**
	* Returns the next element sibling of a node.
	*
	* @category Traversal
	* @param element The element to get the next sibling of.
	* @returns `element`'s next sibling that is a tag, or `null` if there is no next
	* sibling.
	*/
	function nextElementSibling(element) {
		let { next } = element;
		while (next !== null && !isTag(next)) ({next} = next);
		return next;
	}
	/**
	* Returns the previous element sibling of a node.
	*
	* @category Traversal
	* @param element The element to get the previous sibling of.
	* @returns `element`'s previous sibling that is a tag, or `null` if there is no
	* previous sibling.
	*/
	function prevElementSibling(element) {
		let { prev } = element;
		while (prev !== null && !isTag(prev)) ({prev} = prev);
		return prev;
	}
	// node_modules/domutils/dist/legacy.js
	/**
	* A map of functions to check nodes against.
	*/
	var Checks = {
		tag_name(name) {
			if (typeof name === "function") return (element) => isTag(element) && name(element.name);
			if (name === "*") return isTag;
			return (element) => isTag(element) && element.name === name;
		},
		tag_type(type) {
			if (typeof type === "function") return (element) => type(element.type);
			return (element) => element.type === type;
		},
		tag_contains(data) {
			if (typeof data === "function") return (element) => isText(element) && data(element.data);
			return (element) => isText(element) && element.data === data;
		}
	};
	/**
	* Returns a function to check whether a node has an attribute with a particular
	* value.
	*
	* @param attrib Attribute to check.
	* @param value Attribute value to look for.
	* @returns A function to check whether the a node has an attribute with a
	*   particular value.
	*/
	function getAttribCheck(attrib, value) {
		if (typeof value === "function") return (element) => isTag(element) && value(getAttributeValue(element, attrib));
		return (element) => isTag(element) && getAttributeValue(element, attrib) === value;
	}
	/**
	* Returns a function that returns `true` if either of the input functions
	* returns `true` for a node.
	*
	* @param isFirstMatch First function to combine.
	* @param isSecondMatch Second function to combine.
	* @returns A function taking a node and returning `true` if either of the input
	*   functions returns `true` for the node.
	*/
	function combineFuncs(isFirstMatch, isSecondMatch) {
		return (element) => isFirstMatch(element) || isSecondMatch(element);
	}
	/**
	* Returns a function that executes all checks in `options` and returns `true`
	* if any of them match a node.
	*
	* @param options An object describing nodes to look for.
	* @returns A function that executes all checks in `options` and returns `true`
	*   if any of them match a node.
	*/
	function compileTest(options) {
		const funcs = Object.entries(options).map(([key, value]) => Object.hasOwn(Checks, key) ? Checks[key](value) : getAttribCheck(key, value));
		return funcs.length === 0 ? null : funcs.reduce(combineFuncs);
	}
	/**
	* Checks whether a node matches the description in `options`.
	*
	* @category Legacy Query Functions
	* @param options An object describing nodes to look for.
	* @param node The element to test.
	* @returns Whether the element matches the description in `options`.
	*/
	function testElement(options, node) {
		const test = compileTest(options);
		return test ? test(node) : true;
	}
	/**
	* Returns all nodes that match `options`.
	*
	* @category Legacy Query Functions
	* @param options An object describing nodes to look for.
	* @param nodes Nodes to search through.
	* @param shouldRecurse Also consider child nodes.
	* @param limit Maximum number of nodes to return.
	* @returns All nodes that match `options`.
	*/
	function getElements(options, nodes, shouldRecurse, limit = Number.POSITIVE_INFINITY) {
		const test = compileTest(options);
		return test ? filter(test, nodes, shouldRecurse, limit) : [];
	}
	/**
	* Returns the node with the supplied ID.
	*
	* @category Legacy Query Functions
	* @param id The unique ID attribute value to look for.
	* @param nodes Nodes to search through.
	* @param shouldRecurse Also consider child nodes.
	* @returns The node with the supplied ID.
	*/
	function getElementById(id, nodes, shouldRecurse = true) {
		if (!Array.isArray(nodes)) nodes = [nodes];
		return findOne$1(getAttribCheck("id", id), nodes, shouldRecurse);
	}
	/**
	* Returns all nodes with the supplied `tagName`.
	*
	* @category Legacy Query Functions
	* @param tagName Tag name to search for.
	* @param nodes Nodes to search through.
	* @param shouldRecurse Also consider child nodes.
	* @param limit Maximum number of nodes to return.
	* @returns All nodes with the supplied `tagName`.
	*/
	function getElementsByTagName(tagName, nodes, shouldRecurse = true, limit = Number.POSITIVE_INFINITY) {
		return filter(Checks["tag_name"](tagName), nodes, shouldRecurse, limit);
	}
	/**
	* Returns all nodes with the supplied `className`.
	*
	* @category Legacy Query Functions
	* @param className Class name to search for.
	* @param nodes Nodes to search through.
	* @param shouldRecurse Also consider child nodes.
	* @param limit Maximum number of nodes to return.
	* @returns All nodes with the supplied `className`.
	*/
	function getElementsByClassName(className, nodes, shouldRecurse = true, limit = Number.POSITIVE_INFINITY) {
		return filter(getAttribCheck("class", className), nodes, shouldRecurse, limit);
	}
	/**
	* Returns all nodes with the supplied `type`.
	*
	* @category Legacy Query Functions
	* @param type Element type to look for.
	* @param nodes Nodes to search through.
	* @param shouldRecurse Also consider child nodes.
	* @param limit Maximum number of nodes to return.
	* @returns All nodes with the supplied `type`.
	*/
	function getElementsByTagType(type, nodes, shouldRecurse = true, limit = Number.POSITIVE_INFINITY) {
		return filter(Checks["tag_type"](type), nodes, shouldRecurse, limit);
	}
	// node_modules/dom-serializer/node_modules/entities/dist/decode-codepoint.js
	/**
	* C1 Unicode control character reference replacements (code points 128-159).
	* Index i gives the replacement for code point 128+i; 0 means "no replacement".
	*/
	var c1 = [
		8364,
		0,
		8218,
		402,
		8222,
		8230,
		8224,
		8225,
		710,
		8240,
		352,
		8249,
		338,
		0,
		381,
		0,
		0,
		8216,
		8217,
		8220,
		8221,
		8226,
		8211,
		8212,
		732,
		8482,
		353,
		8250,
		339,
		0,
		382,
		376
	];
	/**
	* True for NUL, UTF-16 surrogates, and values past U+10FFFF.
	* @param codePoint Unicode code point to check.
	*/
	function isInvalidCodePoint(codePoint) {
		return codePoint === 0 || codePoint >= 55296 && codePoint <= 57343 || codePoint > 1114111;
	}
	/**
	* Replace the given code point with U+FFFD if it is NUL (0), a surrogate, or
	* outside the valid Unicode range. Code points in the C1 controls range
	* (128-159) are remapped to their Windows-1252 equivalents, following the
	* HTML spec. All other code points are returned unchanged.
	* @param codePoint Unicode code point to convert.
	*/
	function replaceCodePoint(codePoint) {
		if (isInvalidCodePoint(codePoint)) return 65533;
		if (codePoint >= 128 && codePoint <= 159) return c1[codePoint - 128] || codePoint;
		return codePoint;
	}
	/**
	* Convert the code point of a decoded numeric entity to a string, replacing
	* invalid values.
	*
	* Fast path for plain BMP code points: [1..0x7F] and [0xA0..0xD7FF] pass
	* `replaceCodePoint` unchanged (no NUL, C1 remap, surrogate, or out-of-range
	* handling) and fit a single charCode. 0xd760 = 0xD800 (the first surrogate)
	* - 0xA0.
	* @param codePoint Unicode code point to convert.
	*/
	function codePointToString(codePoint) {
		return codePoint - 1 >>> 0 < 127 || codePoint - 160 >>> 0 < 55136 ? String.fromCharCode(codePoint) : String.fromCodePoint(replaceCodePoint(codePoint));
	}
	// node_modules/dom-serializer/node_modules/entities/dist/generated/decode-data-html.js
	/**
	* Serialized decode data; the format is documented in
	* `src/internal/decode-data-format.ts`. `[0]` is one-byte data (all char
	* codes <= 0xFF: header, front-coded name suffixes, per-name metadata,
	* cuckoo choice bits); `[1]` holds the replacement values.
	*/
	var htmlDecodeData = ["Q=¨`p0AEligMPacutebrevecircyfrgravelphamacrndogonpfpplyFunctionringscrsigntildeumlBackslashrvwedcyecausernoullistafropfrevescrumpeqCHcyOPYacutepitalDifferentialDyleyscaronedilirconintdotedillanterDotfrhiircleDotMinusPlusTimeslockwiseContourIntegralseCurlyDoubleQuoteQuoteolonengruentinttourIntegralpfroductunterClockwiseContourIntegralrossscrupCapDDotrahdJcyScyZcyaggerrrshvcaronyeltafriacriticalAcuteDotubleAcuteGraveTildemondfferentialDopftDotEqualubleContourIntegralDotwnArrowLeftArrowRightArrowTeeongLeftArrowRightArrowRightArrowRightArrowTeeUpArrowDownArrowVerticalBarwnArrowBarUpArrowBreveLeftRightVectorTeeVectorVectorBarRightTeeVectorVectorBarTeeArrowarrowscrtrokENGTHacutecaronircydotfrgravelementmacrptySmallSquareVerySmallSquareogonpfpsilonqualTildeilibriumscrimtaumlxistsponentialEFcyfrilledSmallSquareVerySmallSquareopfrAlluriertrfscrGJcyTammadbrevecedilircydotfrgopfreaterEqualLessFullEqualGreaterLessSlantEqualTildescrtHARDcyacektcircfrilbertSpaceopfrizontalLinescrtrokumpDownHumpEqualIEcyJligOcyacutecircydotfrgravemacrginaryIpliesntegralrsectionvisibleCommaTimesogonpftascrtildeukcymlJcircyfropfscrercyukcyKHcyJcyappacedilyfropfscrLJcyTacutembdangplacetrfrrcaronedilyeftAngleBracketrrowBarRightArrowCeilingDoubleBracketwnTeeVectorVectorBarFloorRightArrowVectorTeeArrowVectorriangleBarEqualUpDownVectorTeeVectorVectorBarVectorBararrowrightarrowssEqualGreaterFullEqualGreaterLessSlantEqualTildefrleftarrowmidotongLeftArrowRightArrowRightArrowleftarrowrightarrowrightarrowpfwerLeftArrowRightArrowscrhtroktMapcyediumSpacellintrffrinusPlusopfscruNJcyacutecaronedilyegativeMediumSpaceThickSpacenSpaceVeryThinSpacestedGreaterGreaterLessLesswLinefroBreaknBreakingSpacepftCongruentupCapDoubleVerticalBarElementqualTildexistsGreaterEqualFullEqualGreaterLessSlantEqualTildeHumpDownHumpEqualLeftTriangleBarEqualssEqualGreaterLessSlantEqualTildeNestedGreaterGreaterLessLessPrecedesEqualSlantEqualReverseElementightTriangleBarEqualSquareSubsetEqualpersetEqualubsetEqualcceedsEqualSlantEqualTildepersetEqualTildeEqualFullEqualTildeVerticalBarscrtildeuOEligacutecircydblacfrgravemacregaicronopfpenCurlyDoubleQuoteQuoterscrlashtildemesumlverBarraceketParenthesisPartialDcyfrhiilusMinusoincareplanepfrecedesEqualSlantEqualTildeimeoductportionalscriQUOTfropfscrRBarrEGacutengrrtlcaronedilyeverseElementquilibriumUpEquilibriumfrhoightAngleBracketrrowBarLeftArrowCeilingDoubleBracketwnTeeVectorVectorBarFloorTeeArrowVectorriangleBarEqualUpDownVectorTeeVectorVectorBarVectorBararrowopfundImpliesrightarrowscrhuleDelayedSHCHcycyOFTcyacutecaronedilircyfrhortDownArrowLeftArrowRightArrowUpArrowigmamallCircleopfqrtuareIntersectionSubsetEqualpersetEqualUnionscrtarubsetEqualcceedsEqualSlantEqualTildehThatmpersetEqualsetTHORNRADESHcycyabucaronedilyfrhereforetaickSpacenSpaceildeEqualFullEqualTildeopfripleDotscrtrokUacuterrocirbrcyevecircydblacfrgravemacrnderBarraceketParenthesisionPlusogonpfpArrowBarDownArrowDownArrowEquilibriumTeeArrowarrowdownarrowperLeftArrowRightArrowsilonringscrtildeumlVDashbarcydashleerbarticalBarLineSeparatorTildeyThinSpacefropfscrvdashWcircedgefropfscrXfriopfscrYAcyIcyUcyacutecircyfropfscrumlZHcyacutecaronydoteroWidthSpacetafropfscraacutebrevecEdircuteyeligfrgravelefsymphphamacrlgpndanddslopevgelemsdaabcdefghrtvbdsphtzarrogonpfpEacireidosproxeqringscrtympeqtildeumlwconintintbNotackcongepsilonprimesimeqrveewedgebrktbrkcongydquoecausemptyvpsirnoutahweenfrigcapircupodotplustimessqcuptartriangledownupuplusveewedgekarowlacklozengesquaretriangledownleftrightnkk12434ocknequivotopfttomwtiexDLRlrHDUduULRlrVHLRhlrboxdLRlrhDUduminusplustimesuLRlrvHLRhlrprimerevevbarscremiimeolbhsubulletmpEeqcacutepandbrcupcapupdotsretoncapsronedilircupssmdotedilmptyvnterdotfrhcyeckmarkiirEceqlearrowleftrightdRSastcircdashefnintmidscirlubsuitoloneqmmatpfnlementxesngdotintpfrodysrrarrossscrubepetdotudarrlreprsclarrppbrcapcapupdotorsrarrmlyeqprecsuccveewedgerenvearrowleftrightveewedwconintintylctydArrHaraggerlethrrshvbkarowlaccaronydaggerrrotseqegltamptyvfishtrharlriamondsuitsegammasinvideontimesonxjcylcornropollarpfteqdotminusplussquareublebarwedgewnarrowdownarrowsharpoonleftrightrbkarowcornropscryoltroktdotrifuarrharwanglezcyigrarreDDototacutestercaronircolonydotefDotrgravesdotlinterslsdotmacrptysetvsp134ngspogonpfparsllussilonvqcircolonsimlantgtrlessualsestivDDvparslrDotarrscrdotimtahumlroxclistpectationonentialefallingdotseqcyemalefiligligligriligjliglatligtnsnofopfrallkvpartintrac123456823534584556878slownscrgElacutemmadpbrevecircydotelqqslantsccdotollesfrggimeljcylEajnEapproxeqqsimopfravescrimeltccirdotlParquestrapproxrrdoteqlessqlesslesssimvertneqqnEhArrairsplfmiltrdcyrcirwbarcirceartsuitlliprconfrksearowwarowoarrmthtokleftarrowrightarrowpfrbarscrlashtrokybullpheniacutecircyecyxclffrgraveiiintntnfinotajligmacrgelinepartthofpedncarefintieodottcalegersrcallarhkprodocygonpftaprodquestscrinEdotsvvtildeukcymljcircyfrmathopfscrercyukcykappavcedilyfrgreenhcyjcyopfscrlAarrrrtailBarrEgHaracuteemptyvgranmbdangdlepquorrbfsfshklpplsimtltailesbarrbrkracekkeslducaronedililubydcaquorrdharusharsheftarrowtailharpoondownupleftarrowsrightarrowsharpoonssquigarrowthreetimesgqqslantsccdotorgessapproxdoteqgtrqgtrgtrsimfishtloorrgEhardulblkjcylarrcornerhardtrimidotoustachenEapproxeqqsimoangrrbrkngleftarrowrightarrowmapstorightarrowoparrowleftrightparflustimeswastbarzengefparltrarrcornerhardmtrisaquocrhimegqbuortroktccirdothreeimeslarrquestrPariefurdsharuharvertneqqnEmDDotacrletesepstodownleftuprkercommaydasheasuredanglefrhoicrodastcirdotnusbdulcpdrnplusodelspfpscrtposultimapmapnGgtvLeftarrowrightarrowltvRightarrowVDashdashablacutengpEidosproxturalsbspumpecapronedilongdotupydasheArrarhkrowdotquivsearimxistsfrgEeqqslantssimtrhArrarrparisdvjcylArrEarrdreftarrowrightarrowqqslantsssimtriemidopftinEdotvabcnivabcparallelsltolintrcueeceqrArrarrcwightarrowtriesccueerhortmidparallelimeqmidparqsubepeubEeseteqqcceqpEeseteqqtglildelgrianglelefteqrightequmerospvDashHarrapdashgetinfinlArretrierArrtriesimwArrarhkrownearoSacutestcircydashblacivotsoldeligfcirrgonravethbarmintlarrcirrossinetmacregaicrondnusopfparerplusrarrderoffmigoforslopevscrlasholtildemesasumlvbarparallelsimltcyercntiodmilptenkfrhivmmatoneitchforkvlanckhkvusacirbcirdouemnsimtwomointintpfundrEapcueecapproxcurlyeqeqnapproxeqqsimsimimesnEapsimodfalarlinesurfptosimurelscriuncspqfrintopfprimescruaternionsintesteqotrAarrrrtailBarrHaraceutedicemptyvngdelequorrapbfscfshklpplsimtlwtailionalsbarrbrkracekkeslducaronedililubydcaldharquorshealinepartsctgfishtloorrhardulovightarrowtailharpoondownupleftarrowsharpoonsrightarrowssquigarrowthreetimesngsingdotseqlarrharmmoustachenmidoangrrbrkparflustimespargtpolintrarrsaquocrhqbuorthreeimesriefltriuluharxsacutebquocEaproncueedilircnEapsimpolintsimydotbeeArrarhkrowctmiswartminusnxtfrownharpchcyyortmidparallelyigmafvmdoteqgElEneplusrarrlarrmallsetminusshpeparslidletesoftcylbarpfpadesuitrqcapsupssubeseteqpesetequareffrarrscretmnmiletarftarfraightepsilonphinsubEdotedotmultnEeplusrarrseteqqneqqimubpccapproxcurlyeqeqnapproxeqqsimsimmngp123EdotsubedothsolublarrmultnEeplusseteqqneqqimubpwArrarhkrownwarzligtargetubrkcaronedilydotelrecfrhere4foretasymvickapproxsimnspkapsimornildemesbardntoeapbotcirforksaprimeradeiangledownlefteqqrighteqdoteminusplussbtimepeziumscryhcytrokwixtoheadleftarrowrightarrowuArrHaracuterrbrcyevecircydarrblacharfishtrgraveharlrblklcornerroptrimacrlogonpfparrowdownarrowharpoonleftrightlussihlonuparrowsrcornerropingtriscrtdotilderifuarrmlwanglevArrBarvDashangrtrepsilonkappanothingphiiroptorhosigmaubsetneqqpsetneqqthetariangleleftrightcydasheebareqlliprbartfrltrinsubpopfproprtriscrubnEepnEezigzagwcircedbargeqierpfropfpreathscrxcapircupdtrifrhArrarrilArrarrmapnisodotpflustimerArrarrscrqcupuplustriveewedgeyacuteycircyenfricyopfscrucymlzacutecaronydoteetrftafrhcyigrarropfscrwjnjC(D%D($(D'%$$ED($'$'$%$'%E$/D'$F%'D(D&#,%%&&$%$)%+%%$E$F$'$&$(#'D&$(%$&4%($(E'%&%($&$)%*$%$%$+)()')($:&5-($'($%*&&&/%%&)%@$'$F$%&&#%%)$&$&$&$(%%%&$(%$$%&%$E$2.&0,.(.(&'%.$F%$&&&(%6)&+*),---&*/1---)-.&)*+,).%*,&,*'('2+,+)1&'1,)2&'&*('($F%'#&D%D($(E&%$$&$ED($)$'%1(2$'%E$)$'((&+$&%%$%D&$(%-#&$E$3)2$F%'%+$&#'D$$'($$($(%&%$$&$E$$$F$./'*,***'*-*($F$$#)$'%$$'$%$.$&%/$&%'$.'(#'$'$&D(D'%$$&$%D($$%&&*%($%&('+%/,($'%E%%$&$($'E%#(%$$E$F$F%'$'#'$&$'$(%$$E$F$F#'D$$(%'%%%+%%$(%'%$$2(',&,-'*'0).+)1&'('-,)'&*(*)(*/&/('/),))/&')-&'('-%1','*'''-'($E$$%+$($/+-'-',+-'-%E%/(-$&%$%'$$#&$%$-%*$E$+$F$&$$#'$($(%'%$$5+-.)+0%5)+%($E$)%1%%%$&,'(&4&*''+H'(&*-(-L-J-'-M-(&O*H&/2F2((%*(***G*M*(&W,K&+.H.-&1'/3F3(&O2(.I4('H,(().H.-.H(I.(&(+(+,+(&.$FD($$#(D(D'%$$($ED($'%&%($F$6,($$$FE'D(&&D&$)('+&'.#+$%$E$%$$$+$/%%$$%)+(+-+(%&%(&*-%$F%$C'$E$&$F#(D%$(%%%%'%$(%'%$$$%/+-*0$%$%$3)'-&-,(*(0*.,)2&(((&+(+))*0&0((/*,*)0&().&(($&%-$-$&%$$-#)%%$($($$%'%'%&%$$E$0(,(-(*$'$-$F$&%')/))/(+)1()($F$&$%&&)(%)+(+-+(&(%$%$&(+(&&C($'$'%%$%%$$(%'%$$E$+&%%K&)$'(((,(($F$+$F%'C)%%''$'&&D'%$$($ED($'$*)',&(.%&('$'%E$)*&*,%,%.%&((%(%,%/(-%%'&$'$F$(D&#($&$%$'($$%%'&$'*+'+,+(&-$E$F$F$(#($'$E$F$F#F$$$F$F#'$&$&D($'%$$E$F$F$&#'$($(%$$&$0%%$%$&$FC)$($$%D%$E&E&%$D'$$%DD($)&%%&$'&%E$$%&&&$&(&$%$&$&%&&)%*$*$*$*$*$*$*$&%(%*$&&'$&'$'%E$$%$%'%$%%%%%')%D'$F%$%&(%D(D&$*%&#'$*'*'('&*%%'&&)%$&''$'%$$'$()$%(%&%'%%&$&'$E$('&'%&''''(&('&&/.%&(&&&($($.()(+0'0'0(&%%&'$&%%&$E&G%%$F%$&&%'%&'$'$'$&$'$'$'$'$&%'$'$'$&$'$'$'$'$'$'$&&&%'$'$'$&$'$'$'$'$&(&'&(&%'$'$'$&$'$'$'$'$'$'$$($'E'$F%&%%'$%%'$''$&'%%%'$'$($#)%$&&&(&&'%&&&D%&&%$'&&E'%&%&(%$&D'%(E%'($E$&%&('%$$%&$&$'%'..()%*$*&*'*'&$&(&&&'$'(&$'($)$%&($&$'%'))&%%'&&&%E&&F$'%$'%&$F%%'$&$'$$'$))$%&&%%')$%$&(&&'%&&&%&D%')$&+*'(&((F&&.-(%&%&$*%&$(#'$&$(%'%%%%'$$)%&$(%$$$%(&%%(D%%&%($(%D$''$$&'&*''$%$%(%&%$F&)*&&$&$(&&$(%E%$&%(&&(&'&)%/%*'-'..($*%'&&$F&$%%%'$'%%'$$'%&$)$&%)#(%%D(%'$(%%G$%'%$$&$$$'%D$$E'%$&&$$%)%$%$&&$'%&(&($%%'%($$%%%$'%E$&'%%&%%'&'$$(&'%&&**'%'&&&%(%%)$'%&$&%&%%$%E$D&%%$&%&%,&,#0$%$($(%&&&%D$'$G$&%&%&$&$F%'&$'$$*D(($H$($($($'%($G%($($'%'%($'%&%%&$F#%%$$(%&($%$$($'%$$&$$%$%$&$&(%$&%&&)$*$&D'%$E$$%$$'$&$$%$%$%$$%%%''%$&$'$%&$F$'$&%%'$'$D$%%&%%&%'%(%*'%&&&)((&'&&$K%E#'$(%%%'%'&$'&'$$&$'$()&%'%'$E$*&($'%'%.'-%E%'$F%'%'$(%'C)$$E&%$$&E&$%%DD($$%'&%%'%&$'$'&%''''&%%%%&$$%'%&(&%'%$&&&(''&(&'$&%&%E%%$'D($F%%'$'&'$($'$$$%'$'E%#(%$$E$'$F$F%'$'#(($$(%$$E$($&$&$F$F#(%%%'$'$$%$$&$(%)%'%'%%'$'%%$E&%%'$(%'%'%'%'%'&'%%$&&&$'D$'%&%'($&%'&)$$(%'&%%%%$$&%&($%(&(%%$$%*,''..%'-'-1$,+,-'-%$%$&$&(%$&%&&)$*$&D'%&*'&'()''&'&$(%'%D$$%$$''$($%&$&$$%&%)%'%&$(%')'$%%%''%$&$'$%&$'&%%&%.+-')'-%.,(%&&D&&%(%'&&%$&'&$$&'%$'%)%&($%$%&$(%E%$%%'$'$%%&%($%'D$%%&%%&%'%'%'%(%'&$'$'$$*&'$K%E#(D&%%&$'&%$&&)')')%%'$(%$$'$/$E$%D'%$&&&&F&%&($($)$$&%%$($(%E$$$F%'$$%)%&#F%D&D$,(-%D%D&D$-$(%'$'%'%E%$&D&E&%&'%&(%*$D&%F(D$&&&%'%&(F%%%$$'$$%&%''$(%%F%'%'&E%')$$E$E%$&$'D'H&D%&%$&$$'%&%&$$%$&$%$$&$'%D%&%%%$&*(-&$'D'H&D'$%&%$&%($$&$FE$&%(D(F(%)$)$&%(%)$)$$&'('E'D%(%$&&&D'$(E$'%&(D(D%,%&($$%&&&D&D%*)+%%'$($%&%&%((%%%'D'$'F*%,D&%(E&$'D'$'F*%,D$&E'%%%.0%,(1%$$%$&&&%$(%'%E%'%E&D%(%'&D&D'F%'&G%F$'%''$(%%'#%D(%%$&G$%$$'%'%%%%%'$'$'%D$&E'%$$'%$$&$'%&&'%&%$$'%&%(&$&&$F$&%&%&$$%&%$&%(%F$F$%'%%%(%$$&E'%%D(&&)%D&$'#&F$''&&'$&$$%$(&&&&&$&'$E$%&$%'%&$$%*%$$()$'%%%'''$'&'%($'$G%'&'&$$$*%EE&$$%$%%%&%$&$')'*'%'*(&(&'&%&($%%&%&&%%&(''''&$'%%&%'$F%$$(#F$&$F$($F$-'&%&(%E%#(%%%'$'$&$F&&%&%)%%'$'$'%E&%%'%'$(%'$'%'%'%'%'&'%'$%'&%('$'%&%'($&%'&)$$(%'&%%%%$$&%(%&($%%$&'&'''$%%E$$(%'%D$''$($%$&$$,-'(./%(-,+(.(-(-%%%-$'%&%$$()'$'$'&%%&%&&D&&%($&'%%)$'$(%E%$%%&%($$(%'%%'$'$''$)$$#)$'$$%$%%&&%&%$&&%&%%&%&&%)%&%$$&'$'$$'%''$(%E%%%%'%)'$%%$E&&$'%'&$%)(+E$$'($($%$&&&$'$&$'$&$'$&%&'&'$'$/&&%)%%&%%$&$'D$(%$&$'%%E$()&&$$'(D&%(D%&($(&+%'$($(&+%%$&&($&$$'$F%'%'%'$&'$%0+&&%$%&$&&&$'&&'&%'$&'&'&&)%+$)&,$'%'%($%%')'*'%'*(&(&'&%$%%%$F$F$F$&$&&'&&$'&&'(%&'&'&%'$&'&&)%+$)&,$'%'%($$'%''$(%%'D'#)%$$&$(%'%$$&$($E$(('&%(&($%,(&&&%&&&E&$'E&($)%($%%$&%$&&&&&D'&%%$($'%)+'+'/%+$+(0%&&&$&(&'&%&'%)$F&$%&%'$'%1*-#'$&D(%%$'&&D'%$$'%'%&$(%DD($''$%&$()%&&%&$'E$$'%E$)%,%.,(%&%%'$'&%+$()%&&%&%&$F$'%'%%'$$'E%$)#'$&'$$'$(%+&(&*&&'$'(&$'%&('K/D(J/D&('..($%$'$%&&&%%'%'&$$E$'$G'D$F$'$'$F%G(D&F(D$)#($(&%($%'$E$F$$$$%'$F#'%&%%$'$E$'%&$$$'%&$&$&$'%E&&%'$'%&$F%'$(%&$&$(C)&$$'%$D%$E$&$F$F$&E%#)$(%$$&$(%%$E$&$)$F$F$%%%0@0000H8H40H000047P00P@001000@0B0HP@:H9T8P000LB8d@800@I0<110000QQ8400P10030005940@410020000Q02000@0200000@P0101@8000440400000000808000000000@00000000P`0000000040400@0004<000000000008000030000000000P020T400020@0@00000000000000000000000000P0000000400400000400220080000100000000000000000P000000000000P000000@00402000000000@00000000000000000000040000000000000", "Æ&ÁĂÂА𝔄ÀΑĀ⩓Ą𝔸⁡Å𝒜≔ÃÄ∖⫧⌆Б∵ℬΒ𝔅𝔹˘ℬ≎Ч©Ć⋒ⅅℭČÇĈ∰Ċ¸·ℭΧ⊙⊖⊕⊗∲”’∷⩴≡∯∮ℂ∐∳⨯𝒞⋓≍ⅅ⤑ЂЅЏ‡↡⫤ĎД∇Δ𝔇´˙˝`˜⋄ⅆ𝔻¨⃜≐∯¨⇓⇐⇔⫤⟸⟺⟹⇒⊨⇑⇕∥↓⤓⇵̑⥐⥞↽⥖⥟⇁⥗⊤↧⇓𝒟ĐŊÐÉĚÊЭĖ𝔈È∈Ē◻▫Ę𝔼Ε⩵≂⇌ℰ⩳ΗË∃ⅇФ𝔉◼▪𝔽∀ℱℱЃ>ΓϜĞĢĜГĠ𝔊⋙𝔾≥⋛≧⪢≷⩾≳𝒢≫Ъˇ^Ĥℌℋℍ─ℋĦ≎≏ЕĲЁÍÎИİℑÌℑĪⅈ⇒∬∫⋂⁣⁢Į𝕀ΙℐĨІÏĴЙ𝔍𝕁𝒥ЈЄХЌΚĶК𝔎𝕂𝒦Љ<ĹΛ⟪ℒ↞ĽĻЛ⟨←⇤⇆⌈⟦⥡⇃⥙⌊↔⥎⊣↤⥚⊲⧏⊴⥑⥠↿⥘↼⥒⇐⇔⋚≦≶⪡⩽≲𝔏⋘⇚Ŀ⟵⟷⟶⟸⟺⟹𝕃↙↘ℒ↰Ł≪⤅М ℳ𝔐∓𝕄ℳΜЊŃŇŅН​​​​≫≪\n𝔑⁠\xA0ℕ⫬≢≭∦∉≠≂̸∄≯≱≧̸≫̸≹⩾̸≵≎̸≏̸⋪⧏̸⋬≮≰≸≪̸⩽̸≴⪢̸⪡̸⊀⪯̸⋠∌⋫⧐̸⋭⊏̸⋢⊐̸⋣⊂⃒⊈⊁⪰̸⋡≿̸⊃⃒⊉≁≄≇≉∤𝒩ÑΝŒÓÔОŐ𝔒ÒŌΩΟ𝕆“‘⩔𝒪ØÕ⨷Ö‾⏞⎴⏜∂П𝔓ΦΠ±ℌℙ⪻≺⪯≼≾″∏∷∝𝒫Ψ\"𝔔ℚ𝒬⤐®Ŕ⟫↠⤖ŘŖРℜ∋⇋⥯ℜΡ⟩→⇥⇄⌉⟧⥝⇂⥕⌋⊢↦⥛⊳⧐⊵⥏⥜↾⥔⇀⥓⇒ℝ⥰⇛ℛ↱⧴ЩШЬŚ⪼ŠŞŜС𝔖↓←→↑Σ∘𝕊√□⊓⊏⊑⊐⊒⊔𝒮⋆⋐⋐⊆≻⪰≽≿∋∑⋑⊃⊇⋑Þ™ЋЦ	ΤŤŢТ𝔗∴Θ   ∼≃≅≈𝕋⃛𝒯ŦÚ↟⥉ЎŬÛУŰ𝔘ÙŪ_⏟⎵⏝⋃⊎Ų𝕌↑⤒⇅↕⥮⊥↥⇑⇕↖↗ϒΥŮ𝒰ŨÜ⊫⫫В⊩⫦⋁‖‖∣|❘≀ 𝔙𝕍𝒱⊪Ŵ⋀𝔚𝕎𝒲𝔛Ξ𝕏𝒳ЯЇЮÝŶЫ𝔜𝕐𝒴ŸЖŹŽЗŻ​Ζℨℤ𝒵áă∾∾̳∿â´аæ⁡𝔞àℵℵαā⨿&∧⩕⩜⩘⩚∠⦤∠∡⦨⦩⦪⦫⦬⦭⦮⦯∟⊾⦝∢Å⍼ą𝕒≈⩰⩯≊≋'≈≊å𝒶*≈≍ãä∳⨑⫭≌϶‵∽⋍⊽⌅⌅⎵⎶≌б„∵∵⦰϶ℬβℶ≬𝔟⋂◯⋃⨀⨁⨂⨆★▽△⨄⋁⋀⤍⧫▪▴▾◂▸␣▒░▓█=⃥≡⃥⌐𝕓⊥⊥⋈╗╔╖╓═╦╩╤╧╝╚╜╙║╬╣╠╫╢╟⧉╕╒┐┌─╥╨┬┴⊟⊞⊠╛╘┘└│╪╡╞┼┤├‵˘¦𝒷⁏∽⋍\\⧅⟈••≎⪮≏≏ć∩⩄⩉⩋⩇⩀∩︀⁁ˇ⩍čçĉ⩌⩐ċ¸⦲¢·𝔠ч✓✓χ○⧃ˆ≗↺↻®Ⓢ⊛⊚⊝≗⨐⫯⧂♣♣:≔≔,@∁∘∁ℂ≅⩭∮𝕔∐©℗↵✗𝒸⫏⫑⫐⫒⋯⤸⤵⋞⋟↶⤽∪⩈⩆⩊⊍⩅∪︀↷⤼⋞⋟⋎⋏¤↶↷⋎⋏∲∱⌭⇓⥥†ℸ↓‐⊣⤏˝ďдⅆ‡⇊⩷°δ⦱⥿𝔡⇃⇂⋄⋄♦♦¨ϝ⋲÷÷⋇⋇ђ⌞⌍$𝕕˙≐≑∸∔⊡⌆↓⇊⇃⇂⤐⌟⌌𝒹ѕ⧶đ⋱▿▾⇵⥯⦦џ⟿⩷≑é⩮ě≖ê≕эėⅇ≒𝔢⪚è⪖⪘⪙⏧ℓ⪕⪗ē∅∅∅   ŋ ę𝕖⋕⧣⩱εεϵ≖≕≂⪖⪕=≟≡⩸⧥≓⥱ℯ≐≂ηðë€!∃ℰⅇ≒ф♀ﬃﬀﬄ𝔣ﬁfj♭ﬂ▱ƒ𝕗∀⋔⫙⨍½⅓¼⅕⅙⅛⅔⅖¾⅗⅜⅘⅚⅝⅞⁄⌢𝒻≧⪌ǵγϝ⪆ğĝгġ≥⋛≥≧⩾⩾⪩⪀⪂⪄⋛︀⪔𝔤≫⋙ℷѓ≷⪒⪥⪤≩⪊⪊⪈⪈≩⋧𝕘`ℊ≳⪎⪐>⪧⩺⋗⦕⩼⪆⥸⋗⋛⪌≷≳≩︀≩︀⇔ ½ℋъ↔⥈↭ℏĥ♥♥…⊹𝔥⤥⤦⇿∻↩↪𝕙―𝒽ℏħ⁃‐í⁣îие¡⇔𝔦ìⅈ⨌∭⧜℩ĳīℑℐℑı⊷Ƶ∈℅∞⧝ı∫⊺ℤ⊺⨗⨼ёį𝕚ι⨼¿𝒾∈⋹⋵⋴⋳∈⁢ĩіïĵй𝔧ȷ𝕛𝒿јєκϰķк𝔨ĸхќ𝕜𝓀⇚⇐⤛⤎≦⪋⥢ĺ⦴ℒλ⟨⦑⟨⪅«←⇤⤟⤝↩↫⤹⥳↢⪫⤙⪭⪭︀⤌❲{[⦋⦏⦍ľļ⌈{л⤶“„⥧⥋↲≤←↢↽↼⇇↔⇆⇋↭⋋⋚≤≦⩽⩽⪨⩿⪁⪃⋚︀⪓⪅⋖⋚⪋≶≲⥼⌊𝔩≶⪑↽↼⥪▄љ≪⇇⌞⥫◺ŀ⎰⎰≨⪉⪉⪇⪇≨⋦⟬⇽⟦⟵⟷⟼⟶↫↬⦅𝕝⨭⨴∗_◊◊⧫(⦓⇆⌟⇋⥭‎⊿‹𝓁↰≲⪍⪏[‘‚ł<⪦⩹⋖⋋⋉⥶⩻⦖◃⊴◂⥊⥦≨︀≨︀∺¯♂✠✠↦↦↧↤↥▮⨩м—∡𝔪℧µ∣*⫰·−⊟∸⨪⫛…∓⊧𝕞∓𝓂∾μ⊸⊸⋙̸≫⃒≫̸⇍⇎⋘̸≪⃒≪̸⇏⊯⊮∇ń∠⃒≉⩰̸≋̸ŉ≉♮♮ℕ\xA0≎̸≏̸⩃ňņ≇⩭̸⩂н–≠⇗⤤↗↗≐̸≢⤨≂̸∄∄𝔫≧̸≱≱≧̸⩾̸⩾̸≵≯≯⇎↮⫲∋⋼⋺∋њ⇍≦̸↚‥≰↚↮≰≦̸⩽̸⩽̸≮≴≮⋪⋬∤𝕟¬∉⋹̸⋵̸∉⋷⋶∌∌⋾⋽∦∦⫽⃥∂̸⨔⊀⋠⪯̸⊀⪯̸⇏↛⤳̸↝̸↛⋫⋭⊁⋡⪰̸𝓃∤∦≁≄≄∤∦⋢⋣⊄⫅̸⊈⊂⃒⊈⫅̸⊁⪰̸⊅⫆̸⊉⊃⃒⊉⫆̸≹ñ≸⋪⋬⋫⋭ν#№ ⊭⤄≍⃒⊬≥⃒>⃒⧞⤂≤⃒<⃒⊴⃒⤃⊵⃒∼⃒⇖⤣↖↖⤧Ⓢó⊛⊚ôо⊝ő⨸⊙⦼œ⦿𝔬˛ò⧁⦵Ω∮↺⦾⦻‾⧀ōωο⦶⊖𝕠⦷⦹⊕∨↻⩝ℴℴªº⊶⩖⩗⩛ℴø⊘õ⊗⨶ö⌽∥¶∥⫳⫽∂п%.‰⊥‱𝔭φϕℳ☎π⋔ϖℏℎℏ+⨣⊞⨢∔⨥⩲±⨦⨧±⨕𝕡£≺⪳⪷≼⪯≺⪷≼⪯⪹⪵⋨≾′ℙ⪵⪹⋨∏⌮⌒⌓∝∝≾⊰𝓅ψ 𝔮⨌𝕢⁗𝓆ℍ⨖?≟\"⇛⇒⤜⤏⥤∽̱ŕ√⦳⟩⦒⦥⟩»→⥵⇥⤠⤳⤞↪↬⥅⥴↣↝⤚∶ℚ⤍❳}]⦌⦎⦐řŗ⌉}р⤷⥩””↳ℜℛℜℝ▭®⥽⌋𝔯⇁⇀⥬ρϱ→↣⇁⇀⇄⇌⇉↝⋌˚≓⇄⇌‏⎱⎱⫮⟭⇾⟧⦆𝕣⨮⨵)⦔⨒⇉›𝓇↱]’’⋌⋊▹⊵▸⧎⥨℞ś‚≻⪴⪸š≽⪰şŝ⪶⪺⋩⨓≿с⋅⊡⩦⇘⤥↘↘§;⤩∖∖✶𝔰⌢♯щш∣∥­σςς∼⩪≃≃⪞⪠⪝⪟≆⨤⥲←∖⨳⧤∣⌣⪪⪬⪬︀ь/⧄⌿𝕤♠♠∥⊓⊓︀⊔⊔︀⊏⊑⊏⊑⊐⊒⊐⊒□□▪▪→𝓈∖⌣⋆☆★ϵϕ¯⊂⫅⪽⊆⫃⫁⫋⊊⪿⥹⊂⊆⫅⊊⫋⫇⫕⫓≻⪸≽⪰⪺⪶⋩≿∑♪⊃¹²³⫆⪾⫘⊇⫄⟉⫗⥻⫂⫌⊋⫀⊃⊇⫆⊋⫌⫈⫔⫖⇙⤦↙↙⤪ß⌖τ⎴ťţт⃛⌕𝔱∴∴θϑϑ≈∼ ≈∼þ˜×⊠⨱⨰∭⤨⊤⌶⫱𝕥⫚⤩‴™▵▿◃⊴≜▹⊵◬≜⨺⨹⧍⨻⏢𝓉цћŧ≬↞↠⇑⥣ú↑ўŭûу⇅ű⥮⥾𝔲ù↿↾▀⌜⌜⌏◸ū¨ų𝕦↑↕↿↾⊎υϒυ⇈⌝⌝⌎ů◹𝓊⋰ũ▵▴⇈ü⦧⇕⫨⫩⊨⦜ϵϰ∅ϕϖ∝↕ϱς⊊︀⫋︀⊋︀⫌︀ϑ⊲⊳в⊢∨⊻≚⋮||𝔳⊲⊂⃒⊃⃒𝕧∝⊳𝓋⫋︀⊊︀⫌︀⊋︀⦚ŵ⩟∧≙℘𝔴𝕨℘≀≀𝓌⋂◯⋃▽𝔵⟺⟷ξ⟸⟵⟼⋻⨀𝕩⨁⨂⟹⟶𝓍⨆⨄△⋁⋀ýяŷы¥𝔶ї𝕪𝓎юÿźžзżℨζ𝔷ж⇝𝕫𝓏‍‌"];
	/** Multiplier deriving the first candidate bucket from a key. */
	var BUCKET_HASH_1 = 0x9e3779b1;
	/** Multiplier deriving the second candidate bucket from a key. */
	var BUCKET_HASH_2 = 0x85ebca6b;
	/** Size of the (c0,c1) class table (10-bit index). */
	var PAIR_TABLE_SIZE = 1024;
	/**
	* Map an alphanumeric char code to 6 bits (1..62); 0 = not alphanumeric.
	* Used for the key's last-character field.
	*/
	var CHAR_REMAP = (() => {
		const remap = /* @__PURE__ */ new Uint8Array(128);
		for (let code = 48; code <= 57; code++) remap[code] = code - 47;
		for (let code = 65; code <= 90; code++) remap[code] = code - 54;
		for (let code = 97; code <= 122; code++) remap[code] = code - 60;
		return remap;
	})();
	/**
	* The exact 32-bit key for a name occurring at `nameStart` with `length`
	* chars. Covers the first two and last two characters plus the length;
	* middle characters are verified separately against the names blob.
	*
	* The hot decoder inlines this computation; tests assert both stay in sync
	* by looking every entity up through the public API.
	* @param text Text containing the name.
	* @param nameStart Index of the name's first character.
	* @param length Length of the name.
	*/
	function exactKey(text, nameStart, length) {
		return text.charCodeAt(nameStart) << 25 | text.charCodeAt(nameStart + 1) << 18 | text.charCodeAt(nameStart + length - 2) << 11 | CHAR_REMAP[text.charCodeAt(nameStart + length - 1)] << 5 | length;
	}
	/**
	* The 10-bit (c0,c1) class index used by the probe front end. The function
	* was chosen by exhaustive search over load-free mixers for minimal
	* candidate-set collisions on the real entity set.
	* @param c0 First char code of the candidate name.
	* @param c1 Second char code.
	*/
	function pairIndex(c0, c1) {
		return (c0 * 3 << 3 ^ c1) & 1023;
	}
	/**
	* First candidate bucket for a key in a table of `buckets` buckets.
	* @param key Exact key.
	* @param buckets Bucket count.
	*/
	function bucketOne(key, buckets) {
		return (Math.imul(key, BUCKET_HASH_1) >>> 16) * buckets >>> 16;
	}
	/**
	* Second candidate bucket for a key.
	* @param key Exact key.
	* @param buckets Bucket count.
	*/
	function bucketTwo(key, buckets) {
		return (Math.imul(key, BUCKET_HASH_2) >>> 16) * buckets >>> 16;
	}
	/**
	* Build the lookup structures from a serialized dataset.
	* @param packed Serialized decode data, see `decode-data-format.ts`.
	*/
	function initDecodeData(packed) {
		const [data, values] = packed;
		const nameCount = data.charCodeAt(0) - 48 << 6 | data.charCodeAt(1) - 48;
		const suffixesLength = data.charCodeAt(2) - 48 << 6 | data.charCodeAt(3) - 48;
		const buckets = data.charCodeAt(4) - 48 << 6 | data.charCodeAt(5) - 48;
		const metaStart = 6 + suffixesLength;
		const choicesStart = metaStart + 2 * nameCount;
		const slotCount = 2 * buckets;
		const keys = new Int32Array(slotCount);
		const slotMidOff = new Uint16Array(slotCount);
		const slotValue = new Uint16Array(slotCount);
		const lengthBits = new Uint32Array(PAIR_TABLE_SIZE);
		const middleOffsets = /* @__PURE__ */ new Map();
		const middles = [];
		let name = "";
		let suffixOffset = 6;
		let valueOffset = 0;
		for (let index = 0; index < nameCount; index++) {
			const meta0 = data.charCodeAt(metaStart + 2 * index) - 35;
			const meta1 = data.charCodeAt(metaStart + 2 * index + 1) - 35;
			const prefixLength = meta0 & 31;
			const length = prefixLength + (meta1 & 31);
			const valueLength = (meta1 >> 5) + 1;
			name = name.slice(0, prefixLength) + data.slice(suffixOffset, suffixOffset + length - prefixLength);
			suffixOffset += length - prefixLength;
			const key = exactKey(name, 0, length);
			let slot = 2 * ((data.charCodeAt(choicesStart + Math.floor(index / 6)) - 48 & 1 << index % 6) === 0 ? bucketOne : bucketTwo)(key, buckets);
			if (keys[slot] !== 0) slot += 1;
			keys[slot] = key;
			if (length > 4) {
				const middle = name.slice(2, length - 2);
				const existing = middleOffsets.get(middle);
				if (existing === void 0) {
					middleOffsets.set(middle, middles.length);
					slotMidOff[slot] = middles.length;
					for (let middleIndex = 0; middleIndex < middle.length; middleIndex += 2) middles.push(middle.charCodeAt(middleIndex) | middle.charCodeAt(middleIndex + 1) << 16);
				} else slotMidOff[slot] = existing;
			}
			const pair = pairIndex(name.charCodeAt(0), name.charCodeAt(1));
			lengthBits[pair] |= length <= 16 ? 1 << length - 2 : 32768;
			if ((meta0 & 32) !== 0) lengthBits[pair] |= 1 << length - 2 + 16;
			slotValue[slot] = valueOffset << 2 | valueLength - 1 | (meta0 & 32) >> 4;
			valueOffset += valueLength;
		}
		return {
			keys,
			buckets,
			slotMidOff,
			slotValue,
			values,
			lengthBits,
			middles: new Uint32Array(middles)
		};
	}
	// node_modules/dom-serializer/node_modules/entities/dist/decode.js
	var CHAR_AMP = 38;
	var CHAR_NUM = 35;
	var CHAR_SEMI = 59;
	var CHAR_EQUALS = 61;
	var CHAR_ZERO = 48;
	var CHAR_LOWER_A = 97;
	var CHAR_LOWER_X = 120;
	var CHAR_UPPER_A = 65;
	/** Bit that needs to be set to convert an upper case ASCII character to lower case */
	var TO_LOWER_BIT = 32;
	/**
	* Unsigned subtraction trick: (code - lo) >>> 0 wraps negatives to large
	* values, so a single `<=` covers the entire [lo..hi] range check.
	* @param code Code point to check.
	*/
	function isNumber(code) {
		return code - CHAR_ZERO >>> 0 <= 9;
	}
	function isAlphaNumeric(code) {
		return isNumber(code) || (code | TO_LOWER_BIT) - CHAR_LOWER_A >>> 0 <= 25;
	}
	/**
	* Checks if the given character is a valid end character for an entity in an attribute.
	*
	* Attribute values that aren't terminated properly aren't parsed, and shouldn't lead to a parser error.
	* See the example in https://html.spec.whatwg.org/multipage/parsing.html#named-character-reference-state
	* @param code Code point to check.
	*/
	function isEntityInAttributeInvalidEnd(code) {
		return code === CHAR_EQUALS || isAlphaNumeric(code);
	}
	/**
	* Decoding mode for named entities.
	*/
	var DecodingMode;
	(function(DecodingMode) {
		/** Entities in text nodes that can end with any character. */
		DecodingMode[DecodingMode["Legacy"] = 0] = "Legacy";
		/** Only allow entities terminated with a semicolon. */
		DecodingMode[DecodingMode["Strict"] = 1] = "Strict";
		/** Entities in attributes have limitations on ending characters. */
		DecodingMode[DecodingMode["Attribute"] = 2] = "Attribute";
	})(DecodingMode || (DecodingMode = {}));
	/** Decode data for HTML entities. */
	var htmlDecode = /* #__PURE__ */ initDecodeData(htmlDecodeData);
	var htmlKeys = /* #__PURE__ */ (() => htmlDecode.keys)();
	var htmlBuckets = /* #__PURE__ */ (() => htmlDecode.buckets)();
	var htmlSlotMidOff = /* #__PURE__ */ (() => htmlDecode.slotMidOff)();
	var htmlLengthBits = /* #__PURE__ */ (() => htmlDecode.lengthBits)();
	var htmlMiddles = /* #__PURE__ */ (() => htmlDecode.middles)();
	/** Hoisted for the specialized HTML cores; see `emitHtmlValue`. */
	var htmlSlotValue = /* #__PURE__ */ (() => htmlDecode.slotValue)();
	var htmlValues = /* #__PURE__ */ (() => htmlDecode.values)();
	/**
	* The replacement string for a packed `slotValue` entry. Most values need
	* just one UTF-16 code unit.
	* @param packed Replacement offset, legacy flag, and length from `htmlSlotValue`.
	*/
	function emitHtmlValue(packed) {
		const off = packed >> 2;
		return (packed & 1) === 0 ? htmlValues.charAt(off) : htmlValues.slice(off, off + (packed & 1) + 1);
	}
	/**
	* Find the slot matching `text[start..start+length)`, or -1. A match proves
	* every character of the span (exact key + middle comparison).
	* @param text Input text.
	* @param start Start of the span in `text`.
	* @param length Length of the span.
	*/
	function findSlotHtml(text, start, length) {
		const c0 = text.charCodeAt(start);
		const c1 = text.charCodeAt(start + 1);
		const c2 = text.charCodeAt(start + length - 2);
		const c3 = text.charCodeAt(start + length - 1);
		if ((c0 | c1 | c2 | c3) > 127) return -1;
		const key = c0 << 25 | c1 << 18 | c2 << 11 | CHAR_REMAP[c3] << 5 | length;
		let slot = 2 * ((Math.imul(key, BUCKET_HASH_1) >>> 16) * htmlBuckets >>> 16);
		for (let attempt = 0;; attempt++) {
			if (htmlKeys[slot] === key && (length <= 4 || isMidMatchHtml(slot, text, start, length))) return slot;
			if (htmlKeys[slot + 1] === key && (length <= 4 || isMidMatchHtml(slot + 1, text, start, length))) return slot + 1;
			if (attempt === 1) return -1;
			slot = 2 * ((Math.imul(key, BUCKET_HASH_2) >>> 16) * htmlBuckets >>> 16);
		}
	}
	/**
	* Compare the middle characters (positions 2..length-3) of the candidate at
	* `slot` against the input. The key already proves the outer characters and
	* the length. Names of length at most four are accepted by the caller.
	* @param slot Slot of the candidate.
	* @param text Input text.
	* @param start Start of the span in `text`.
	* @param length Length of the span.
	*/
	function isMidMatchHtml(slot, text, start, length) {
		let wordIndex = htmlSlotMidOff[slot];
		let index = start + 2;
		const end = start + length - 2;
		while (index + 1 < end) {
			if ((text.charCodeAt(index) | text.charCodeAt(index + 1) << 16) !== htmlMiddles[wordIndex++]) return false;
			index += 2;
		}
		return index === end || text.charCodeAt(index) === (htmlMiddles[wordIndex] & 65535);
	}
	/**
	* `parseNumericEntity` packs its two results into one integer:
	* `(consumed << CONSUMED_SHIFT) | codePoint`. The code point occupies the low
	* 21 bits (max 0x110000, clamped before packing); `consumed` takes the upper
	* 11 bits and is read back with `>>> CONSUMED_SHIFT`, so the sign bit set by a
	* large `consumed` is harmless. The maximum consumed field is reserved for
	* long references, whose full length is stored in `longNumericConsumed`.
	* A zero return means "no numeric entity".
	*/
	var NUMERIC_CONSUMED_SHIFT = 21;
	var NUMERIC_CODE_POINT_MASK = 2097151;
	var NUMERIC_CONSUMED_OVERFLOW = 2047;
	/** Full length, including `&`, when the packed consumed field overflows. */
	var longNumericConsumed = 0;
	/**
	* Recover the consumed count before the next numeric parse can overwrite
	* `longNumericConsumed`. This avoids allocating a tuple for each reference.
	* @param packed Packed result of `parseNumericEntity`.
	*/
	function unpackConsumed(packed) {
		const consumed = packed >>> NUMERIC_CONSUMED_SHIFT;
		return consumed === NUMERIC_CONSUMED_OVERFLOW ? longNumericConsumed : consumed;
	}
	/** ASCII digit values; 0xff marks characters outside the hexadecimal range. */
	var numericDigits = /* #__PURE__ */ (() => {
		const digits = (/* @__PURE__ */ new Uint8Array(128)).fill(255);
		for (let digit = 0; digit < 10; digit++) digits[CHAR_ZERO + digit] = digit;
		for (let digit = 0; digit < 6; digit++) {
			digits[CHAR_UPPER_A + digit] = digit + 10;
			digits[CHAR_LOWER_A + digit] = digit + 10;
		}
		return digits;
	})();
	/**
	* Parse a numeric entity starting right after the `#`. In legacy mode the
	* terminating semicolon is optional. Returns the number of characters
	* consumed (counting the `&` and `#`) packed with the code point (see
	* the packing constants above), or 0 if there is no valid numeric entity at this
	* position.
	* @param input Input string.
	* @param offset Index right after the `#`.
	* @param isStrict Whether a terminating semicolon is required.
	*/
	function parseNumericEntity(input, offset, isStrict) {
		const inputLength = input.length;
		let index = offset;
		let codePoint = 0;
		let digitsStart;
		if ((input.charCodeAt(index) | TO_LOWER_BIT) === CHAR_LOWER_X) {
			index += 1;
			digitsStart = index;
			while (index < inputLength) {
				const char = input.charCodeAt(index);
				if (char >= 128) break;
				const digit = numericDigits[char];
				if (digit <= 15) {
					codePoint = codePoint * 16 + digit;
					index++;
				} else break;
			}
		} else {
			digitsStart = index;
			while (index < inputLength) {
				const char = input.charCodeAt(index);
				if (char >= 128) break;
				const digit = numericDigits[char];
				if (digit <= 9) {
					codePoint = codePoint * 10 + digit;
					index++;
				} else break;
			}
		}
		if (index === digitsStart) return 0;
		if (codePoint > 1114111) codePoint = 1114112;
		let consumed = index - offset + 2;
		if (index < inputLength && input.charCodeAt(index) === CHAR_SEMI) consumed += 1;
		else if (isStrict) return 0;
		if (consumed >= NUMERIC_CONSUMED_OVERFLOW) {
			longNumericConsumed = consumed;
			consumed = NUMERIC_CONSUMED_OVERFLOW;
		}
		return consumed << NUMERIC_CONSUMED_SHIFT | codePoint;
	}
	/**
	* Find the longest legacy (semicolon-less) match for the name starting at
	* `start`, using the per-class legacy length bits. Returns
	* `slot << 3 | matchLength`, or -1 if there is no match. Only called after
	* the exact probes failed (the miss path).
	* @param input Input text.
	* @param start Start of the name.
	* @param maxLength Number of available run characters.
	*/
	function findLegacySlot(input, start, maxLength) {
		let legacy = htmlLengthBits[pairIndex(input.charCodeAt(start), input.charCodeAt(start + 1))] >>> 16 & 31;
		while (legacy !== 0) {
			const top = 31 - Math.clz32(legacy);
			legacy ^= 1 << top;
			if (top + 2 > maxLength) continue;
			const slot = findSlotHtml(input, start, top + 2);
			if (slot >= 0 && (htmlSlotValue[slot] & 2) !== 0) return slot << 3 | top + 2;
		}
		return -1;
	}
	/**
	* Match a class containing long names without probing all its shorter lengths.
	* The 32-character window bounds the scan even for invalid or unterminated runs.
	* Returns `(slot << 6) | consumed`, excluding the `&`, or -1 on a miss.
	* @param input Input containing the candidate name.
	* @param start Start of the name.
	* @param mode Decoding mode, including the rules for legacy matches.
	*/
	function findLongClassMatch(input, start, mode) {
		const length = input.slice(start, start + 32).indexOf(";");
		if (length - 2 >>> 0 <= 29) {
			const slot = findSlotHtml(input, start, length);
			if (slot >= 0) return slot << 6 | length + 1;
		}
		if (mode !== DecodingMode.Strict) {
			const packed = findLegacySlot(input, start, Math.min(31, input.length - start));
			if (packed >= 0) {
				const length = packed & 7;
				if (mode !== DecodingMode.Attribute || start + length >= input.length || !isEntityInAttributeInvalidEnd(input.charCodeAt(start + length))) return packed >> 3 << 6 | length;
			}
		}
		return -1;
	}
	/**
	* The next `&` to resume from after emitting a replacement, given the index
	* just past it. A leaf the decoders call after every emit: the common
	* adjacent-entity case (`&amp;&lt;`) skips the `indexOf` C++ call.
	* @param input Input text.
	* @param last Index just past the entity that was emitted.
	*/
	function nextOffset(input, last) {
		if (last >= input.length) return -1;
		return input.charCodeAt(last) === CHAR_AMP ? last : input.indexOf("&", last);
	}
	/**
	* Synchronous HTML decoder, shared by all three decoding modes.
	* @param input String to decode.
	* @param mode Decoding mode for named entities.
	*/
	function decodeHtmlText(input, mode) {
		const isLegacyAllowed = mode !== DecodingMode.Strict;
		let offset = input.indexOf("&");
		if (offset < 0) return input;
		const inputLength = input.length;
		let result = "";
		let last = 0;
		do {
			const start = offset + 1;
			if (start + 1 >= inputLength) break;
			const c0 = input.charCodeAt(start);
			if (c0 === CHAR_AMP) {
				offset = start;
				continue;
			}
			if (c0 === CHAR_NUM) {
				const packed = parseNumericEntity(input, start + 1, !isLegacyAllowed);
				const consumed = unpackConsumed(packed);
				if (consumed === 0) offset = input.indexOf("&", start);
				else {
					if (last !== offset) result += input.slice(last, offset);
					result += codePointToString(packed & NUMERIC_CODE_POINT_MASK);
					last = offset + consumed;
					offset = nextOffset(input, last);
				}
				continue;
			}
			const bits = htmlLengthBits[pairIndex(c0, input.charCodeAt(start + 1))];
			if ((bits & 32768) !== 0) {
				const packed = findLongClassMatch(input, start, mode);
				if (packed >= 0) {
					if (last !== offset) result += input.slice(last, offset);
					result += emitHtmlValue(htmlSlotValue[packed >> 6]);
					last = start + (packed & 63);
					offset = nextOffset(input, last);
				} else offset = input.indexOf("&", start);
				continue;
			}
			let probed = bits & 32767;
			let matched = -1;
			while (probed !== 0) {
				const low = probed & -probed;
				probed ^= low;
				const length = 33 - Math.clz32(low);
				const end = start + length;
				if (end > inputLength) break;
				const isTerminated = end < inputLength && input.charCodeAt(end) === CHAR_SEMI;
				if (!(isTerminated || isLegacyAllowed && (bits >>> length + 14 & 1) !== 0)) continue;
				const slot = findSlotHtml(input, start, length);
				if (slot < 0) continue;
				if (isTerminated) {
					matched = slot << 6 | 32 | length + 1;
					break;
				}
				if ((htmlSlotValue[slot] & 2) !== 0) matched = slot << 6 | length;
			}
			if (matched >= 0) {
				const length = matched & 31;
				if ((matched & 32) !== 0 || mode !== DecodingMode.Attribute || start + length >= inputLength || !isEntityInAttributeInvalidEnd(input.charCodeAt(start + length))) {
					if (last !== offset) result += input.slice(last, offset);
					result += emitHtmlValue(htmlSlotValue[matched >> 6]);
					last = start + length;
					offset = nextOffset(input, last);
					continue;
				}
			}
			offset = input.indexOf("&", start + 1);
		} while (offset >= 0);
		return result + input.slice(last);
	}
	/**
	* Decodes an HTML string in an attribute.
	* @param htmlAttribute The string to decode.
	* @returns The decoded string.
	*/
	function decodeHTMLAttribute(htmlAttribute) {
		return decodeHtmlText(htmlAttribute, DecodingMode.Attribute);
	}
	// node_modules/dom-serializer/node_modules/entities/dist/escape.js
	/**
	* Get the named reference for an XML special character or U+00A0.
	* @param char Code unit matched by one of the escape regexes.
	*/
	function getEscape(char) {
		return char === 34 ? "&quot;" : char === 38 ? "&amp;" : char === 39 ? "&apos;" : char === 60 ? "&lt;" : char === 62 ? "&gt;" : "&nbsp;";
	}
	/**
	* Matches exactly the characters `encodeXML` escapes: the five XML special
	* characters plus every non-ASCII code unit (lone surrogates included — no
	* `u` flag). Kept in sync with `XML_BITSET_VALUE`.
	*
	* Shared with `encodeNonAsciiHTML` in `encode.ts`. Because the regex is
	* stateful (`g` flag), every call site must set `lastIndex` before use.
	*/
	var xmlEncodeRegex = /["&'<>\u0080-\uFFFF]/g;
	/**
	* Whether `code` (a UTF-16 code unit) is escaped by {@link encodeXML}: a
	* non-ASCII unit, or one of the five XML specials flagged in
	* `XML_BITSET_VALUE` (which is only meaningful for code units 32-63).
	* @param code Code unit to test.
	*/
	function isXmlEscapable(code) {
		return code >= 128 || code >= 32 && code < 64 && (0x500000c4 >>> code & 1) === 1;
	}
	/**
	* Encodes all non-ASCII characters, as well as characters not valid in XML
	* documents using XML entities.
	*
	* If a character has no equivalent entity, a numeric decimal reference
	* (eg. `&#252;`) will be used.
	* @param input Input string to encode.
	*/
	function encodeXML(input) {
		const { length } = input;
		let out;
		let last = 0;
		let index = 0;
		while (index < length) {
			const char = input.charCodeAt(index);
			if (!isXmlEscapable(char)) {
				const bound = Math.min(index + 32, length);
				let next = index + 1;
				while (next < bound && !isXmlEscapable(input.charCodeAt(next))) next++;
				if (next < bound) {
					index = next;
					continue;
				}
				if (next >= length) break;
				xmlEncodeRegex.lastIndex = next;
				if (!xmlEncodeRegex.test(input)) break;
				index = xmlEncodeRegex.lastIndex - 1;
				continue;
			}
			if (out === void 0) out = input.substring(0, index);
			else if (last !== index) out += input.substring(last, index);
			if (char < 64) {
				out += getEscape(char);
				last = index += 1;
				continue;
			}
			const cp = input.codePointAt(index);
			out += `&#${cp};`;
			if (cp !== char) index++;
			last = index += 1;
		}
		if (out === void 0) return input;
		if (last < length) out += input.substr(last);
		return out;
	}
	/**
	* Escape `data` using `re`, mapping each matched character to its entity.
	* Every match is one UTF-16 code unit, so its index is `lastIndex - 1`.
	* @param re Global regex matching exactly the characters to escape
	*   (`"`, `&`, `'`, `<`, `>`, `\u00A0` at most).
	* @param data String to escape.
	*/
	function escapeWithRegex(re, data) {
		re.lastIndex = 0;
		if (!re.test(data)) return data;
		let out = "";
		let last = 0;
		do {
			const index = re.lastIndex - 1;
			if (last !== index) out += data.substring(last, index);
			const char = data.charCodeAt(index);
			out += getEscape(char);
			last = index + 1;
		} while (re.test(data));
		return out + data.substring(last);
	}
	var attributeEscapeRegex = /["&<>\u{A0}]/gu;
	/**
	* Encodes all characters that have to be escaped in HTML attributes,
	* following {@link https://html.spec.whatwg.org/multipage/parsing.html#escapingString}.
	* @param data String to escape.
	*/
	function escapeAttribute(data) {
		return escapeWithRegex(attributeEscapeRegex, data);
	}
	var textEscapeRegex = /[&<>\u{A0}]/gu;
	/**
	* Encodes all characters that have to be escaped in HTML text,
	* following {@link https://html.spec.whatwg.org/multipage/parsing.html#escapingString}.
	* @param data String to escape.
	*/
	function escapeText(data) {
		return escapeWithRegex(textEscapeRegex, data);
	}
	// node_modules/dom-serializer/dist/foreign-names.js
	/**
	* Mixed-case SVG and MathML element names recognized in foreign content.
	* @see https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-inforeign
	*/
	var elementNames = new Map("altGlyph altGlyphDef altGlyphItem animateColor animateMotion animateTransform clipPath feBlend feColorMatrix feComponentTransfer feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence foreignObject glyphRef linearGradient radialGradient textPath".split(" ").map((name) => [name.toLowerCase(), name]));
	/**
	* Mixed-case SVG and MathML attribute names recognized in foreign content.
	* @see https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-inforeign
	*/
	var attributeNames = new Map("definitionURL attributeName attributeType baseFrequency baseProfile calcMode clipPathUnits diffuseConstant edgeMode filterUnits glyphRef gradientTransform gradientUnits kernelMatrix kernelUnitLength keyPoints keySplines keyTimes lengthAdjust limitingConeAngle markerHeight markerUnits markerWidth maskContentUnits maskUnits numOctaves pathLength patternContentUnits patternTransform patternUnits pointsAtX pointsAtY pointsAtZ preserveAlpha preserveAspectRatio primitiveUnits refX refY repeatCount repeatDur requiredExtensions requiredFeatures specularConstant specularExponent spreadMethod startOffset stdDeviation stitchTiles surfaceScale systemLanguage tableValues targetX targetY textLength viewBox viewTarget xChannelSelector yChannelSelector zoomAndPan".split(" ").map((name) => [name.toLowerCase(), name]));
	// node_modules/dom-serializer/dist/index.js
	/** Elements whose text content is never entity-encoded. */
	var unencodedElements = new Set("style script xmp iframe noembed noframes plaintext".split(" "));
	/** HTML void elements — they cannot have children. */
	var voidElements = new Set("area base basefont br col command embed frame hr img input isindex keygen link meta param source track wbr".split(" "));
	/** Elements that switch the parser into foreign (XML-like) mode. */
	var foreignElements = /* @__PURE__ */ new Set(["svg", "math"]);
	/**
	* Foreign-mode integration points: children of these elements are parsed
	* as HTML again, not as foreign content. Used as one set when the
	* `xmlMode: "foreign"` option leaves the namespace unknown.
	*/
	var foreignModeIntegrationPoints = new Set("mi mo mn ms mtext annotation-xml foreignObject desc title".split(" "));
	/** MathML integration points; `annotation-xml` depends on its `encoding`. */
	var mathIntegrationPoints = /* @__PURE__ */ new Set([
		"mi",
		"mo",
		"mn",
		"ms",
		"mtext"
	]);
	/** `encoding` values that make MathML `annotation-xml` an HTML integration point. */
	var reHtmlEncoding = /^(?:text\/html|application\/xhtml\+xml)$/i;
	/**
	* Renders a DOM node or an array of DOM nodes to a string.
	*
	* Can be thought of as the equivalent of the `outerHTML` of the passed
	* node(s).
	* @param node Node to be rendered.
	* @param options Changes serialization behavior
	*/
	function render(node, options = {}) {
		var _options$xmlMode;
		let nodes = "length" in node ? node : [node];
		const first = nodes.length === 1 ? nodes[0] : void 0;
		if ((first === null || first === void 0 ? void 0 : first.type) === Root) nodes = first.children;
		if (nodes.length === 0) return "";
		const xmlMode = (_options$xmlMode = options.xmlMode) !== null && _options$xmlMode !== void 0 ? _options$xmlMode : false;
		return renderChildren(nodes, options, xmlMode);
	}
	/**
	* Render an array of child nodes (skips the single-node wrapping in `render`).
	* @param nodes The child nodes to render.
	* @param options The serialization options.
	* @param mode The XML mode to use.
	*/
	function renderChildren(nodes, options, mode) {
		let output = "";
		let index = 0;
		let close = "";
		let stack;
		let htmlAnnotations;
		while (true) {
			siblings: while (index < nodes.length) {
				const node = nodes[index++];
				switch (node.type) {
					case Tag:
					case Script:
					case Style: {
						const element = node;
						let xmlMode = mode;
						if (typeof xmlMode === "string") {
							if (xmlMode === "foreign") {
								var _elementNames$get;
								element.name = (_elementNames$get = elementNames.get(element.name)) !== null && _elementNames$get !== void 0 ? _elementNames$get : element.name;
							}
							const parent = element.parent;
							if (parent) {
								if (options.xmlMode === "foreign") {
									if (foreignModeIntegrationPoints.has(parent.name)) xmlMode = false;
								} else if (xmlMode === "foreign") switch (parent.name) {
									case "foreignObject":
									case "desc":
									case "title": xmlMode = false;
								}
								else if (mathIntegrationPoints.has(parent.name) && element.name !== "mglyph" && element.name !== "malignmark") xmlMode = false;
								else if (parent.name === "annotation-xml") {
									if (element.name === "svg") xmlMode = "foreign";
									else {
										let isHtml = htmlAnnotations === null || htmlAnnotations === void 0 ? void 0 : htmlAnnotations.get(parent);
										if (isHtml === void 0) {
											isHtml = hasHtmlEncoding(parent.attribs, options);
											if (parent.children.length > 1) {
												var _htmlAnnotations;
												(_htmlAnnotations = htmlAnnotations) !== null && _htmlAnnotations !== void 0 || (htmlAnnotations = /* @__PURE__ */ new Map());
												htmlAnnotations.set(parent, isHtml);
											}
										}
										if (isHtml) xmlMode = false;
									}
								}
							}
						}
						if (!xmlMode && foreignElements.has(element.name)) xmlMode = element.name === "math" && options.xmlMode !== "foreign" ? "math" : "foreign";
						const { name, children } = element;
						const isVoid = !xmlMode && voidElements.has(name);
						let tag = `<${name}${formatAttributes(element.attribs, options, xmlMode)}`;
						if (children.length === 0 && (xmlMode ? options.selfClosingTags !== false || xmlMode !== true && name === "br" : options.selfClosingTags && isVoid)) tag += xmlMode ? "/>" : " />";
						else {
							tag += ">";
							if (children.length === 1 && children[0].type === Text$1) {
								tag += renderText(children[0], options, xmlMode);
								if (!isVoid) tag += `</${name}>`;
							} else if (children.length > 0) {
								const end = isVoid ? "" : `</${name}>`;
								if (index < nodes.length) {
									stack = {
										nodes,
										index,
										mode,
										close,
										parent: stack
									};
									close = end;
								} else close = end + close;
								nodes = children;
								index = 0;
								mode = xmlMode;
							} else if (!isVoid) tag += `</${name}>`;
						}
						output += tag;
						continue siblings;
					}
					case Root:
						if (index < nodes.length) {
							stack = {
								nodes,
								index,
								mode,
								close,
								parent: stack
							};
							close = "";
						}
						nodes = node.children;
						index = 0;
						continue siblings;
					default: output += renderNode(node, options, mode);
				}
			}
			output += close;
			if (!stack) return output;
			({nodes, index, mode, close, parent: stack} = stack);
		}
	}
	function renderNode(node, options, xmlMode) {
		switch (node.type) {
			case Directive: return `<${node.data}>`;
			case Comment$1: return `<!--${node.data}-->`;
			case CDATA$1: return `<![CDATA[${node.children[0].data}]]>`;
			case Text$1: return renderText(node, options, xmlMode);
		}
	}
	function renderText(element, options, xmlMode) {
		var _options$encodeEntiti;
		const data = element.data || "";
		if (((_options$encodeEntiti = options.encodeEntities) !== null && _options$encodeEntiti !== void 0 ? _options$encodeEntiti : options.decodeEntities) !== false && !(!xmlMode && element.parent && unencodedElements.has(element.parent.name))) return (xmlMode || options.encodeEntities !== "utf8" ? encodeXML : escapeText)(data);
		return data;
	}
	function replaceQuotes(value) {
		return value.replaceAll("\"", "&quot;");
	}
	/**
	* Whether the first `encoding` attribute, its name in any case, makes MathML
	* `annotation-xml` an HTML integration point.
	* @param attributes The attributes of the `annotation-xml` element.
	* @param options Options of the render, which decide how the value is written.
	*/
	function hasHtmlEncoding(attributes, options) {
		for (const key in attributes) {
			var _options$encodeEntiti2;
			if (!Object.hasOwn(attributes, key) || key.toLowerCase() !== "encoding") continue;
			let value = String(attributes[key]);
			if (((_options$encodeEntiti2 = options.encodeEntities) !== null && _options$encodeEntiti2 !== void 0 ? _options$encodeEntiti2 : options.decodeEntities) === false) value = decodeHTMLAttribute(value);
			return value === "text/html" || value === "application/xhtml+xml" || reHtmlEncoding.test(value);
		}
		return false;
	}
	/**
	* Serialize an element's attribute map to a string.
	*
	* Returns a string with a leading space before each attribute, or an
	* empty string if there are no attributes. This convention lets the
	* caller unconditionally concatenate the result onto the tag name.
	* @param attributes
	* @param options
	* @param xmlMode
	*/
	function formatAttributes(attributes, options, xmlMode) {
		var _options$encodeEntiti3, _options$emptyAttrs;
		if (!attributes) return "";
		const encode = ((_options$encodeEntiti3 = options.encodeEntities) !== null && _options$encodeEntiti3 !== void 0 ? _options$encodeEntiti3 : options.decodeEntities) === false ? replaceQuotes : xmlMode || options.encodeEntities !== "utf8" ? encodeXML : escapeAttribute;
		const isForeign = typeof xmlMode === "string";
		const isShowEmpty = !!((_options$emptyAttrs = options.emptyAttrs) !== null && _options$emptyAttrs !== void 0 ? _options$emptyAttrs : xmlMode);
		let result = "";
		for (const key in attributes) {
			var _attributeNames$get;
			if (!Object.hasOwn(attributes, key)) continue;
			const value = attributes[key];
			const k = isForeign ? (_attributeNames$get = attributeNames.get(key)) !== null && _attributeNames$get !== void 0 ? _attributeNames$get : key : key;
			result += !isShowEmpty && (value == null || value === "") ? ` ${k}` : ` ${k}="${encode(value == null ? "" : String(value))}"`;
		}
		return result;
	}
	// node_modules/domutils/dist/stringify.js
	/**
	* @category Stringify
	* @deprecated Use the `dom-serializer` module directly.
	* @param node Node to get the outer HTML of.
	* @param options Options for serialization.
	* @returns `node`'s outer HTML.
	*/
	function getOuterHTML(node, options) {
		return render(node, options);
	}
	/**
	* @category Stringify
	* @deprecated Use the `dom-serializer` module directly.
	* @param node Node to get the inner HTML of.
	* @param options Options for serialization.
	* @returns `node`'s inner HTML.
	*/
	function getInnerHTML(node, options) {
		return hasChildren(node) ? node.children.map((node) => getOuterHTML(node, options)).join("") : "";
	}
	/**
	* Get a node's inner text. Same as `textContent`, but inserts newlines for `<br>` tags. Ignores comments.
	*
	* @category Stringify
	* @deprecated Use `textContent` instead.
	* @param node Node to get the inner text of.
	* @returns `node`'s inner text.
	*/
	function getText(node) {
		return collectText(node, "getText");
	}
	/**
	* Get a node's text content. Ignores comments.
	*
	* @category Stringify
	* @param node Node to get the text content of.
	* @returns `node`'s text content.
	* @see {@link https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent}
	*/
	function textContent(node) {
		return collectText(node, "textContent");
	}
	/**
	* Get a node's inner text, ignoring `<script>` and `<style>` tags. Ignores comments.
	*
	* @category Stringify
	* @param node Node to get the inner text of.
	* @returns `node`'s inner text.
	* @see {@link https://developer.mozilla.org/en-US/docs/Web/API/Node/innerText}
	*/
	function innerText(node) {
		if (Array.isArray(node)) return node.map(innerText).join("");
		return collectText(node.type === ElementType.Root ? node.children : node, "innerText");
	}
	/**
	* Concatenates the text of `node` and its descendants.
	*
	* @param node Node or nodes to read; holes in sparse arrays are skipped.
	* @param rule The text function whose rules apply to each node.
	* @returns The text of `node`.
	*/
	function collectText(node, rule) {
		let nodes = Array.isArray(node) ? node : readNode$1(node, rule);
		if (typeof nodes === "string") return nodes;
		let end = nodes.length;
		if (end === 0) return "";
		let text = "";
		let parts = end > 1024 ? [] : void 0;
		const parents = [];
		const indices = [];
		const ends = [];
		let depth = 0;
		let index = 0;
		while (true) {
			if (index >= end) {
				if (depth === 0) return parts ? parts.join("") : text;
				nodes = parents[--depth];
				index = indices[depth];
				end = ends[depth];
				continue;
			}
			const current = nodes[index++];
			if (current === void 0) continue;
			const result = readNode$1(current, rule);
			if (typeof result === "string") {
				if (parts) {
					if (result.length > 0) parts.push(result);
				} else text += result;
			} else if (result.length > 0) {
				if (index < end) {
					parents[depth] = nodes;
					indices[depth] = index;
					ends[depth++] = end;
				}
				nodes = result;
				end = nodes.length;
				index = 0;
				if (!parts && end > 1024) parts = [text];
			}
		}
	}
	/**
	* @param node Node to read.
	* @param rule The text function whose rules apply.
	* @returns The text of `node` itself, or the children its text is made of.
	*/
	function readNode$1(node, rule) {
		if (isText(node)) return node.data;
		if (rule === "getText") {
			if (isTag(node)) return node.name === "br" ? "\n" : node.children;
			return isCDATA(node) ? node.children : "";
		}
		if (rule === "textContent") return !isComment(node) && hasChildren(node) ? node.children : "";
		return (node.type === ElementType.Tag || isCDATA(node)) && hasChildren(node) ? node.children : "";
	}
	// node_modules/domutils/dist/feeds.js
	/**
	* Get the feed object from the root of a DOM tree.
	*
	* @category Feeds
	* @param document The DOM to extract the feed from.
	* @returns The feed.
	*/
	function getFeed(document) {
		const feedRoot = getOneElement(isValidFeed, document);
		if (!feedRoot) return null;
		const isAtom = feedRoot.name === "feed";
		const itemName = isAtom ? "entry" : "item";
		const items = [];
		const lists = [feedRoot.children];
		const indices = [0];
		while (lists.length > 0) {
			const top = lists.length - 1;
			if (indices[top] >= lists[top].length) {
				lists.pop();
				indices.pop();
				continue;
			}
			const node = lists[top][indices[top]++];
			if (isTag(node) && node.name === itemName) items.push(node);
			else if (hasChildren(node)) {
				lists.push(node.children);
				indices.push(0);
			}
		}
		if (isAtom) return getAtomFeed(feedRoot, items);
		return getRssFeed(feedRoot, items);
	}
	/**
	* Parse an Atom feed.
	*
	* @param feedRoot The root of the feed.
	* @param items The entries of the feed.
	* @returns The parsed feed.
	*/
	function getAtomFeed(feedRoot, items) {
		const childs = feedRoot.children;
		const feed = {
			type: "atom",
			items: items.map((item) => {
				const { children } = item;
				const entry = { media: getMediaElements(children) };
				addConditionally(entry, "id", "id", children);
				addConditionally(entry, "title", "title", children);
				const href = getAtomLink(children);
				if (href) entry.link = href;
				const description = fetch("summary", children) || fetch("content", children);
				if (description) entry.description = description;
				const pubDate = fetch("published", children) || fetch("updated", children);
				if (pubDate) entry.pubDate = new Date(pubDate);
				return entry;
			})
		};
		addConditionally(feed, "id", "id", childs);
		addConditionally(feed, "title", "title", childs);
		const href = getAtomLink(childs);
		if (href) feed.link = href;
		addConditionally(feed, "description", "subtitle", childs);
		const updated = fetch("updated", childs);
		if (updated) feed.updated = new Date(updated);
		const author = getAtomFeedAuthorEmail(childs);
		if (author) feed.author = author;
		return feed;
	}
	/**
	* Get the email of the feed's author: the first direct feed author with an
	* email, else the first author with one inside the feed's other elements.
	*
	* In HTML mode, an element written self-closing, such as
	* `<category term="x"/>`, stays open around the elements after it, so the
	* feed's author can end up inside it. Authors of entries and of embedded
	* feeds, and authors inside authors, are never used.
	*
	* @param nodes Children of the feed.
	* @returns The email, if any.
	*/
	function getAtomFeedAuthorEmail(nodes) {
		for (const node of nodes) {
			if (!isTag(node) || node.name !== "author") continue;
			const email = getAuthorEmail(node);
			if (email) return email;
		}
		const stack = [];
		let children = nodes;
		let index = 0;
		while (true) {
			if (index === children.length) {
				const frame = stack.pop();
				if (!frame) return void 0;
				({children, index} = frame);
				continue;
			}
			const node = children[index++];
			if (isTag(node)) {
				const { name } = node;
				if (name === "entry" || name === "feed") continue;
				if (name === "author") {
					if (children !== nodes) {
						const email = getAuthorEmail(node);
						if (email) return email;
					}
					continue;
				}
			} else if (!hasChildren(node)) continue;
			const descendants = node.children;
			if (descendants.length === 0) continue;
			if (index < children.length) stack.push({
				children,
				index
			});
			children = descendants;
			index = 0;
		}
	}
	/**
	* Get the email of an Atom author. In HTML mode, an element written
	* self-closing before the email stays open, so the email can end up inside
	* it; authors inside the author are skipped, also within the email's text.
	*
	* @param author The author element.
	* @returns The email, or an empty string.
	*/
	function getAuthorEmail(author) {
		const stack = [author];
		let isInEmail = false;
		let text = "";
		for (let node = stack.pop(); node; node = stack.pop()) {
			if (isInEmail) {
				if (isText(node)) text += node.data;
			} else if (isTag(node) && node.name === "email") {
				isInEmail = true;
				stack.length = 0;
			}
			if (!hasChildren(node)) continue;
			const { children } = node;
			for (let index = children.length - 1; index >= 0; index--) {
				const child = children[index];
				if (!isTag(child) || child.name !== "author") stack.push(child);
			}
		}
		return trimCopy(text);
	}
	/**
	* Parse a RSS feed.
	*
	* @param feedRoot The root of the feed.
	* @param items The items of the feed.
	* @returns The parsed feed.
	*/
	function getRssFeed(feedRoot, items) {
		var _getOneElement$childr, _getOneElement;
		const childs = (_getOneElement$childr = (_getOneElement = getOneElement("channel", feedRoot.children)) === null || _getOneElement === void 0 ? void 0 : _getOneElement.children) !== null && _getOneElement$childr !== void 0 ? _getOneElement$childr : [];
		const feed = {
			type: feedRoot.name.substr(0, 3),
			id: "",
			items: items.map((item) => {
				const { children } = item;
				const entry = { media: getMediaElements(children) };
				addConditionally(entry, "id", "guid", children);
				addConditionally(entry, "title", "title", children);
				addConditionally(entry, "link", "link", children);
				addConditionally(entry, "description", "description", children);
				const pubDate = fetch("pubDate", children) || fetch("dc:date", children);
				if (pubDate) entry.pubDate = new Date(pubDate);
				return entry;
			})
		};
		addConditionally(feed, "title", "title", childs);
		addConditionally(feed, "link", "link", childs);
		addConditionally(feed, "description", "description", childs);
		const updated = fetch("lastBuildDate", childs);
		if (updated) feed.updated = new Date(updated);
		addConditionally(feed, "author", "managingEditor", childs, true);
		return feed;
	}
	var MEDIA_KEYS_STRING = [
		"url",
		"type",
		"lang"
	];
	var MEDIA_NUMBERS = [
		["fileSize", Number.parseInt],
		["bitrate", Number.parseFloat],
		["framerate", Number.parseFloat],
		["samplingrate", Number.parseFloat],
		["channels", Number.parseInt],
		["duration", Number.parseFloat],
		["height", Number.parseInt],
		["width", Number.parseInt]
	];
	/**
	* Get all media elements of a feed item.
	*
	* @param where Nodes to search in.
	* @returns Media elements.
	*/
	function getMediaElements(where) {
		return getElementsByTagName("media:content", where).map((element) => {
			const { attribs } = element;
			const media = {
				medium: attribs["medium"],
				isDefault: !!attribs["isDefault"]
			};
			for (const attrib of MEDIA_KEYS_STRING) {
				const value = attribs[attrib];
				if (value) media[attrib] = value;
			}
			for (const [attrib, parse] of MEDIA_NUMBERS) {
				const value = attribs[attrib];
				if (value) media[attrib] = parse(value, 10);
			}
			if (attribs["expression"]) media.expression = attribs["expression"];
			return media;
		});
	}
	/**
	* Get one element by tag name.
	*
	* @param tagName Tag name to look for
	* @param node Node to search in
	* @returns The element or null
	*/
	function getOneElement(tagName, node) {
		return getElementsByTagName(tagName, node, true, 1)[0];
	}
	var ATOM_ALTERNATE = "http://www.iana.org/assignments/relation/alternate";
	/**
	* Get the page an Atom feed or entry points to: the first `alternate` link
	* (a link without `rel` is `alternate`, and RFC 4287 also writes it as an
	* IANA URI), else the first link.
	*
	* @param nodes Children of the feed or entry.
	* @returns The link's `href`, if any.
	*/
	function getAtomLink(nodes) {
		let first;
		for (const node of nodes) {
			var _first;
			if (!isTag(node) || node.name !== "link") continue;
			const { rel: relation } = node.attribs;
			if (!relation || relation === "alternate" || relation === ATOM_ALTERNATE) return node.attribs["href"];
			(_first = first) !== null && _first !== void 0 || (first = node);
		}
		return first === null || first === void 0 ? void 0 : first.attribs["href"];
	}
	/**
	* Get the text content of an element with a certain tag name.
	*
	* @param tagName Tag name to look for.
	* @param where Node to search in.
	* @param shouldRecurse Whether to recurse into child nodes.
	* @returns The text content of the element.
	*/
	function fetch(tagName, where, shouldRecurse = false) {
		return trimCopy(textContent(getElementsByTagName(tagName, where, shouldRecurse, 1)));
	}
	/**
	* Trim the text of a feed field.
	*
	* @param text The text to trim.
	* @returns The trimmed text.
	*/
	function trimCopy(text) {
		const trimmed = text.trim();
		return trimmed.length === text.length ? trimmed : ` ${trimmed}`.slice(1);
	}
	/**
	* Adds a property to an object if it has a value.
	*
	* @param object Object to be extended.
	* @param property Property name.
	* @param tagName Tag name that contains the conditionally added property.
	* @param where Element to search for the property.
	* @param shouldRecurse Whether to recurse into child nodes.
	*/
	function addConditionally(object, property, tagName, where, shouldRecurse = false) {
		const value = fetch(tagName, where, shouldRecurse);
		if (value) object[property] = value;
	}
	/**
	* Checks if an element is a feed root node.
	*
	* @param value The name of the element to check.
	* @returns Whether an element is a feed root node.
	*/
	function isValidFeed(value) {
		return [
			"rss",
			"feed",
			"rdf:RDF"
		].includes(value);
	}
	// node_modules/domutils/dist/helpers.js
	/**
	* Given an array of nodes, remove any member that is contained by another
	* member.
	*
	* @category Helpers
	* @param nodes Nodes to filter.
	* @returns Remaining nodes that aren't contained by other nodes.
	*/
	function removeSubsets(nodes) {
		if (nodes.length < 2) return nodes;
		const members = new Set(nodes);
		const known = /* @__PURE__ */ new Map();
		let kept = 0;
		for (const node of members) {
			let ancestor = node.parent;
			while (ancestor && !members.has(ancestor) && !known.has(ancestor)) ancestor = ancestor.parent;
			const isContained = ancestor !== null && (members.has(ancestor) || known.get(ancestor) === true);
			for (let walked = node.parent; walked && walked !== ancestor; walked = walked.parent) known.set(walked, isContained);
			if (!isContained) {
				if (nodes[kept] !== node) nodes[kept] = node;
				kept++;
			}
		}
		if (kept !== nodes.length) nodes.length = kept;
		return nodes;
	}
	/**
	* @category Helpers
	* @see {@link https://dom.spec.whatwg.org/#dom-node-comparedocumentposition}
	*/
	var DocumentPosition;
	(function(DocumentPosition) {
		DocumentPosition[DocumentPosition["DISCONNECTED"] = 1] = "DISCONNECTED";
		DocumentPosition[DocumentPosition["PRECEDING"] = 2] = "PRECEDING";
		DocumentPosition[DocumentPosition["FOLLOWING"] = 4] = "FOLLOWING";
		DocumentPosition[DocumentPosition["CONTAINS"] = 8] = "CONTAINS";
		DocumentPosition[DocumentPosition["CONTAINED_BY"] = 16] = "CONTAINED_BY";
	})(DocumentPosition || (DocumentPosition = {}));
	/**
	* Compare the position of one node against another node in any other document,
	* returning a bitmask with the values from {@link DocumentPosition}.
	*
	* Document order:
	* > There is an ordering, document order, defined on all the nodes in the
	* > document corresponding to the order in which the first character of the
	* > XML representation of each node occurs in the XML representation of the
	* > document after expansion of general entities. Thus, the document element
	* > node will be the first node. Element nodes occur before their children.
	* > Thus, document order orders element nodes in order of the occurrence of
	* > their start-tag in the XML (after expansion of entities). The attribute
	* > nodes of an element occur after the element and before its children. The
	* > relative order of attribute nodes is implementation-dependent.
	*
	* Source:
	* https://www.w3.org/TR/DOM-Level-3-Core/glossary.html#dt-document-order
	*
	* @category Helpers
	* @param nodeA The first node to use in the comparison
	* @param nodeB The second node to use in the comparison
	* @returns A bitmask describing the input nodes' relative position.
	*
	* See https://dom.spec.whatwg.org/#dom-node-comparedocumentposition for
	* a description of these values.
	*/
	function compareDocumentPosition(nodeA, nodeB) {
		if (nodeA === nodeB) return 0;
		const aParents = [];
		const bParents = [];
		let current = hasChildren(nodeA) ? nodeA : nodeA.parent;
		while (current) {
			aParents.push(current);
			current = current.parent;
		}
		current = hasChildren(nodeB) ? nodeB : nodeB.parent;
		while (current) {
			bParents.push(current);
			current = current.parent;
		}
		let a = aParents.length - 1;
		let b = bParents.length - 1;
		while (a >= 0 && b >= 0 && aParents[a] === bParents[b]) {
			a--;
			b--;
		}
		if (a === aParents.length - 1) return DocumentPosition.DISCONNECTED;
		const sharedParent = aParents[a + 1];
		const siblings = sharedParent.children;
		const aSibling = a >= 0 ? aParents[a] : nodeA;
		const bSibling = b >= 0 ? bParents[b] : nodeB;
		if (siblings.indexOf(aSibling) > siblings.indexOf(bSibling)) {
			if (sharedParent === nodeB) return DocumentPosition.FOLLOWING | DocumentPosition.CONTAINED_BY;
			return DocumentPosition.FOLLOWING;
		}
		if (sharedParent === nodeA) return DocumentPosition.PRECEDING | DocumentPosition.CONTAINS;
		return DocumentPosition.PRECEDING;
	}
	/**
	* Sort an array of nodes based on their relative position in the document,
	* removing any duplicate nodes. If the array contains nodes that do not belong
	* to the same document, sort order is unspecified.
	*
	* @category Helpers
	* @param nodes Array of DOM nodes.
	* @returns Collection of unique nodes, sorted in document order.
	*/
	function uniqueSort(nodes) {
		const lastIndex = /* @__PURE__ */ new Map();
		for (let index = 0; index < nodes.length; index++) if (index in nodes) lastIndex.set(nodes[index], index);
		nodes = nodes.filter((node, index) => lastIndex.get(node) === index);
		if (nodes.length >= 32) {
			const roots = [];
			climb: for (const node of nodes) {
				let child = node;
				while (true) {
					const { parent } = child;
					if (parent === null) {
						roots.push(child);
						continue climb;
					}
					const known = lastIndex.get(parent);
					if (known !== void 0) {
						if (typeof known === "number") lastIndex.set(parent, known < 0 ? known - 1 : parent);
						else if (known !== parent) lastIndex.set(parent, -2);
						continue climb;
					}
					lastIndex.set(parent, child);
					child = parent;
				}
			}
			const sorted = [];
			const rootOf = /* @__PURE__ */ new Map();
			const stack = [];
			const links = [];
			walk: for (const root of roots) {
				let node = root;
				let next = lastIndex.get(root);
				while (true) {
					while (typeof next === "object" && next !== null && next !== node) {
						node = next;
						next = lastIndex.get(node);
					}
					if (next === void 0 || next === null) break walk;
					let count = Number.POSITIVE_INFINITY;
					if (typeof next === "number" && next < 0) count = -next;
					else {
						if (roots.length > 1) {
							rootOf.set(node, root);
							lastIndex.set(node, sorted.length);
						}
						sorted.push(node);
						if (next !== node) count = 0;
					}
					if (count > 0 && hasChildren(node)) {
						const { children } = node;
						const start = stack.length;
						for (let index = 0; count > 0 && index < children.length; index++) {
							const child = children[index];
							const link = lastIndex.get(child);
							if (link !== void 0) {
								if (link === null || child.parent !== node) break walk;
								lastIndex.set(child, null);
								stack.push(child);
								links.push(link);
								count--;
							}
						}
						for (let a = start, b = stack.length - 1; a < b; a++, b--) {
							const child = stack[a];
							stack[a] = stack[b];
							stack[b] = child;
							const link = links[a];
							links[a] = links[b];
							links[b] = link;
						}
					}
					const found = stack.pop();
					if (found === void 0) continue walk;
					node = found;
					next = links.pop();
				}
			}
			if (sorted.length === nodes.length) {
				if (roots.length === 1) return sorted;
				nodes.sort((a, b) => rootOf.get(a) === rootOf.get(b) ? lastIndex.get(a) - lastIndex.get(b) : 0);
				return nodes;
			}
		}
		nodes.sort((a, b) => {
			const relative = compareDocumentPosition(a, b);
			if (relative & DocumentPosition.PRECEDING) return -1;
			if (relative & DocumentPosition.FOLLOWING) return 1;
			return 0;
		});
		return nodes;
	}
	// node_modules/domutils/dist/manipulation.js
	/**
	* Remove an element from the dom
	*
	* @category Manipulation
	* @param element The element to be removed.
	*/
	function removeElement(element) {
		if (element.prev) element.prev.next = element.next;
		if (element.next) element.next.prev = element.prev;
		if (element.parent) {
			const childs = element.parent.children;
			const childsIndex = childs.lastIndexOf(element);
			if (childsIndex !== -1) childs.splice(childsIndex, 1);
		}
		element.next = null;
		element.prev = null;
		element.parent = null;
	}
	/**
	* Check whether `node` is `target` itself or one of its ancestors.
	*
	* The walk up from `target` stops at `node`'s parent, and after as many steps
	* as `node` has descendants, so it is bounded by the smaller of the two.
	* Ancestors are read from the `parent` links, so the check covers linked
	* trees: a cycle through a child passed to a domhandler constructor, which
	* has no `parent` link, is not detected.
	*
	* @param node The potential ancestor.
	* @param target The node to start from.
	* @returns Whether `node` is `target` or one of its ancestors.
	*/
	function isInclusiveAncestor(node, target) {
		if (!("children" in node)) return node === target;
		let list = node.children;
		let index = 0;
		let pending;
		for (let current = target; current !== null && current !== node.parent; current = current.parent) {
			if (current === node) return true;
			if (index === list.length) {
				const next = pending === null || pending === void 0 ? void 0 : pending.pop();
				if (next === void 0) return false;
				list = next;
				index = 0;
			}
			const descendant = list[index++];
			if ("children" in descendant && descendant.children.length > 0) {
				if (index === list.length) {
					list = descendant.children;
					index = 0;
				} else {
					var _pending;
					(_pending = pending) !== null && _pending !== void 0 || (pending = []);
					pending.push(descendant.children);
				}
			}
		}
		return false;
	}
	/**
	* Replace an element in the dom
	*
	* @category Manipulation
	* @param element The element to be replaced.
	* @param replacement The element to be added
	*/
	function replaceElement(element, replacement) {
		if (isInclusiveAncestor(replacement, element)) return;
		removeElement(replacement);
		replacement.prev = element.prev;
		if (replacement.prev) replacement.prev.next = replacement;
		replacement.next = element.next;
		if (replacement.next) replacement.next.prev = replacement;
		replacement.parent = element.parent;
		if (replacement.parent) {
			const { children } = replacement.parent;
			const elementIndex = children.lastIndexOf(element);
			if (elementIndex === -1) return;
			children[elementIndex] = replacement;
			element.parent = null;
		}
		element.prev = null;
		element.next = null;
	}
	/**
	* Append a child to an element.
	*
	* @category Manipulation
	* @param parent The element to append to.
	* @param child The element to be added as a child.
	*/
	function appendChild(parent, child) {
		if (isInclusiveAncestor(child, parent)) return;
		removeElement(child);
		child.next = null;
		child.parent = parent;
		parent.children.push(child);
		if (parent.children.length > 1) {
			const sibling = parent.children[parent.children.length - 2];
			sibling.next = child;
			child.prev = sibling;
		} else child.prev = null;
	}
	/**
	* Append an element after another.
	*
	* @category Manipulation
	* @param element The element to append after.
	* @param next The element be added.
	*/
	function append(element, next) {
		if (isInclusiveAncestor(next, element)) return;
		removeElement(next);
		const { parent } = element;
		const currentNext = element.next;
		next.next = currentNext;
		next.prev = element;
		element.next = next;
		next.parent = parent;
		if (currentNext) {
			currentNext.prev = next;
			if (parent) {
				const childs = parent.children;
				childs.splice(childs.lastIndexOf(currentNext), 0, next);
			}
		} else if (parent) parent.children.push(next);
	}
	/**
	* Prepend a child to an element.
	*
	* @category Manipulation
	* @param parent The element to prepend before.
	* @param child The element to be added as a child.
	*/
	function prependChild(parent, child) {
		if (isInclusiveAncestor(child, parent)) return;
		removeElement(child);
		child.parent = parent;
		child.prev = null;
		parent.children.unshift(child);
		if (parent.children.length === 1) child.next = null;
		else {
			const [, sibling] = parent.children;
			sibling.prev = child;
			child.next = sibling;
		}
	}
	/**
	* Prepend an element before another.
	*
	* @category Manipulation
	* @param element The element to prepend before.
	* @param previous The element to be added.
	*/
	function prepend(element, previous) {
		if (isInclusiveAncestor(previous, element)) return;
		removeElement(previous);
		const { parent } = element;
		if (parent) {
			const childs = parent.children;
			childs.splice(childs.indexOf(element), 0, previous);
		}
		if (element.prev) element.prev.next = previous;
		previous.parent = parent;
		previous.prev = element.prev;
		previous.next = element;
		element.prev = previous;
	}
	// node_modules/domutils/dist/index.js
	var dist_exports = /* @__PURE__ */ __exportAll({
		DocumentPosition: () => DocumentPosition,
		append: () => append,
		appendChild: () => appendChild,
		compareDocumentPosition: () => compareDocumentPosition,
		existsOne: () => existsOne,
		filter: () => filter,
		find: () => find,
		findAll: () => findAll$1,
		findOne: () => findOne$1,
		getAttributeValue: () => getAttributeValue,
		getChildren: () => getChildren,
		getElementById: () => getElementById,
		getElements: () => getElements,
		getElementsByClassName: () => getElementsByClassName,
		getElementsByTagName: () => getElementsByTagName,
		getElementsByTagType: () => getElementsByTagType,
		getFeed: () => getFeed,
		getInnerHTML: () => getInnerHTML,
		getName: () => getName,
		getOuterHTML: () => getOuterHTML,
		getParent: () => getParent,
		getSiblings: () => getSiblings,
		getText: () => getText,
		hasAttrib: () => hasAttrib,
		innerText: () => innerText,
		nextElementSibling: () => nextElementSibling,
		prepend: () => prepend,
		prependChild: () => prependChild,
		prevElementSibling: () => prevElementSibling,
		removeElement: () => removeElement,
		removeSubsets: () => removeSubsets,
		replaceElement: () => replaceElement,
		testElement: () => testElement,
		textContent: () => textContent,
		uniqueSort: () => uniqueSort
	});
	// node_modules/css-select/dist/attributes.js
	/**
	* All reserved characters in a regex, used for escaping.
	*
	* Taken from XRegExp, (c) 2007-2020 Steven Levithan under the MIT license
	* https://github.com/slevithan/xregexp/blob/95eeebeb8fac8754d54eafe2b4743661ac1cf028/src/xregexp.js#L794
	*/
	var reChars = /[-[\]{}()*+?.,\\^$|#\s]/g;
	var whitespaceRe = /\s/;
	function escapeRegex(value) {
		return value.replace(reChars, "\\$&");
	}
	/**
	* Attributes that are case-insensitive in HTML.
	* @see https://html.spec.whatwg.org/multipage/semantics-other.html#case-sensitivity-of-selectors
	*/
	var caseInsensitiveAttributes = /* @__PURE__ */ new Set([
		"accept",
		"accept-charset",
		"align",
		"alink",
		"axis",
		"bgcolor",
		"charset",
		"checked",
		"clear",
		"codetype",
		"color",
		"compact",
		"declare",
		"defer",
		"dir",
		"direction",
		"disabled",
		"enctype",
		"face",
		"frame",
		"hreflang",
		"http-equiv",
		"lang",
		"language",
		"link",
		"media",
		"method",
		"multiple",
		"nohref",
		"noresize",
		"noshade",
		"nowrap",
		"readonly",
		"rel",
		"rev",
		"rules",
		"scope",
		"scrolling",
		"selected",
		"shape",
		"target",
		"text",
		"type",
		"valign",
		"valuetype",
		"vlink"
	]);
	function shouldIgnoreCase(selector, options) {
		return typeof selector.ignoreCase === "boolean" ? selector.ignoreCase : selector.ignoreCase === "quirks" ? !!options.quirksMode : !options.xmlMode && caseInsensitiveAttributes.has(selector.name);
	}
	/**
	* Attribute selectors
	*/
	var attributeRules = {
		equals(next, data, options) {
			const { adapter } = options;
			const { name } = data;
			let { value } = data;
			if (shouldIgnoreCase(data, options)) {
				value = value.toLowerCase();
				return (element) => {
					const attribute = adapter.getAttributeValue(element, name);
					return attribute != null && attribute.length === value.length && attribute.toLowerCase() === value && next(element);
				};
			}
			return (element) => adapter.getAttributeValue(element, name) === value && next(element);
		},
		hyphen(next, data, options) {
			const { adapter } = options;
			const { name } = data;
			let { value } = data;
			const { length } = value;
			if (shouldIgnoreCase(data, options)) {
				value = value.toLowerCase();
				return function hyphenIC(element) {
					const attribute = adapter.getAttributeValue(element, name);
					return attribute != null && (attribute.length === length || attribute.charAt(length) === "-") && attribute.substr(0, length).toLowerCase() === value && next(element);
				};
			}
			return function hyphen(element) {
				const attribute = adapter.getAttributeValue(element, name);
				return attribute != null && (attribute.length === length || attribute.charAt(length) === "-") && attribute.substr(0, length) === value && next(element);
			};
		},
		element(next, data, options) {
			const { adapter } = options;
			const { name, value } = data;
			if (whitespaceRe.test(value)) return falseFunc;
			const regex = new RegExp(`(?:^|\\s)${escapeRegex(value)}(?:$|\\s)`, shouldIgnoreCase(data, options) ? "i" : "");
			return function element(node) {
				const attribute = adapter.getAttributeValue(node, name);
				return attribute != null && attribute.length >= value.length && regex.test(attribute) && next(node);
			};
		},
		exists(next, { name }, { adapter }) {
			return (element) => adapter.hasAttrib(element, name) && next(element);
		},
		start(next, data, options) {
			const { adapter } = options;
			const { name } = data;
			let { value } = data;
			const { length } = value;
			if (length === 0) return falseFunc;
			if (shouldIgnoreCase(data, options)) {
				value = value.toLowerCase();
				return (element) => {
					const attribute = adapter.getAttributeValue(element, name);
					return attribute != null && attribute.length >= length && attribute.substr(0, length).toLowerCase() === value && next(element);
				};
			}
			return (element) => {
				var _adapter$getAttribute;
				return !!((_adapter$getAttribute = adapter.getAttributeValue(element, name)) === null || _adapter$getAttribute === void 0 ? void 0 : _adapter$getAttribute.startsWith(value)) && next(element);
			};
		},
		end(next, data, options) {
			const { adapter } = options;
			const { name } = data;
			let { value } = data;
			const length = -value.length;
			if (length === 0) return falseFunc;
			if (shouldIgnoreCase(data, options)) {
				value = value.toLowerCase();
				return (element) => {
					var _adapter$getAttribute2;
					return ((_adapter$getAttribute2 = adapter.getAttributeValue(element, name)) === null || _adapter$getAttribute2 === void 0 ? void 0 : _adapter$getAttribute2.substr(length).toLowerCase()) === value && next(element);
				};
			}
			return (element) => {
				var _adapter$getAttribute3;
				return !!((_adapter$getAttribute3 = adapter.getAttributeValue(element, name)) === null || _adapter$getAttribute3 === void 0 ? void 0 : _adapter$getAttribute3.endsWith(value)) && next(element);
			};
		},
		any(next, data, options) {
			const { adapter } = options;
			const { name, value } = data;
			if (value === "") return falseFunc;
			if (shouldIgnoreCase(data, options)) {
				const regex = new RegExp(escapeRegex(value), "i");
				return function anyIC(element) {
					const attribute = adapter.getAttributeValue(element, name);
					return attribute != null && attribute.length >= value.length && regex.test(attribute) && next(element);
				};
			}
			return (element) => {
				var _adapter$getAttribute4;
				return !!((_adapter$getAttribute4 = adapter.getAttributeValue(element, name)) === null || _adapter$getAttribute4 === void 0 ? void 0 : _adapter$getAttribute4.includes(value)) && next(element);
			};
		},
		not(next, data, options) {
			const { adapter } = options;
			const { name } = data;
			let { value } = data;
			if (value === "") return (element) => !!adapter.getAttributeValue(element, name) && next(element);
			if (shouldIgnoreCase(data, options)) {
				value = value.toLowerCase();
				return (element) => {
					const attribute = adapter.getAttributeValue(element, name);
					return (attribute == null || attribute.length !== value.length || attribute.toLowerCase() !== value) && next(element);
				};
			}
			return (element) => adapter.getAttributeValue(element, name) !== value && next(element);
		}
	};
	/**
	* Find the first element matching the query. If not in XML mode, the query will ignore
	* the contents of `<template>` elements.
	* @param query - Function that returns true if the element matches the query.
	* @param nodes - Nodes to query. If a node is an element, its children will be queried.
	* @param options - Options for querying the document.
	* @returns The first matching element, or null if there was no match.
	*/
	function findOne(query, nodes, options) {
		const { adapter, xmlMode = false } = options;
		/** Stack of the arrays we are looking at. */
		const nodeStack = [nodes];
		/** Stack of the indices within the arrays. */
		const indexStack = [0];
		for (;;) {
			if (indexStack[0] >= nodeStack[0].length) {
				if (nodeStack.length === 1) return null;
				nodeStack.shift();
				indexStack.shift();
				continue;
			}
			const element = nodeStack[0][indexStack[0]++];
			if (!adapter.isTag(element)) continue;
			if (query(element)) return element;
			if (xmlMode || adapter.getName(element) !== "template") {
				const children = adapter.getChildren(element);
				if (children.length > 0) {
					nodeStack.unshift(children);
					indexStack.unshift(0);
				}
			}
		}
	}
	/**
	* Get all element siblings after the provided node.
	* @param element Element candidate being tested.
	* @param adapter Adapter implementation used for DOM operations.
	*/
	function getNextSiblings(element, adapter) {
		const siblings = adapter.getSiblings(element);
		if (siblings.length <= 1) return [];
		const elementIndex = siblings.indexOf(element);
		if (elementIndex === -1 || elementIndex === siblings.length - 1) return [];
		return siblings.slice(elementIndex + 1).filter(adapter.isTag);
	}
	/**
	* Get the parent element of a node.
	* @param node Node to inspect.
	* @param adapter Adapter implementation used for DOM operations.
	*/
	function getElementParent(node, adapter) {
		const parent = adapter.getParent(node);
		return parent != null && adapter.isTag(parent) ? parent : null;
	}
	// node_modules/css-select/dist/pseudo-selectors/aliases.js
	/**
	* Only text controls can be made read-only, since for other controls (such
	* as checkboxes and buttons) there is no useful distinction between being
	* read-only and being disabled.
	* @see {@link https://html.spec.whatwg.org/multipage/input.html#attr-input-readonly}
	*/
	var textControl = "input:is([type=text i],[type=search i],[type=url i],[type=tel i],[type=email i],[type=password i],[type=date i],[type=month i],[type=week i],[type=time i],[type=datetime-local i],[type=number i])";
	/**
	* Aliases are pseudos that are expressed as selectors.
	*/
	var aliases = {
		"any-link": ":is(a, area, link)[href]",
		link: ":any-link:not(:visited)",
		disabled: `:is(
        :is(button, input, select, textarea, optgroup, option)[disabled],
        optgroup[disabled] > option,
        fieldset[disabled]:not(fieldset[disabled] legend:first-of-type *)
    )`,
		enabled: ":is(button, input, select, textarea, optgroup, option, fieldset):not(:disabled)",
		checked: ":is(:is(input[type=radio], input[type=checkbox])[checked], :selected)",
		required: ":is(input, select, textarea)[required]",
		optional: ":is(input, select, textarea):not([required])",
		"read-only": `[readonly]:is(textarea, ${textControl})`,
		"read-write": `:not([readonly]):is(textarea, ${textControl})`,
		/**
		* `:selected` matches option elements that have the `selected` attribute,
		* or are the first option element in a select element that does not have
		* the `multiple` attribute and does not have any option elements with the
		* `selected` attribute.
		* @see https://html.spec.whatwg.org/multipage/form-elements.html#concept-option-selectedness
		*/
		selected: "option:is([selected], select:not([multiple]):not(:has(> option[selected])) > :first-of-type)",
		checkbox: "[type=checkbox]",
		file: "[type=file]",
		password: "[type=password]",
		radio: "[type=radio]",
		reset: "[type=reset]",
		image: "[type=image]",
		submit: "[type=submit]",
		parent: ":not(:empty)",
		header: ":is(h1, h2, h3, h4, h5, h6)",
		button: ":is(button, input[type=button])",
		input: ":is(input, textarea, select, button)",
		text: "input:is(:not([type!='']), [type=text])"
	};
	// node_modules/nth-check/dist/compile.js
	/**
	* Returns a function that checks if an elements index matches the given rule
	* highly optimized to return the fastest solution.
	* @param parsed A tuple [a, b], as returned by `parse`.
	* @returns A highly optimized function that returns whether an index matches the nth-check.
	* @example
	*
	* ```js
	* const check = nthCheck.compile([2, 3]);
	*
	* check(0); // `false`
	* check(1); // `false`
	* check(2); // `true`
	* check(3); // `false`
	* check(4); // `true`
	* check(5); // `false`
	* check(6); // `true`
	* ```
	*/
	function compile$1(parsed) {
		const a = parsed[0];
		const b = parsed[1] - 1;
		if (b < 0 && a <= 0) return falseFunc;
		if (a === -1) return (index) => index <= b;
		if (a === 0) return (index) => index === b;
		if (a === 1) return b < 0 ? trueFunc : (index) => index >= b;
		const absA = Math.abs(a);
		const bModulo = (b % absA + absA) % absA;
		return a > 1 ? (index) => index >= b && index % absA === bModulo : (index) => index <= b && index % absA === bModulo;
	}
	// node_modules/nth-check/dist/parse.js
	var whitespace = /* @__PURE__ */ new Set([
		9,
		10,
		12,
		13,
		32
	]);
	var ZERO = "0".charCodeAt(0);
	var NINE = "9".charCodeAt(0);
	/**
	* Parses an expression.
	* @param formula CSS nth-formula to parse.
	* @throws {Error} An `Error` if parsing fails.
	* @returns An array containing the integer step size and the integer offset of the nth rule.
	* @example nthCheck.parse("2n+3"); // returns [2, 3]
	*/
	function parse(formula) {
		formula = formula.trim().toLowerCase();
		switch (formula) {
			case "even": return [2, 0];
			case "odd": return [2, 1];
		}
		let index = 0;
		let a = 0;
		let sign = readSign();
		let number = readNumber();
		if (index < formula.length && formula.charAt(index) === "n") {
			var _number;
			index++;
			a = sign * ((_number = number) !== null && _number !== void 0 ? _number : 1);
			skipWhitespace();
			if (index < formula.length) {
				sign = readSign();
				skipWhitespace();
				number = readNumber();
			} else sign = number = 0;
		}
		if (number === null || index < formula.length) throw new Error(`n-th rule couldn't be parsed ('${formula}')`);
		return [a, sign * number];
		function readSign() {
			switch (formula.charAt(index)) {
				case "-":
					index++;
					return -1;
				case "+": index++;
			}
			return 1;
		}
		function readNumber() {
			const start = index;
			let value = 0;
			while (index < formula.length && formula.charCodeAt(index) >= ZERO && formula.charCodeAt(index) <= NINE) {
				value = value * 10 + (formula.charCodeAt(index) - ZERO);
				index++;
			}
			return index === start ? null : value;
		}
		function skipWhitespace() {
			while (index < formula.length && whitespace.has(formula.charCodeAt(index))) index++;
		}
	}
	// node_modules/nth-check/dist/index.js
	/**
	* Parses and compiles a formula to a highly optimized function.
	* Combination of {@link parse} and {@link compile}.
	*
	* If the formula doesn't match any elements,
	* it returns [`boolbase`](https://github.com/fb55/boolbase)'s `falseFunc`.
	* Otherwise, a function accepting an _index_ is returned, which returns
	* whether or not the passed _index_ matches the formula.
	*
	* Note: The nth-rule starts counting at `1`, the returned function at `0`.
	* @param formula The formula to compile.
	* @example
	* const check = nthCheck("2n+3");
	*
	* check(0); // `false`
	* check(1); // `false`
	* check(2); // `true`
	* check(3); // `false`
	* check(4); // `true`
	* check(5); // `false`
	* check(6); // `true`
	*/
	function nthCheck(formula) {
		return compile$1(parse(formula));
	}
	// node_modules/css-select/dist/helpers/cache.js
	/**
	* Some selectors such as `:contains` and (non-relative) `:has` will only be
	* able to match elements if their parents match the selector (as they contain
	* a subset of the elements that the parent contains).
	*
	* This function wraps the given `matches` function in a function that caches
	* the results of the parent elements, so that the `matches` function only
	* needs to be called once for each subtree.
	* @param next Matcher to run after this matcher succeeds.
	* @param options Configuration object for cache behavior.
	* @param options.adapter Adapter implementation used for DOM access.
	* @param options.cacheResults Whether results should be memoized by input root.
	* @param matches Compiled matcher function to wrap with caching.
	*/
	function cacheParentResults(next, { adapter, cacheResults }, matches) {
		if (cacheResults === false || typeof WeakMap === "undefined") return (element) => next(element) && matches(element);
		const resultCache = /* @__PURE__ */ new WeakMap();
		function addResultToCache(element) {
			const result = matches(element);
			resultCache.set(element, result);
			return result;
		}
		return function cachedMatcher(element) {
			if (!next(element)) return false;
			if (resultCache.has(element)) {
				var _resultCache$get;
				return (_resultCache$get = resultCache.get(element)) !== null && _resultCache$get !== void 0 ? _resultCache$get : false;
			}
			let node = element;
			do {
				const parent = getElementParent(node, adapter);
				if (parent === null) return addResultToCache(element);
				node = parent;
			} while (!resultCache.has(node));
			return resultCache.get(node) ? addResultToCache(element) : false;
		};
	}
	// \0@oxc-project+runtime@0.164.0/helpers/esm/objectWithoutPropertiesLoose.js
	function _objectWithoutPropertiesLoose(r, e) {
		if (null == r) return {};
		var t = {};
		for (var n in r) if ({}.hasOwnProperty.call(r, n)) {
			if (-1 !== e.indexOf(n)) continue;
			t[n] = r[n];
		}
		return t;
	}
	// \0@oxc-project+runtime@0.164.0/helpers/esm/objectWithoutProperties.js
	function _objectWithoutProperties(e, t) {
		if (null == e) return {};
		var o, r, i = _objectWithoutPropertiesLoose(e, t);
		if (Object.getOwnPropertySymbols) {
			var n = Object.getOwnPropertySymbols(e);
			for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]);
		}
		return i;
	}
	// node_modules/css-select/dist/helpers/options.js
	var _excluded$1 = ["context", "rootFunc"];
	/**
	* Create a copy of options, omitting `context` and `rootFunc`.
	*
	* This is used when compiling nested selectors (e.g. inside `:is`, `:not`,
	* `:nth-child(… of S)`) so that the parent compilation state doesn't leak.
	*/
	function copyOptions(options) {
		const { context: _, rootFunc: __ } = options;
		return _objectWithoutProperties(options, _excluded$1);
	}
	// node_modules/css-select/dist/pseudo-selectors/filters.js
	/**
	* RFC 4647 extended filtering with pre-split subtags.
	* @param tag - Lowercased subtags of the element's language value.
	* @param range - Lowercased subtags of the language range to match against.
	*/
	function extendedFilter(tag, range) {
		if (range[0] !== "*" && range[0] !== tag[0]) return false;
		let tagIndex = 1;
		for (let rangeIndex = 1; rangeIndex < range.length; rangeIndex++) {
			if (range[rangeIndex] === "*") continue;
			while (tagIndex < tag.length && tag[tagIndex] !== range[rangeIndex]) if (tag[tagIndex++].length <= 1) return false;
			if (tagIndex >= tag.length) return false;
			tagIndex++;
		}
		return true;
	}
	/** @see {@link https://www.w3.org/TR/selectors-4/#the-nth-child-pseudo} */
	var nthOfRegex = new RegExp("^(.+?)\\s+of\\s+(.+)$", "is");
	function compileNth(reverse, ofType) {
		return function nth(next, rule, options, context, compileToken) {
			const { adapter, equals } = options;
			const ofMatch = ofType ? null : rule.match(nthOfRegex);
			const nthCheck$1 = nthCheck(ofMatch ? ofMatch[1].trim() : rule);
			if (nthCheck$1 === falseFunc) return falseFunc;
			const ofSelector = ofMatch && compileToken ? compileToken(parse$1(ofMatch[2].trim()), copyOptions(options), context) : void 0;
			if (ofSelector === falseFunc) return falseFunc;
			if (nthCheck$1 === trueFunc && !ofSelector) return (element) => getElementParent(element, adapter) !== null && next(element);
			const shouldCount = ofSelector ? (_element, sibling) => ofSelector(sibling) : ofType ? (element, sibling) => adapter.getName(sibling) === adapter.getName(element) : trueFunc;
			if (reverse) return function nthLast(element) {
				if (ofSelector && !ofSelector(element)) return false;
				const siblings = adapter.getSiblings(element);
				let pos = 0;
				for (let index = siblings.length - 1; index >= 0; index--) {
					const sibling = siblings[index];
					if (equals(element, sibling)) break;
					if (adapter.isTag(sibling) && shouldCount(element, sibling)) pos++;
				}
				return nthCheck$1(pos) && next(element);
			};
			return function nth(element) {
				if (ofSelector && !ofSelector(element)) return false;
				const siblings = adapter.getSiblings(element);
				let pos = 0;
				for (const sibling of siblings) {
					if (equals(element, sibling)) break;
					if (adapter.isTag(sibling) && shouldCount(element, sibling)) pos++;
				}
				return nthCheck$1(pos) && next(element);
			};
		};
	}
	/**
	* Pre-compiled pseudo filters.
	*/
	var filters = {
		contains(next, text, options) {
			const { getText } = options.adapter;
			return cacheParentResults(next, options, (element) => getText(element).includes(text));
		},
		icontains(next, text, options) {
			const itext = text.toLowerCase();
			const { getText } = options.adapter;
			return cacheParentResults(next, options, (element) => getText(element).toLowerCase().includes(itext));
		},
		"nth-child": compileNth(false, false),
		"nth-last-child": compileNth(true, false),
		"nth-of-type": compileNth(false, true),
		"nth-last-of-type": compileNth(true, true),
		root(next, _rule, { adapter }) {
			return (element) => getElementParent(element, adapter) === null && next(element);
		},
		scope(next, rule, options, context) {
			const { equals } = options;
			if (!context || context.length === 0) return filters["root"](next, rule, options);
			if (context.length === 1) return (element) => equals(context[0], element) && next(element);
			return (element) => context.includes(element) && next(element);
		},
		lang(next, code, { adapter }) {
			const ranges = code.split(",").map((r) => r.trim()).filter((r) => r.length > 0).map((r) => r.replace(/^['"]|['"]$/g, "").toLowerCase().split("-"));
			return function lang(element) {
				let node = element;
				while (node != null) {
					var _adapter$getAttribute;
					const value = (_adapter$getAttribute = adapter.getAttributeValue(node, "xml:lang")) !== null && _adapter$getAttribute !== void 0 ? _adapter$getAttribute : adapter.getAttributeValue(node, "lang");
					if (value != null) {
						if (!value) return ranges.some((r) => r[0] === "") && next(element);
						const tag = value.toLowerCase().split("-");
						return ranges.some((r) => extendedFilter(tag, r)) && next(element);
					}
					const parent = adapter.getParent(node);
					node = parent != null && adapter.isTag(parent) ? parent : null;
				}
				return ranges.some((r) => r[0] === "") && next(element);
			};
		},
		hover: dynamicStatePseudo("isHovered"),
		visited: dynamicStatePseudo("isVisited"),
		active: dynamicStatePseudo("isActive")
	};
	/**
	* Dynamic state pseudos. These depend on optional Adapter methods.
	* @param name The name of the adapter method to call.
	* @returns Pseudo for the `filters` object.
	*/
	function dynamicStatePseudo(name) {
		return function dynamicPseudo(next, _rule, { adapter }) {
			const filterFunction = adapter[name];
			if (typeof filterFunction !== "function") return falseFunc;
			return function active(element) {
				return filterFunction(element) && next(element);
			};
		};
	}
	// node_modules/css-select/dist/pseudo-selectors/pseudos.js
	/**
	* CSS limits the characters considered as whitespace to space, tab & line
	* feed. We add carriage returns as htmlparser2 doesn't normalize them to
	* line feeds.
	* @see {@link https://www.w3.org/TR/css-text-3/#white-space}
	*/
	var isDocumentWhiteSpace = /^[ \t\r\n]*$/;
	/** Runtime pseudo selector implementations. */
	var pseudos = {
		empty(element, { adapter }) {
			const children = adapter.getChildren(element);
			return children.every((element) => !adapter.isTag(element)) && children.every((element) => isDocumentWhiteSpace.test(adapter.getText(element)));
		},
		"first-child"(element, { adapter, equals }) {
			if (adapter.prevElementSibling) return adapter.prevElementSibling(element) == null;
			const firstChild = adapter.getSiblings(element).find((sibling) => adapter.isTag(sibling));
			return firstChild != null && equals(element, firstChild);
		},
		"last-child"(element, { adapter, equals }) {
			const siblings = adapter.getSiblings(element);
			for (let index = siblings.length - 1; index >= 0; index--) {
				if (equals(element, siblings[index])) return true;
				if (adapter.isTag(siblings[index])) break;
			}
			return false;
		},
		"first-of-type"(element, { adapter, equals }) {
			const siblings = adapter.getSiblings(element);
			const elementName = adapter.getName(element);
			for (const currentSibling of siblings) {
				if (equals(element, currentSibling)) return true;
				if (adapter.isTag(currentSibling) && adapter.getName(currentSibling) === elementName) break;
			}
			return false;
		},
		"last-of-type"(element, { adapter, equals }) {
			const siblings = adapter.getSiblings(element);
			const elementName = adapter.getName(element);
			for (let index = siblings.length - 1; index >= 0; index--) {
				const currentSibling = siblings[index];
				if (equals(element, currentSibling)) return true;
				if (adapter.isTag(currentSibling) && adapter.getName(currentSibling) === elementName) break;
			}
			return false;
		},
		"only-of-type"(element, { adapter, equals }) {
			const elementName = adapter.getName(element);
			return adapter.getSiblings(element).every((sibling) => equals(element, sibling) || !adapter.isTag(sibling) || adapter.getName(sibling) !== elementName);
		},
		"only-child"(element, { adapter, equals }) {
			return adapter.getSiblings(element).every((sibling) => equals(element, sibling) || !adapter.isTag(sibling));
		}
	};
	/**
	* Validate pseudo selector argument arity.
	* @param pseudoClassCondition Pseudo-function implementation to wrap.
	* @param name Name of the pseudo selector.
	* @param subselect Subselector passed to the pseudo-function.
	* @param argumentIndex Index of the argument parser to apply.
	*/
	function verifyPseudoArguments(pseudoClassCondition, name, subselect, argumentIndex) {
		if (subselect === null) {
			if (pseudoClassCondition.length > argumentIndex) throw new Error(`Pseudo-class :${name} requires an argument`);
		} else if (pseudoClassCondition.length === argumentIndex) throw new Error(`Pseudo-class :${name} doesn't have any arguments`);
	}
	// node_modules/css-select/dist/helpers/selectors.js
	/**
	* Check whether a selector token performs traversal.
	* @param token Selector token(s) to compile.
	*/
	function isTraversal(token) {
		return token.type === "_flexibleDescendant" || isTraversal$1(token);
	}
	/**
	* Sort the parts of the passed selector, as there is potential for
	* optimization (some types of selectors are faster than others).
	* @param array Selector to sort
	*/
	function sortRules(array) {
		const ratings = array.map(getQuality);
		for (let index = 1; index < array.length; index++) {
			const procNew = ratings[index];
			if (procNew < 0) continue;
			for (let currentIndex = index; currentIndex > 0 && procNew < ratings[currentIndex - 1]; currentIndex--) {
				const token = array[currentIndex];
				array[currentIndex] = array[currentIndex - 1];
				array[currentIndex - 1] = token;
				ratings[currentIndex] = ratings[currentIndex - 1];
				ratings[currentIndex - 1] = procNew;
			}
		}
	}
	function getAttributeQuality(token) {
		switch (token.action) {
			case AttributeAction.Exists: return 10;
			case AttributeAction.Equals: return token.name === "id" ? 9 : 8;
			case AttributeAction.Not: return 7;
			case AttributeAction.Start: return 6;
			case AttributeAction.End: return 6;
			case AttributeAction.Any: return 5;
			case AttributeAction.Hyphen: return 4;
			case AttributeAction.Element: return 3;
		}
	}
	/**
	* Determine the quality of the passed token. The higher the number, the
	* faster the token is to execute.
	* @param token Token to get the quality of.
	* @returns The token's quality.
	*/
	function getQuality(token) {
		switch (token.type) {
			case SelectorType.Universal: return 50;
			case SelectorType.Tag: return 30;
			case SelectorType.Attribute: return Math.floor(getAttributeQuality(token) / (token.ignoreCase ? 2 : 1));
			case SelectorType.Pseudo: return token.data ? token.name === "has" || token.name === "contains" || token.name === "icontains" ? 0 : Array.isArray(token.data) ? Math.max(0, Math.min(...token.data.map((d) => Math.min(...d.map(getQuality))))) : 2 : 3;
			default: return -1;
		}
	}
	/**
	* Check whether a token or nested token includes `:scope`.
	* @param t Selector token under inspection.
	*/
	function includesScopePseudo(t) {
		return t.type === SelectorType.Pseudo && (t.name === "scope" || Array.isArray(t.data) && t.data.some((data) => data.some(includesScopePseudo)));
	}
	// node_modules/css-select/dist/pseudo-selectors/subselects.js
	/** Used as a placeholder for :has. Will be replaced with the actual element. */
	var PLACEHOLDER_ELEMENT = {};
	/**
	* Check if the selector has any properties that rely on the current element.
	* If not, we can cache the result of the selector.
	*
	* We can't cache selectors that start with a traversal (e.g. `>`, `+`, `~`),
	* or include a `:scope`.
	* @param selector - The selector to check.
	* @returns Whether the selector has any properties that rely on the current element.
	*/
	function hasDependsOnCurrentElement(selector) {
		return selector.some((sel) => sel.length > 0 && (isTraversal(sel[0]) || sel.some(includesScopePseudo)));
	}
	var is = (next, token, options, context, compileToken) => {
		const compiledToken = compileToken(token, copyOptions(options), context);
		return compiledToken === trueFunc ? next : compiledToken === falseFunc ? falseFunc : (element) => compiledToken(element) && next(element);
	};
	/** Pseudo selectors that compile nested selectors. */
	var subselects = {
		is,
		/**
		* `:matches` and `:where` are aliases for `:is`.
		*/
		matches: is,
		where: is,
		not(next, token, options, context, compileToken) {
			const compiledToken = compileToken(token, copyOptions(options), context);
			return compiledToken === falseFunc ? next : compiledToken === trueFunc ? falseFunc : (element) => !compiledToken(element) && next(element);
		},
		has(next, subselect, options, _context, compileToken) {
			const { adapter } = options;
			const copiedOptions = copyOptions(options);
			copiedOptions.relativeSelector = true;
			const context = subselect.some((s) => s.some(isTraversal)) ? [PLACEHOLDER_ELEMENT] : void 0;
			const skipCache = hasDependsOnCurrentElement(subselect);
			const compiled = compileToken(subselect, copiedOptions, context);
			if (compiled === falseFunc) return falseFunc;
			if (context && compiled !== trueFunc) return skipCache ? (element) => {
				if (!next(element)) return false;
				context[0] = element;
				const childs = adapter.getChildren(element);
				return findOne(compiled, compiled.shouldTestNextSiblings ? [...childs, ...getNextSiblings(element, adapter)] : childs, options) !== null;
			} : cacheParentResults(next, options, (element) => {
				context[0] = element;
				return findOne(compiled, adapter.getChildren(element), options) !== null;
			});
			const hasOne = (element) => findOne(compiled, adapter.getChildren(element), options) !== null;
			return skipCache ? (element) => next(element) && hasOne(element) : cacheParentResults(next, options, hasOne);
		}
	};
	// node_modules/css-select/dist/pseudo-selectors/index.js
	/**
	* Compile a pseudo selector into an executable query function.
	* @param next Matcher to run after this matcher succeeds.
	* @param selector Selector used to match elements.
	* @param options Options that control this operation.
	* @param context Context nodes used to scope selector matching.
	* @param compileToken Function used to compile nested selector tokens.
	*/
	function compilePseudoSelector(next, selector, options, context, compileToken) {
		var _options$pseudos;
		const { name, data } = selector;
		if (Array.isArray(data)) {
			if (!(name in subselects)) throw new Error(`Unknown pseudo-class :${name}(${data})`);
			return subselects[name](next, data, options, context, compileToken);
		}
		const userPseudo = (_options$pseudos = options.pseudos) === null || _options$pseudos === void 0 ? void 0 : _options$pseudos[name];
		const stringPseudo = typeof userPseudo === "string" ? userPseudo : aliases[name];
		if (typeof stringPseudo === "string") {
			if (data != null) throw new Error(`Pseudo ${name} doesn't have any arguments`);
			const alias = parse$1(stringPseudo);
			return subselects["is"](next, alias, options, context, compileToken);
		}
		if (typeof userPseudo === "function") {
			verifyPseudoArguments(userPseudo, name, data, 1);
			return (element) => userPseudo(element, data) && next(element);
		}
		if (name in filters) return filters[name](next, data, options, context, compileToken);
		if (name in pseudos) {
			const pseudo = pseudos[name];
			verifyPseudoArguments(pseudo, name, data, 2);
			return (element) => pseudo(element, options, data) && next(element);
		}
		throw new Error(`Unknown pseudo-class :${name}`);
	}
	// node_modules/css-select/dist/general.js
	/**
	* Compile a single selector token.
	* @param next Matcher to run after this matcher succeeds.
	* @param selector Selector used to match elements.
	* @param options Options that control this operation.
	* @param context Context nodes used to scope selector matching.
	* @param compileToken Function used to compile nested selector tokens.
	* @param hasExpensiveSubselector Whether the selector contains expensive subselectors.
	*/
	function compileGeneralSelector(next, selector, options, context, compileToken, hasExpensiveSubselector) {
		const { adapter, equals, cacheResults } = options;
		switch (selector.type) {
			case SelectorType.PseudoElement: throw new Error("Pseudo-elements are not supported by css-select");
			case SelectorType.ColumnCombinator: throw new Error("Column combinators are not yet supported by css-select");
			case SelectorType.Attribute:
				if (selector.namespace != null) throw new Error("Namespaced attributes are not yet supported by css-select");
				if (!options.xmlMode || options.lowerCaseAttributeNames) selector.name = selector.name.toLowerCase();
				return attributeRules[selector.action](next, selector, options);
			case SelectorType.Pseudo: return compilePseudoSelector(next, selector, options, context, compileToken);
			case SelectorType.Tag: {
				if (selector.namespace != null) throw new Error("Namespaced tag names are not yet supported by css-select");
				let { name } = selector;
				if (!options.xmlMode || options.lowerCaseTags) name = name.toLowerCase();
				return function tag(element) {
					return adapter.getName(element) === name && next(element);
				};
			}
			case SelectorType.Descendant: {
				if (!hasExpensiveSubselector || cacheResults === false || typeof WeakMap === "undefined") return function descendant(element) {
					let current = element;
					while (current = getElementParent(current, adapter)) if (next(current)) return true;
					return false;
				};
				const resultCache = /* @__PURE__ */ new WeakMap();
				return function cachedDescendant(element) {
					let current = element;
					let result;
					while (current = getElementParent(current, adapter)) {
						const cached = resultCache.get(current);
						if (cached === void 0) {
							var _result;
							(_result = result) !== null && _result !== void 0 || (result = { matches: false });
							result.matches = next(current);
							resultCache.set(current, result);
							if (result.matches) return true;
						} else {
							if (result) result.matches = cached.matches;
							return cached.matches;
						}
					}
					return false;
				};
			}
			case "_flexibleDescendant": return function flexibleDescendant(element) {
				let current = element;
				do {
					if (next(current)) return true;
					current = getElementParent(current, adapter);
				} while (current);
				return false;
			};
			case SelectorType.Parent: return function parent(element) {
				return adapter.getChildren(element).some((element) => adapter.isTag(element) && next(element));
			};
			case SelectorType.Child: return function child(element) {
				const parent = getElementParent(element, adapter);
				return parent !== null && next(parent);
			};
			case SelectorType.Sibling: return function sibling(element) {
				const siblings = adapter.getSiblings(element);
				for (const currentSibling of siblings) {
					if (equals(element, currentSibling)) break;
					if (adapter.isTag(currentSibling) && next(currentSibling)) return true;
				}
				return false;
			};
			case SelectorType.Adjacent:
				if (adapter.prevElementSibling) return function adjacent(element) {
					const previous = adapter.prevElementSibling(element);
					return previous != null && next(previous);
				};
				return function adjacent(element) {
					const siblings = adapter.getSiblings(element);
					let lastElement;
					for (const currentSibling of siblings) {
						if (equals(element, currentSibling)) break;
						if (adapter.isTag(currentSibling)) lastElement = currentSibling;
					}
					return !!lastElement && next(lastElement);
				};
			case SelectorType.Universal:
				if (selector.namespace != null && selector.namespace !== "*") throw new Error("Namespaced universal selectors are not yet supported by css-select");
				return next;
		}
	}
	// node_modules/css-select/dist/compile.js
	var DESCENDANT_TOKEN = { type: SelectorType.Descendant };
	var FLEXIBLE_DESCENDANT_TOKEN = { type: "_flexibleDescendant" };
	var SCOPE_TOKEN = {
		type: SelectorType.Pseudo,
		name: "scope",
		data: null
	};
	function absolutize(token, { adapter }, context) {
		const hasContext = !!(context === null || context === void 0 ? void 0 : context.every((element) => element === PLACEHOLDER_ELEMENT || adapter.isTag(element) && getElementParent(element, adapter) !== null));
		for (const t of token) {
			if (t.length > 0 && isTraversal(t[0]) && t[0].type !== SelectorType.Descendant) {} else if (hasContext && !t.some(includesScopePseudo)) t.unshift(DESCENDANT_TOKEN);
			else continue;
			t.unshift(SCOPE_TOKEN);
		}
	}
	/**
	* Compile a parsed selector token into an executable query function.
	* @param token Selector token(s) to compile.
	* @param options Options that control this operation.
	* @param compilationContext Compilation context for relative selector handling.
	*/
	function compileToken(token, options, compilationContext) {
		for (const rules of token) sortRules(rules);
		const { context = compilationContext, rootFunc: rootFunction = trueFunc } = options;
		const isArrayContext = Array.isArray(context);
		const finalContext = context && (Array.isArray(context) ? context : [context]);
		if (options.relativeSelector !== false) absolutize(token, options, finalContext);
		else if (token.some((t) => t.length > 0 && isTraversal(t[0]))) throw new Error("Relative selectors are not allowed when the `relativeSelector` option is disabled");
		let shouldTestNextSiblings = false;
		let query = falseFunc;
		combineLoop: for (const rules of token) {
			if (rules.length >= 2) {
				const [first, second] = rules;
				if (first.type !== SelectorType.Pseudo || first.name !== "scope") {} else if (isArrayContext && second.type === SelectorType.Descendant) rules[1] = FLEXIBLE_DESCENDANT_TOKEN;
				else if (second.type === SelectorType.Adjacent || second.type === SelectorType.Sibling) shouldTestNextSiblings = true;
			}
			let next = rootFunction;
			let hasExpensiveSubselector = false;
			for (const rule of rules) {
				next = compileGeneralSelector(next, rule, options, finalContext, compileToken, hasExpensiveSubselector);
				if (getQuality(rule) === 0) hasExpensiveSubselector = true;
				if (next === falseFunc) continue combineLoop;
			}
			if (next === rootFunction) return rootFunction;
			query = query === falseFunc ? next : or(query, next);
		}
		query.shouldTestNextSiblings = shouldTestNextSiblings;
		return query;
	}
	function or(a, b) {
		return (element) => a(element) || b(element);
	}
	// node_modules/css-select/dist/index.js
	var defaultEquals = (a, b) => a === b;
	var defaultOptions = {
		adapter: _objectSpread2(_objectSpread2({}, dist_exports), {}, { isTag }),
		equals: defaultEquals
	};
	function convertOptionFormats(options) {
		var _finalOptions$adapter, _finalOptions$equals, _finalOptions$adapter2, _finalOptions$adapter3;
		const finalOptions = options !== null && options !== void 0 ? options : defaultOptions;
		(_finalOptions$adapter = finalOptions.adapter) !== null && _finalOptions$adapter !== void 0 || (finalOptions.adapter = defaultOptions.adapter);
		(_finalOptions$equals = finalOptions.equals) !== null && _finalOptions$equals !== void 0 || (finalOptions.equals = (_finalOptions$adapter2 = (_finalOptions$adapter3 = finalOptions.adapter) === null || _finalOptions$adapter3 === void 0 ? void 0 : _finalOptions$adapter3.equals) !== null && _finalOptions$adapter2 !== void 0 ? _finalOptions$adapter2 : defaultEquals);
		return finalOptions;
	}
	/**
	* Compiles a selector to an executable function.
	*
	* The returned function checks if each passed node is an element. Use
	* `_compileUnsafe` to skip this check.
	* @param selector Selector to compile.
	* @param options Compilation options.
	* @param context Optional context for the selector.
	*/
	function compile(selector, options, context) {
		const convertedOptions = convertOptionFormats(options);
		const next = _compileUnsafe(selector, convertedOptions, context);
		return next === falseFunc ? falseFunc : (element) => convertedOptions.adapter.isTag(element) && next(element);
	}
	/**
	* Like `compile`, but does not add a check if elements are tags.
	* @param selector Selector used to match elements.
	* @param options Options that control this operation.
	* @param context Context nodes used to scope selector matching.
	*/
	function _compileUnsafe(selector, options, context) {
		return compileToken(typeof selector === "string" ? parse$1(selector) : selector, convertOptionFormats(options), context);
	}
	// src/html/css/css-cascade.ts
	/**
	* CSS's cascade: the values each element's properties are given, by the style sheets' rules that match it, the styles
	* its attributes stand for, such as `align`, and its `style` attribute, with the most important first.
	*
	* Rules are matched with css-select. A rule whose selector it can't match, such as one with `::before` or `:hover`, is
	* left out, as it styles no element of the document.
	*
	* @module
	*/
	/**
	* Where a declaration comes from, from the least important: a browser's own style sheet, the styles an element's
	* attributes stand for, such as `align` and `bgcolor`, the document's style sheets, and the element's `style`
	*/
	var Origin = {
		UserAgent: 0,
		Presentational: 1,
		Author: 2,
		Inline: 3
	};
	var ID = 1e6;
	var CLASS = 1e3;
	var TYPE = 1;
	var NESTING = "-docx-nesting";
	var NESTING_SELECTOR = /\\[^]|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|&/g;
	/**
	* A nested rule's selector, with its `&`s read. One that starts with a combinator, or has no `&`, has one before it:
	* https://www.w3.org/TR/css-nesting-1/#syntax
	*/
	var readNesting = (selector) => {
		const read = selector.replace(NESTING_SELECTOR, (text) => text === "&" ? `:${NESTING}` : text);
		return read === selector || /^\s*[>+~]/.test(read) ? `:${NESTING} ${read}` : read;
	};
	/** The selectors in the list of an `:nth-child(2n + 1 of .a, .b)`, which css-what gives as text, so it's read as css-select does */
	var nthListOf = ({ name, data }) => {
		const list = name === "nth-child" || name === "nth-last-child" ? new RegExp("^.+?\\s+of\\s+(.+)$", "is").exec(String(data)) : null;
		return list ? parse$1(list[1]) : [];
	};
	/**
	* A selector's specificity, as one number: its ids, then its classes, attributes and pseudo-classes, then its types.
	* `nesting` is that of an `&`
	*/
	var specificityOf = (selector, nesting = 0) => selector.reduce((total, token) => {
		switch (token.type) {
			case "attribute": return total + (token.name === "id" && token.action === "equals" ? ID : CLASS);
			case "pseudo":
				if (token.name === "where") return total;
				if (token.name === NESTING) return total + nesting;
				if (Array.isArray(token.data)) return total + Math.max(...token.data.map((data) => specificityOf(data, nesting)));
				return total + CLASS + Math.max(0, ...nthListOf(token).map((data) => specificityOf(data, nesting)));
			case "tag": return total + TYPE;
			default: return total;
		}
	}, 0);
	/** A layer's rank, which adds the layer, and those it is in, after the ones named before it */
	var rankOf = (path, outermost) => {
		let siblings = outermost;
		return path.map((written) => {
			var _siblings$get;
			const name = typeof written === "string" ? readAllEscapes(written) : written;
			const layer = (_siblings$get = siblings.get(name)) !== null && _siblings$get !== void 0 ? _siblings$get : {
				index: siblings.size,
				layers: /* @__PURE__ */ new Map()
			};
			siblings.set(name, layer);
			siblings = layer.layers;
			return layer.index;
		});
	};
	/** A rule's selectors, each with its specificity. Those that can't be read, or match no element, such as `::before`, are left out */
	var selectorsOf = ({ selectors, parent }, nesting) => splitTopLevel(selectors, ",").flatMap((text) => {
		try {
			return parse$1(parent && text.trim() !== "" ? readNesting(text) : text).filter((selector) => !selector.some((token) => token.type === "pseudo-element")).map((selector) => ({
				selector,
				specificity: specificityOf(selector, nesting === null || nesting === void 0 ? void 0 : nesting.specificity)
			}));
		} catch (_unused) {
			return [];
		}
	});
	/** What tells whether a selector matches an element. It is undefined for one that css-select can't match */
	var matcherOf = (selector, nesting) => {
		try {
			return compile([selector], {
				xmlMode: false,
				pseudos: nesting && { [NESTING]: nesting.matches }
			});
		} catch (_unused2) {
			return;
		}
	};
	/** What an `&` in the rules nested in a rule stands for, which is worked out once, and once for each element */
	var nestingOf = (rule, nestings) => {
		const known = nestings.get(rule);
		if (known) return known;
		const outer = rule.parent && nestingOf(rule.parent, nestings);
		const selectors = selectorsOf(rule, outer);
		const matchers = selectors.flatMap(({ selector }) => {
			var _matcherOf;
			return (_matcherOf = matcherOf(selector, outer)) !== null && _matcherOf !== void 0 ? _matcherOf : [];
		});
		const matched = /* @__PURE__ */ new WeakMap();
		const nesting = {
			matches: (element) => {
				var _matched$get;
				const isMatched = (_matched$get = matched.get(element)) !== null && _matched$get !== void 0 ? _matched$get : matchers.some((matches) => matches(element));
				if (outer) matched.set(element, isMatched);
				return isMatched;
			},
			specificity: selectors.reduce((most, { specificity }) => Math.max(most, specificity), 0)
		};
		nestings.set(rule, nesting);
		return nesting;
	};
	/** Compiles the style rules of style sheets, in order, each selector of a rule on its own, as each has a specificity */
	var compileRules = (styleSheets, firstOrder) => {
		let order = firstOrder;
		const layers = /* @__PURE__ */ new Map();
		const nestings = /* @__PURE__ */ new Map();
		return styleSheets.flatMap(({ css, origin }) => parseStyleSheet(css).flatMap((rule) => {
			order++;
			const layer = rankOf(rule.layer, layers);
			const ruleOrder = order;
			const nesting = rule.parent && nestingOf(rule.parent, nestings);
			return selectorsOf(rule, nesting).flatMap(({ selector, specificity }) => {
				const matches = matcherOf(selector, nesting);
				return matches ? [{
					matches,
					origin,
					layer,
					specificity,
					order: ruleOrder,
					declarations: rule.declarations
				}] : [];
			});
		}));
	};
	var DECLARATIONS = 1e5;
	/**
	* Whether a layer is more important than another: a later layer is, and what is in no layer, or not in one of the
	* layers inside a layer, is more important than what is
	*/
	var compareLayers = (a, b) => {
		var _b$depth, _a$depth;
		const depth = Array.from({ length: Math.max(a.length, b.length) }).findIndex((_, index) => a[index] !== b[index]);
		return depth === -1 ? 0 : ((_b$depth = b[depth]) !== null && _b$depth !== void 0 ? _b$depth : 1e400) - ((_a$depth = a[depth]) !== null && _a$depth !== void 0 ? _a$depth : 1e400);
	};
	/** Whether a candidate is more important than another: `!important`, then its origin, layer, specificity and order */
	var compareCandidates = (a, b) => Number(b.declaration.important) - Number(a.declaration.important) || b.origin - a.origin || (a.declaration.important ? compareLayers(b.layer, a.layer) : compareLayers(a.layer, b.layer)) || b.specificity - a.specificity || b.order - a.order;
	var LONGEST_VALUE = 65536;
	var DEEPEST_REFERENCE = 256;
	var DEEPEST_FALLBACK = 32;
	var BEFORE_WORD = " 	\n\r\f(,/";
	var AFTER_WORD = " 	\n\r\f),/";
	var LONE_SIGN = /^(?:\+(?!\.?\d)|-(?![\w.\u0080-\uffff\\-]))/;
	var NO_SPACE = "\0";
	/**
	* A value with each `var()` replaced by the custom property's value, or its fallback when the element has no such
	* property, or undefined when it has neither, as the value is then invalid, as is one longer than browsers allow.
	*
	* What replaces a `var()` is words of its own, whatever is next to it, so it gets a space on each side that needs one:
	* `var(--gap)0` is `1em 0` when `--gap` is `1em`. A `+` or `-` right next to it gets `NO_SPACE`, as it isn't the same as
	* one with a space. In a string there are no `var()`s, and `-var()` is another function.
	*
	* @param value - The value, such as `1px solid var(--border-color, black)`
	* @param variableOf - The value of each of the element's custom properties, by its name, with its own `var()`s replaced
	* @param depth - How many fallbacks the value is in
	*/
	var replaceVariables = (value, variableOf, depth = 0) => {
		const names = /"(?:[^"\\\n]+|\\[^])*"?|'(?:[^'\\\n]+|\\[^])*'?|(?:[\w\u0080-\uffff#-]+|\\(?:[0-9a-f]{1,6}[ \t\r\n\f]?|[^]))+\(?/gi;
		let substituted = "";
		let from = 0;
		for (let match = names.exec(value); match; match = names.exec(value)) {
			var _variableOf;
			if (readAllEscapes(match[0]).toLowerCase() !== "var(") continue;
			const start = match.index + match[0].length;
			const end = indexOfTopLevel(value, start, ")");
			const inside = value.slice(start, end);
			const comma = indexOfTopLevel(inside, 0, ",");
			const replacement = (_variableOf = variableOf(inside.slice(0, comma).trim())) !== null && _variableOf !== void 0 ? _variableOf : comma < inside.length && depth < DEEPEST_FALLBACK ? replaceVariables(inside.slice(comma + 1).trim(), variableOf, depth + 1) : void 0;
			if (replacement === void 0) return;
			const before = match.index === from || BEFORE_WORD.includes(value[match.index - 1]) ? "" : value[match.index - 1] === "+" ? NO_SPACE : " ";
			const next = value.slice(end + 1, end + 4);
			const after = next === "" || AFTER_WORD.includes(next[0]) ? "" : LONE_SIGN.test(next) ? NO_SPACE : " ";
			substituted += value.slice(from, match.index) + before + replacement + after;
			if (substituted.length > LONGEST_VALUE) return;
			from = end + 1;
			names.lastIndex = from;
		}
		substituted += value.slice(from);
		return substituted.length > LONGEST_VALUE ? void 0 : substituted;
	};
	/**
	* The value of a property with each `var()` replaced, or undefined when it is invalid: also with a `+` or `-` right next to
	* a `var()`, here or in a custom property, as a `calc()` needs spaces around them, and no other value has them.
	*
	* @param value - The value, such as `1px solid var(--border-color, black)`
	* @param variableOf - The value of each of the element's custom properties, by its name, with its own `var()`s replaced
	*/
	var substituteVariables = (value, variableOf) => {
		const substituted = replaceVariables(value, variableOf);
		return (substituted === null || substituted === void 0 ? void 0 : substituted.includes(NO_SPACE)) ? void 0 : substituted;
	};
	/**
	* The custom properties an element has: those it inherits, and its own, whose `var()`s are worked out with each other,
	* each once. Those that refer to each other in a cycle are invalid, and left out, as are those more than 256 references
	* deep, those longer than browsers allow, and those that are `initial`. One that is `inherit`, `unset` or `revert` is
	* the one it inherits.
	*/
	var customPropertiesOf = (own, inherited) => {
		const resolved = /* @__PURE__ */ new Map();
		const resolving = [];
		const cyclic = /* @__PURE__ */ new Set();
		const resolve = (name) => {
			const value = own.get(name);
			if (value === void 0) return inherited.get(name);
			if (isCssWideKeyword(value)) return value.trim().toLowerCase() === "initial" ? void 0 : inherited.get(name);
			if (resolved.has(name)) return resolved.get(name);
			const index = resolving.indexOf(name);
			if (index !== -1) {
				for (const member of resolving.slice(index)) cyclic.add(member);
				return;
			}
			if (resolving.length >= DEEPEST_REFERENCE) return;
			resolving.push(name);
			const substituted = replaceVariables(value, resolve);
			resolving.pop();
			const result = cyclic.has(name) ? void 0 : substituted;
			resolved.set(name, result);
			return result;
		};
		return new Map([.../* @__PURE__ */ new Set([...inherited.keys(), ...own.keys()])].flatMap((name) => {
			const value = resolve(name);
			return value === void 0 ? [] : [[name, value]];
		}));
	};
	/**
	* Creates the cascade of a document: its style sheets' rules, after a browser's own, are compiled once, and matched
	* against each element it is asked for.
	*
	* @param userAgentStyleSheet - The styles a browser gives elements of its own
	* @param styleSheets - The document's style sheets, in order
	* @param presentationalHints - The declarations an element's attributes stand for, such as `align="center"`
	*/
	var createCascade = (userAgentStyleSheet, styleSheets, presentationalHints) => {
		const rules = [...userAgentStyleSheet, ...compileRules(styleSheets.map((css) => ({
			css,
			origin: Origin.Author
		})), 1e6)];
		return (element, inherited) => {
			var _element$attribs$styl;
			const candidates = [
				...rules.filter((rule) => rule.matches(element)).flatMap(({ declarations, origin, layer, specificity, order }) => declarations.map((declaration, index) => ({
					declaration,
					origin,
					layer,
					specificity,
					order: order + index / DECLARATIONS
				}))),
				...presentationalHints(element).map((declaration, order) => ({
					declaration,
					origin: Origin.Presentational,
					layer: [],
					specificity: 0,
					order
				})),
				...parseDeclarations((_element$attribs$styl = element.attribs.style) !== null && _element$attribs$styl !== void 0 ? _element$attribs$styl : "").map((declaration, order) => ({
					declaration,
					origin: Origin.Inline,
					layer: [],
					specificity: 0,
					order
				}))
			].sort(compareCandidates);
			const custom = /* @__PURE__ */ new Map();
			for (const { declaration } of candidates) if (declaration.property.startsWith("--") && !custom.has(declaration.property)) custom.set(declaration.property, declaration.value);
			const customProperties = customPropertiesOf(custom, inherited);
			const values = /* @__PURE__ */ new Map();
			const rightToLeftValues = /* @__PURE__ */ new Map();
			for (const { declaration } of candidates) {
				var _ref;
				const value = declaration.property.startsWith("--") ? void 0 : substituteVariables(declaration.value, (name) => customProperties.get(name));
				for (const [property, longhandValue] of (_ref = (value === null || value === void 0 ? void 0 : value.trim()) ? expandShorthand(declaration.property, value) : void 0) !== null && _ref !== void 0 ? _ref : []) {
					var _values$get, _rightToLeftValues$ge;
					values.set(property, [...(_values$get = values.get(property)) !== null && _values$get !== void 0 ? _values$get : [], longhandValue]);
					const rightToLeftProperty = declaration.property.includes("-inline") ? property.replace(/left|right/, (side) => side === "left" ? "right" : "left") : property;
					rightToLeftValues.set(rightToLeftProperty, [...(_rightToLeftValues$ge = rightToLeftValues.get(rightToLeftProperty)) !== null && _rightToLeftValues$ge !== void 0 ? _rightToLeftValues$ge : [], longhandValue]);
				}
			}
			return {
				values,
				rightToLeftValues,
				customProperties
			};
		};
	};
	/** Compiles a browser's own style sheet */
	var compileUserAgentStyleSheet = (css) => compileRules([{
		css,
		origin: Origin.UserAgent
	}], 0);
	// src/html/css/presentational-hints.ts
	/** A dimension attribute's length, such as `width="200"` (pixels) or `width="50%"`, or undefined if it has none */
	var dimensionOf = (value) => {
		const match = /^\s*(\d+(?:\.\d+)?)\s*(%?)/.exec(value !== null && value !== void 0 ? value : "");
		return match ? `${match[1]}${match[2] === "%" ? "%" : "px"}` : void 0;
	};
	/**
	* An attribute's colour, which HTML reads in its own way rather than as CSS does: a colour's name, or hex digits with or
	* without a `#`, such as `bgcolor="eeeeee"`. It reads anything else as hex digits too, with a 0 for each character that
	* isn't one, except `transparent` and an empty value, which are no colour. The system colour `windowtext`, which CSS
	* reads, isn't a colour's name here.
	*
	* @see https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#rules-for-parsing-a-legacy-colour-value
	*/
	var colorOf = (value) => {
		var _exec$, _exec;
		const text = (_exec$ = (_exec = /[^\t\n\f\r ](?:[^]*[^\t\n\f\r ])?/.exec(value !== null && value !== void 0 ? value : "")) === null || _exec === void 0 ? void 0 : _exec[0]) !== null && _exec$ !== void 0 ? _exec$ : "";
		if (!value || /^transparent$/i.test(text)) return;
		if (/^#[\da-f]{3}$/i.test(text) || /^(?!windowtext$)[a-z]+$/i.test(text) && typeof parseColor(text) === "object") return text;
		const digits = text.replace(/[\u{10000}-\u{10ffff}]/gu, "00").slice(0, 128).replace(/^#/, "").replace(/[^\da-f]/gi, "0");
		const third = Math.max(Math.ceil(digits.length / 3), 1);
		const channels = [
			0,
			1,
			2
		].map((index) => digits.padEnd(third * 3, "0").slice(index * third, (index + 1) * third).slice(-8));
		const zeros = Math.min(...channels.map((channel) => channel.search(/[^0]|$/)), Math.max(channels[0].length - 2, 0));
		return `#${channels.map((channel) => channel.slice(zeros, zeros + 2).padStart(2, "0")).join("")}`;
	};
	var FONT_SIZES = [
		"x-small",
		"small",
		"medium",
		"large",
		"x-large",
		"xx-large",
		"xxx-large"
	];
	/** The size of `<font size>`: 1 to 7, or one more or less than 3 with a sign, kept within 1 to 7 */
	var fontSizeOf = (value) => {
		const match = /^\s*([+-]?)(\d+)/.exec(value);
		if (!match) return;
		const amount = Number(match[2]);
		const size = match[1] === "+" ? 3 + amount : match[1] === "-" ? 3 - amount : amount;
		return FONT_SIZES[Math.min(Math.max(size, 1), 7) - 1];
	};
	var LIST_TYPES = /* @__PURE__ */ new Map([
		["1", "decimal"],
		["a", "lower-alpha"],
		["A", "upper-alpha"],
		["i", "lower-roman"],
		["I", "upper-roman"],
		["disc", "disc"],
		["circle", "circle"],
		["square", "square"]
	]);
	var ALIGNED = /* @__PURE__ */ new Set([
		"p",
		"div",
		"h1",
		"h2",
		"h3",
		"h4",
		"h5",
		"h6",
		"caption",
		"td",
		"th",
		"tr",
		"thead",
		"tbody",
		"tfoot",
		"legend"
	]);
	var TABLE_PARTS = /* @__PURE__ */ new Set([
		"table",
		"thead",
		"tbody",
		"tfoot",
		"tr",
		"td",
		"th"
	]);
	var SIZED = /* @__PURE__ */ new Set([
		"table",
		"td",
		"th",
		"img",
		"col",
		"colgroup",
		"hr",
		"iframe",
		"video",
		"canvas"
	]);
	var HEIGHTS = /* @__PURE__ */ new Set([
		"table",
		"tr",
		"td",
		"th",
		"img",
		"iframe",
		"video",
		"canvas"
	]);
	/** The table a cell is in */
	var tableOf = (cell) => {
		var _ancestor;
		let ancestor = cell.parent;
		while (ancestor && (ancestor.type !== "tag" || ancestor.name !== "table")) ancestor = ancestor.parent;
		return (_ancestor = ancestor) !== null && _ancestor !== void 0 ? _ancestor : void 0;
	};
	/** Whether a table has a border by its `border` attribute, which is a number of pixels, or 1 if it has no number */
	var tableBorderOf = (table) => {
		const { border } = table.attribs;
		return border === void 0 ? void 0 : Number(/^\s*(\d*)/.exec(border)[1] || "1");
	};
	var STRONG = new RegExp("[\\p{L}\\p{Nl}\\u061C\\u200E\\u200F]", "u");
	var RIGHT_TO_LEFT = new RegExp("[\\p{Script=Hebrew}\\p{Script=Arabic}\\p{Script=Syriac}\\p{Script=Thaana}\\p{Script=Nko}\\p{Script=Samaritan}\\p{Script=Mandaic}\\p{Script=Adlam}\\p{Script=Hanifi_Rohingya}\\u061C\\u200F]", "u");
	var DIRECTIONS = /^(?:ltr|rtl|auto)$/i;
	var WITHOUT_DIRECTION = /* @__PURE__ */ new Set([
		"bdi",
		"script",
		"style",
		"textarea"
	]);
	/**
	* The direction of `dir="auto"`, which a `<bdi>` with no `dir` has too: that of the first letter in the element, but for
	* those in elements whose direction is their own
	*
	* @see https://html.spec.whatwg.org/multipage/dom.html#auto-directionality
	*/
	var autoDirectionOf = (element) => {
		const { dir = "" } = element.attribs;
		if (!(element.name === "bdi" ? !/^(?:ltr|rtl)$/i.test(dir) : /^auto$/i.test(dir))) return;
		const text = textOf(element, { has: (node) => {
			var _node$attribs$dir;
			return node !== element && isElement(node) && (WITHOUT_DIRECTION.has(node.name) || DIRECTIONS.test((_node$attribs$dir = node.attribs.dir) !== null && _node$attribs$dir !== void 0 ? _node$attribs$dir : ""));
		} });
		const strong = STRONG.exec(text);
		return strong && RIGHT_TO_LEFT.test(strong[0]) ? "rtl" : "ltr";
	};
	/** A declaration if what it stands for is given, or none */
	var hint = (property, value) => value ? [{
		property,
		value,
		important: false
	}] : [];
	/** A table's or cell's border, from its table's `border` attribute */
	var borderHint = (border, width) => border === void 0 ? [] : hint("border", border === 0 ? "none" : `${width} solid`);
	/** The list type of a `type` attribute, whose case matters on an `<ol>`, as `a` and `A` are different */
	var listTypeOf = (name, type) => {
		var _type$trim, _LIST_TYPES$get;
		const trimmed = (_type$trim = type === null || type === void 0 ? void 0 : type.trim()) !== null && _type$trim !== void 0 ? _type$trim : "";
		return name === "ol" ? LIST_TYPES.get(trimmed) : (_LIST_TYPES$get = LIST_TYPES.get(trimmed)) !== null && _LIST_TYPES$get !== void 0 ? _LIST_TYPES$get : LIST_TYPES.get(trimmed.toLowerCase());
	};
	/**
	* The declarations an element's presentational attributes stand for.
	*/
	var presentationalHints = (element) => {
		var _attribs$align, _tableBorderOf;
		const { name, attribs } = element;
		const align = (_attribs$align = attribs.align) === null || _attribs$align === void 0 ? void 0 : _attribs$align.trim().toLowerCase();
		const textAlign = align === "middle" ? "center" : align;
		const alignsBlocks = textAlign !== "justify" && (name === "div" || name === "p" || TABLE_PARTS.has(name));
		const table = name === "td" || name === "th" ? tableOf(element) : void 0;
		return [
			...hint("text-align", ALIGNED.has(name) && [
				"left",
				"right",
				"center",
				"justify"
			].includes(textAlign !== null && textAlign !== void 0 ? textAlign : "") && `${alignsBlocks ? "-webkit-" : ""}${textAlign}`),
			...hint("margin-left", name === "table" && align === "center" && "auto"),
			...hint("margin-right", name === "table" && align === "center" && "auto"),
			...hint("float", (name === "img" || name === "table") && (align === "left" || align === "right") && align),
			...hint("vertical-align", TABLE_PARTS.has(name) && attribs.valign),
			...hint("background-color", (TABLE_PARTS.has(name) || name === "body") && colorOf(attribs.bgcolor)),
			...hint("width", SIZED.has(name) && dimensionOf(attribs.width)),
			...hint("height", HEIGHTS.has(name) && !(name === "img" && hasClass(element, "image_resized")) && dimensionOf(attribs.height)),
			...hint("white-space", (name === "td" || name === "th") && attribs.nowrap !== void 0 && "nowrap"),
			...name === "table" ? borderHint(tableBorderOf(element), `${tableBorderOf(element)}px`) : [],
			...hint("border-color", name === "table" && colorOf(attribs.bordercolor)),
			...table ? borderHint(tableBorderOf(table), "1px") : [],
			...hint("border-color", table && ((_tableBorderOf = tableBorderOf(table)) !== null && _tableBorderOf !== void 0 ? _tableBorderOf : 0) > 0 && "inherit"),
			...hint("padding", table && dimensionOf(table.attribs.cellpadding)),
			...hint("color", name === "font" && colorOf(attribs.color)),
			...hint("font-family", name === "font" && attribs.face),
			...hint("font-size", name === "font" && attribs.size !== void 0 && fontSizeOf(attribs.size)),
			...hint("list-style-type", (name === "ol" || name === "ul" || name === "li") && listTypeOf(name, attribs.type)),
			...hint("direction", autoDirectionOf(element))
		];
	};
	// src/html/css/user-agent-styles.ts
	/**
	* The styles docx/html gives HTML's elements before the document's own, as a browser's style sheet does.
	*
	* It gives elements what they mean, such as `<b>`'s bold and `<p>`'s being a block, but not a browser's sizes and
	* margins: paragraphs, headings and links are written in the Word document's own styles instead, so they look like the
	* rest of the document. Headings don't inherit a font size, as they have one of their own in a browser's too. Elements
	* that are never shown, such as `<script>`, aren't shown.
	*
	* It also has the styles of the classes rich-text editors write, which are in their own style sheets rather than in
	* the HTML they give, so their content looks as it did in the editor: CKEditor 5's markers, pens, text sizes, image
	* styles and table alignments, Quill's alignment, sizes, fonts and indents, and the lists of to-dos that TipTap, Lexical
	* and GitHub write, which have checkboxes rather than bullets. The line break that browsers add to what they copy is left
	* out.
	*
	* @module
	*/
	var USER_AGENT_STYLES = `
html, body, address, blockquote, center, dialog, div, figure, figcaption, footer, form, header, hr, legend, listing,
main, p, plaintext, pre, search, xmp, article, aside, h1, h2, h3, h4, h5, h6, hgroup, nav, section, dir, dd, dl, dt,
menu, ol, ul, details, summary, fieldset, optgroup {
    display: block;
}
li { display: list-item; }
button, meter, progress { display: inline-block; }
table { display: table; }
caption { display: table-caption; }
colgroup, col { display: none; }
thead, tbody, tfoot { display: table-row-group; }
tr { display: table-row; }
td, th { display: table-cell; }
thead, tbody, tfoot, tr { border-color: inherit; }
area, base, basefont, datalist, head, link, meta, noembed, noframes, param, script, style, template, title,
noscript, [hidden], dialog:not([open]) {
    display: none;
}

h1, h2, h3, h4, h5, h6 { font-size: initial; }
b, strong { font-weight: bold; }
i, em, cite, dfn, var, address { font-style: italic; }
u, ins { text-decoration: underline; }
s, strike, del { text-decoration: line-through; }
sub { vertical-align: sub; }
sup { vertical-align: super; }
small { font-size: smaller; }
big { font-size: larger; }
code, kbd, samp, tt, pre, listing, xmp, plaintext { font-family: monospace; }
pre, listing, xmp, plaintext { white-space: pre; }
textarea { white-space: pre-wrap; }
nobr { white-space: nowrap; }
center { text-align: -webkit-center; }
th { font-weight: bold; text-align: -docx-center; }
caption { text-align: center; }
blockquote { margin-left: 0.5in; margin-right: 0.5in; }
dd { margin-inline-start: 0.5in; }
ul { list-style-type: disc; }
ol { list-style-type: decimal; }
ul ul, ol ul, menu ul, ul menu, ol menu { list-style-type: circle; }
ul ul ul, ul ol ul, ol ul ul, ol ol ul, ul ul menu { list-style-type: square; }
menu, dir { list-style-type: disc; }
[dir="rtl" i] { direction: rtl; }
[dir="ltr" i] { direction: ltr; }
mark { background-color: yellow; }

.marker-yellow { background-color: #fdfd77; }
.marker-green { background-color: #62f962; }
.marker-pink { background-color: #fc7899; }
.marker-blue { background-color: #72ccfd; }
.pen-red { color: #e71313; background-color: transparent; }
.pen-green { color: #128a00; background-color: transparent; }
.text-tiny { font-size: 0.7em; }
.text-small { font-size: 0.85em; }
.text-big { font-size: 1.4em; }
.text-huge { font-size: 1.8em; }
img.image-style-side, img.image-style-align-right, .image-style-side img, .image-style-align-right img { float: right; }
img.image-style-align-left, .image-style-align-left img { float: left; }
figure.image { text-align: -webkit-center; }
.image.image-style-block-align-left { text-align: -webkit-left; }
.image.image-style-block-align-right { text-align: -webkit-right; }
.image_resized img { min-width: 100%; max-width: 100%; }
figure.table, .table.table-style-align-center { margin-left: auto; margin-right: auto; }
figure.layout-table { margin-left: 0; margin-right: 0; }
.table.table-style-align-left { float: left; }
.table.table-style-align-right { float: right; }
.table.table-style-block-align-left { margin-left: 0; margin-right: auto; }
.table.table-style-block-align-right { margin-left: auto; margin-right: 0; }
figure.table > table { width: inherit; }

.ql-direction-rtl { direction: rtl; text-align: inherit; }
.ql-align-center { text-align: center; }
.ql-align-right { text-align: right; }
.ql-align-justify { text-align: justify; }
.ql-size-small { font-size: 0.75em; }
.ql-size-large { font-size: 1.5em; }
.ql-size-huge { font-size: 2.5em; }
.ql-font-serif { font-family: Georgia, "Times New Roman", serif; }
.ql-font-monospace { font-family: Monaco, "Courier New", monospace; }
.ql-indent-1:not(li) { padding-inline-start: 3em; }
.ql-indent-2:not(li) { padding-inline-start: 6em; }
.ql-indent-3:not(li) { padding-inline-start: 9em; }
.ql-indent-4:not(li) { padding-inline-start: 12em; }
.ql-indent-5:not(li) { padding-inline-start: 15em; }
.ql-indent-6:not(li) { padding-inline-start: 18em; }
.ql-indent-7:not(li) { padding-inline-start: 21em; }
.ql-indent-8:not(li) { padding-inline-start: 24em; }
.ql-ui { display: none; }
br.Apple-interchange-newline { display: none; }
.ql-code-block-container { font-family: monospace; white-space: pre-wrap; }

ul[data-type="taskList"], ul.contains-task-list, ul.todo-list, ul:has(> li[role="checkbox"]), ul[data-checked] {
    list-style-type: none;
}
li[data-type="taskItem"] > label, li[data-type="taskItem"] > div, li[data-type="taskItem"] > div > p:first-child {
    display: inline;
}
`;
	// src/html/formats.ts
	/**
	* The formatting of runs, paragraphs and borders, from elements' styles.
	*
	* @module
	*/
	/** Points in twips, twentieths of a point, which Word's lengths are in */
	var twips = (points) => Math.round(points * 20);
	var UNDERLINES = {
		solid: docx.UnderlineType.SINGLE,
		double: docx.UnderlineType.DOUBLE,
		dotted: docx.UnderlineType.DOTTED,
		dashed: docx.UnderlineType.DASH,
		wavy: docx.UnderlineType.WAVE
	};
	var HIGHLIGHTS = {
		FFFF00: docx.HighlightColor.YELLOW,
		"00FF00": docx.HighlightColor.GREEN,
		"00FFFF": docx.HighlightColor.CYAN,
		FF00FF: docx.HighlightColor.MAGENTA,
		"0000FF": docx.HighlightColor.BLUE,
		FF0000: docx.HighlightColor.RED,
		"000080": docx.HighlightColor.DARK_BLUE,
		"008080": docx.HighlightColor.DARK_CYAN,
		"008000": docx.HighlightColor.DARK_GREEN,
		"800080": docx.HighlightColor.DARK_MAGENTA,
		"800000": docx.HighlightColor.DARK_RED,
		"808000": docx.HighlightColor.DARK_YELLOW,
		"808080": docx.HighlightColor.DARK_GRAY,
		C0C0C0: docx.HighlightColor.LIGHT_GRAY,
		"000000": docx.HighlightColor.BLACK,
		FFFFFF: docx.HighlightColor.WHITE
	};
	var BORDERS = {
		solid: docx.BorderStyle.SINGLE,
		double: docx.BorderStyle.DOUBLE,
		dotted: docx.BorderStyle.DOTTED,
		dashed: docx.BorderStyle.DASHED,
		groove: docx.BorderStyle.THREE_D_ENGRAVE,
		ridge: docx.BorderStyle.THREE_D_EMBOSS,
		inset: docx.BorderStyle.INSET,
		outset: docx.BorderStyle.OUTSET
	};
	var EAST_ASIAN_SCRIPTS = /* @__PURE__ */ new Set([
		"Bopo",
		"Hang",
		"Hani",
		"Hans",
		"Hant",
		"Hira",
		"Jpan",
		"Kana",
		"Kore"
	]);
	var COMPLEX_SCRIPTS = new Set("Arab Beng Deva Gujr Guru Hebr Khmr Knda Laoo Mlym Mong Mymr Orya Sinh Syrc Taml Telu Thaa Thai Tibt".split(" "));
	/** The script a language is written in, as in "Arab" for `fa` and "Latn" for `uz-Latn`, or undefined for a `lang` that isn't valid */
	var scriptOf = (language) => {
		try {
			return new Intl.Locale(language).maximize().script;
		} catch (_unused) {
			return;
		}
	};
	/** A `lang` as the language of the text it is for, as Word has one each for Latin, East Asian and complex script text */
	var languageOf = (language) => {
		var _scriptOf;
		const script = (_scriptOf = scriptOf(language)) !== null && _scriptOf !== void 0 ? _scriptOf : "";
		return EAST_ASIAN_SCRIPTS.has(script) ? { eastAsia: language } : COMPLEX_SCRIPTS.has(script) ? { bidirectional: language } : { value: language };
	};
	var underlineOf = ({ style, color }) => _objectSpread2({ type: UNDERLINES[style] }, color ? { color } : {});
	/**
	* The formatting of a run: what the HTML says about its text, and nothing else, so the Word document's styles decide
	* the rest.
	*/
	var runFormatOf = (style, { background, script, characterStyle, removeUnderline }) => {
		const { underline, lineThrough } = style.decorations;
		const highlight = background === void 0 ? void 0 : HIGHLIGHTS[background];
		const format = {
			style: characterStyle,
			bold: style.bold,
			italics: style.italic,
			color: style.color,
			size: style.fontSize === void 0 ? void 0 : Math.max(Math.round(style.fontSize * 2), 2),
			font: style.fontFamily,
			underline: underline ? underlineOf(underline) : removeUnderline ? { type: docx.UnderlineType.NONE } : void 0,
			strike: lineThrough && lineThrough.style !== "double" ? true : void 0,
			doubleStrike: (lineThrough === null || lineThrough === void 0 ? void 0 : lineThrough.style) === "double" ? true : void 0,
			smallCaps: style.smallCaps,
			allCaps: style.textTransform === "uppercase" ? true : void 0,
			superScript: script === "super" ? true : void 0,
			subScript: script === "sub" ? true : void 0,
			position: typeof script === "object" && script.raise !== 0 ? `${Math.round(script.raise * 2) / 2}pt` : void 0,
			characterSpacing: style.letterSpacing ? twips(style.letterSpacing) : void 0,
			rightToLeft: style.direction === "rtl" ? true : void 0,
			language: style.language ? languageOf(style.language) : void 0,
			highlight,
			shading: background !== void 0 && highlight === void 0 ? {
				type: docx.ShadingType.CLEAR,
				fill: background,
				color: "auto"
			} : void 0
		};
		return Object.fromEntries(Object.entries(format).filter(([, value]) => value !== void 0));
	};
	/** A border side as Word has it: its width in eighths of a point, from 2 to 96, and the space inside it in points */
	var borderOf = ({ style, width, color }, padding = 0) => ({
		style: BORDERS[style],
		size: Math.min(Math.max(Math.round(width * 8), 2), 96),
		color,
		space: Math.min(Math.round(padding), 31)
	});
	var ALIGNMENTS = {
		left: docx.AlignmentType.LEFT,
		right: docx.AlignmentType.RIGHT,
		center: docx.AlignmentType.CENTER,
		justify: docx.AlignmentType.JUSTIFIED,
		start: docx.AlignmentType.START,
		end: docx.AlignmentType.END
	};
	/**
	* How far a paragraph or a table is indented from its start and its end by the blocks it is in, in points. Its start is
	* on the right when it is right-to-left, and is what `w:ind`'s `left` and `w:tblInd` are from (ECMA-376 17.3.1.12, 17.4.50)
	*/
	var indentsOf = ({ indentLeft, indentRight }, rightToLeft) => rightToLeft ? {
		start: indentRight,
		end: indentLeft
	} : {
		start: indentLeft,
		end: indentRight
	};
	/** A paragraph's line spacing. A multiple is of a browser's normal line height, 1.2 times the font size, as Word's single spacing is about the same */
	var lineSpacingOf = (lineHeight) => {
		if ("points" in lineHeight) return {
			line: twips(lineHeight.points),
			lineRule: docx.LineRuleType.AT_LEAST
		};
		return {
			line: Math.round("lines" in lineHeight ? 240 * lineHeight.lines : 240 * lineHeight.multiple / 1.2),
			lineRule: docx.LineRuleType.AUTO
		};
	};
	/**
	* The formatting of a paragraph of a block: its Word style, its alignment, its indents from the blocks it is in, its
	* first line's indent, its line spacing, background, borders and direction.
	*
	* @param style - The block's style
	* @param flow - What the paragraph gets from the blocks it is in, the block's own included
	* @param listIndent - The indent of a list's text at the paragraph's depth, in twips
	*/
	var paragraphFormatOf = (style, flow, listIndent) => {
		var _style$wordStyle;
		const { start, end } = indentsOf(flow, style.direction === "rtl");
		const left = twips(start) + listIndent;
		const right = twips(end);
		const textIndent = style.textIndent === void 0 ? 0 : twips(style.textIndent);
		const indent = _objectSpread2(_objectSpread2(_objectSpread2({}, left !== 0 ? { left } : {}), right !== 0 ? { right } : {}), textIndent > 0 ? { firstLine: textIndent } : textIndent < 0 ? { hanging: -textIndent } : {});
		const format = {
			style: (_style$wordStyle = style.wordStyle) !== null && _style$wordStyle !== void 0 ? _style$wordStyle : flow.wordStyle,
			alignment: style.textAlign && ALIGNMENTS[style.textAlign],
			indent: Object.keys(indent).length > 0 ? indent : void 0,
			spacing: style.lineHeight && lineSpacingOf(style.lineHeight),
			shading: flow.background === void 0 ? void 0 : {
				type: docx.ShadingType.CLEAR,
				fill: flow.background,
				color: "auto"
			},
			border: flow.borders,
			bidirectional: style.direction === "rtl" ? true : void 0,
			keepLines: style.breakInside === "avoid" ? true : void 0
		};
		return Object.fromEntries(Object.entries(format).filter(([, value]) => value !== void 0));
	};
	// src/html/images/image-files.ts
	var PNG_SIGNATURE = [
		137,
		80,
		78,
		71,
		13,
		10,
		26,
		10
	];
	var JPEG_SIGNATURE = [
		255,
		216,
		255
	];
	var BMP_SIGNATURE = [66, 77];
	var AVIF_BRANDS = ["avif", "avis"];
	var startsWith = (data, bytes) => bytes.every((byte, index) => data[index] === byte);
	var viewOf = (data) => new DataView(data.buffer, data.byteOffset, data.byteLength);
	var ascii = (data, at, length) => String.fromCharCode(...data.subarray(at, at + length));
	/** A PNG's size is in its first chunk (IHDR) */
	var readPng = (data) => data.length < 24 || ascii(data, 12, 4) !== "IHDR" ? void 0 : {
		width: viewOf(data).getUint32(16),
		height: viewOf(data).getUint32(20)
	};
	var isFrameStart = (marker) => marker >= 192 && marker <= 207 && ![
		196,
		200,
		204
	].includes(marker);
	/** A JPEG's size is in its frame's header (SOFn), after segments of other kinds */
	var readJpeg = (data) => {
		const view = viewOf(data);
		let at = 2;
		while (at + 4 <= data.length) {
			if (data[at] !== 255) return;
			const marker = data[at + 1];
			if (marker === 255) {
				at += 1;
				continue;
			}
			if (isFrameStart(marker)) return at + 9 <= data.length ? {
				width: view.getUint16(at + 7),
				height: view.getUint16(at + 5)
			} : void 0;
			at += 2 + view.getUint16(at + 2);
		}
	};
	/** A GIF's size is in its header, little-endian, after its signature and version */
	var readGif = (data) => data.length < 10 ? void 0 : {
		width: viewOf(data).getUint16(6, true),
		height: viewOf(data).getUint16(8, true)
	};
	/** A BMP's size is in its information header, little-endian, its height negative for one stored top down */
	var readBmp = (data) => data.length < 26 ? void 0 : {
		width: viewOf(data).getUint32(18, true),
		height: Math.abs(viewOf(data).getInt32(22, true))
	};
	/** An AVIF file is an ISO media file whose first box (`ftyp`) names AVIF as its major brand or one it is compatible with */
	var isAvif = (data) => {
		if (ascii(data, 4, 4) !== "ftyp") return false;
		const end = Math.min(viewOf(data).getUint32(0), data.length);
		return [8, ...Array.from({ length: Math.max(0, Math.floor((end - 16) / 4)) }, (_, index) => 16 + index * 4)].some((at) => AVIF_BRANDS.includes(ascii(data, at, 4)));
	};
	var SIGNATURES = [
		[
			"png",
			(data) => startsWith(data, PNG_SIGNATURE),
			readPng
		],
		[
			"jpg",
			(data) => startsWith(data, JPEG_SIGNATURE),
			readJpeg
		],
		[
			"gif",
			(data) => ["GIF87a", "GIF89a"].includes(ascii(data, 0, 6)),
			readGif
		],
		[
			"bmp",
			(data) => startsWith(data, BMP_SIGNATURE),
			readBmp
		],
		["webp", (data) => ascii(data, 0, 4) === "RIFF" && ascii(data, 8, 4) === "WEBP"],
		["avif", isAvif],
		["tiff", (data) => startsWith(data, [
			73,
			73,
			42,
			0
		]) || startsWith(data, [
			77,
			77,
			0,
			42
		])],
		["ico", (data) => startsWith(data, [
			0,
			0,
			1,
			0
		])]
	];
	/** A size of no pixels, or of more than a number can hold, is none Word can show */
	var isSize = (pixels) => pixels > 0 && pixels < 1e400;
	var SVG_TEXT_BYTES = 8192;
	var XML_PROLOG = /^(?:\s+|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE(?:[^>[]|\[[^\]]*\])*>)*/i;
	var SVG_START_TAG = /^<(?:[A-Za-z_][\w.-]*:)?svg(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)/;
	var ATTRIBUTE = new RegExp("(?<=\\s)([^\\s=\"']+)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "g");
	var NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
	var LENGTH = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(px|pt|pc|in|cm|mm|q|em|ex)?$/i;
	var PIXELS_PER_UNIT = {
		px: 1,
		pt: 96 / 72,
		pc: 16,
		in: 96,
		cm: 96 / 2.54,
		mm: 96 / 25.4,
		q: 96 / 101.6,
		em: 16,
		ex: 8
	};
	var DEFAULT_WIDTH = 300;
	var DEFAULT_HEIGHT = 150;
	/** A length's pixels, with no unit for pixels; a percentage, `auto` or a length of no pixels isn't a size */
	var lengthInPixels = (value) => {
		var _value$trim, _length$;
		const length = LENGTH.exec((_value$trim = value === null || value === void 0 ? void 0 : value.trim()) !== null && _value$trim !== void 0 ? _value$trim : "");
		const pixels = length ? Number(length[1]) * PIXELS_PER_UNIT[((_length$ = length[2]) !== null && _length$ !== void 0 ? _length$ : "px").toLowerCase()] : 0;
		return isSize(pixels) ? pixels : void 0;
	};
	/** The width and height of a `viewBox`, its four numbers apart by whitespace or commas, when they are a size */
	var viewBoxSize = (value) => {
		const parts = (value !== null && value !== void 0 ? value : "").trim().split(/[\s,]+/);
		if (parts.length !== 4 || !parts.every((part) => NUMBER.test(part))) return;
		const [, , width, height] = parts.map(Number);
		return isSize(width) && isSize(height) ? {
			width,
			height
		} : void 0;
	};
	/**
	* An SVG's size as a browser sizes an `<img>` of it: its `width` and `height`, the one missing worked out from its
	* `viewBox`'s proportions, the `viewBox`'s own size when both are, and otherwise the browser's default
	*/
	var svgSize = (attributes) => {
		const width = lengthInPixels(attributes.get("width"));
		const height = lengthInPixels(attributes.get("height"));
		const viewBox = viewBoxSize(attributes.get("viewBox"));
		if (width !== void 0 && height !== void 0 || viewBox === void 0) return {
			width: width !== null && width !== void 0 ? width : DEFAULT_WIDTH,
			height: height !== null && height !== void 0 ? height : DEFAULT_HEIGHT
		};
		if (width !== void 0) return {
			width,
			height: width * viewBox.height / viewBox.width
		};
		return height === void 0 ? viewBox : {
			width: height * viewBox.width / viewBox.height,
			height
		};
	};
	/** An SVG file is text whose root element is `svg`, and its size is in the attributes of that element's start tag */
	var readSvg = (data) => {
		const text = new TextDecoder().decode(data.subarray(0, SVG_TEXT_BYTES));
		const startTag = SVG_START_TAG.exec(text.replace(XML_PROLOG, ""));
		if (!startTag) return;
		return _objectSpread2({ format: "svg" }, svgSize(new Map(Array.from(startTag[1].matchAll(ATTRIBUTE), ([, name, double, single]) => [name, double !== null && double !== void 0 ? double : single]))));
	};
	/**
	* Recognises an image file by its bytes (not by any file name or MIME type), and reads its size in pixels:
	* PNG, JPEG, GIF and BMP as src/layout/image-sizes.ts reads them, and SVG from its root element. Undefined for bytes
	* that aren't an image file it recognises.
	*
	* WebP, AVIF, TIFF and ICO files, which Word can't show, are recognised without a size, as is a PNG, JPEG, GIF or BMP
	* file cut too short to give one, or one whose width or height is 0. An SVG's size is worked out as a browser works out
	* the size of an `<img>` of it, from its root element's `width`, `height` and `viewBox`, and may be in fractions of a
	* pixel.
	*
	* @param data - The file's bytes
	* @returns The file's format, and its size in pixels when the file gives it
	*/
	var readImageFile = (data) => {
		const signature = SIGNATURES.find(([, matches]) => matches(data));
		if (signature === void 0) return readSvg(data);
		const [format, , readSize] = signature;
		const size = readSize === null || readSize === void 0 ? void 0 : readSize(data);
		return size !== void 0 && isSize(size.width) && isSize(size.height) ? _objectSpread2({ format }, size) : { format };
	};
	var DATA_URL_SCHEME = /^\s*data:/i;
	var BASE64_PARAMETER = /; *base64$/i;
	var MEDIA_TYPE = /^[\w!#$%&'*+.^`|~-]+\/[\w!#$%&'*+.^`|~-]+$/;
	var PERCENT_ESCAPE = /%([\da-f]{2})/gi;
	var BASE64 = /^[\w+/-]*={0,2}$/;
	/**
	* The bytes of base64, with whitespace in it or not, padded or not, in either alphabet (`+/` or the URL's `-_`), or
	* undefined for text that isn't base64
	*/
	var decodeBase64 = (text) => {
		const base64 = text.replace(/[\t\n\f\r ]+/g, "");
		const digits = base64.replace(/=+$/, "").replace(/[-_]/g, (digit) => digit === "-" ? "+" : "/");
		if (!BASE64.test(base64) || digits.length % 4 === 1) return;
		const binary = atob(digits.padEnd(Math.ceil(digits.length / 4) * 4, "="));
		return new Uint8Array(binary.length).map((_, at) => binary.charCodeAt(at));
	};
	/** The bytes of text, UTF-8, with its percent escapes decoded; a `%` not followed by two hex digits is left as it is */
	var percentDecode = (text) => {
		const encoder = new TextEncoder();
		return new Uint8Array(text.split(/(%[\da-f]{2})/i).flatMap((part, index) => index % 2 === 1 ? [parseInt(part.slice(1), 16)] : [...encoder.encode(part)]));
	};
	/**
	* Reads a `data:` URL, such as `data:image/png;base64,iVBOR…` or `data:image/svg+xml;utf8,<svg …>` (percent-encoded
	* or not): its media type, lower-cased, without parameters ("text/plain" when it has none, as the spec says), and its
	* bytes (UTF-8 for text that isn't base64). Undefined for anything that isn't a data URL or whose base64 is invalid.
	*
	* It reads them as browsers do (the Fetch standard's data URL processor), but for text that isn't base64, which is
	* kept as it is: its tabs and newlines aren't taken out, and a `#` is part of it rather than the start of a fragment,
	* as SVG written into data URLs often has colours such as `#fff` that aren't escaped. A media type that isn't a type
	* and a subtype, such as `image`, is read as "text/plain", as browsers read it.
	*
	* @param url - The data URL
	* @returns Its media type and its bytes
	*/
	var decodeDataUrl = (url) => {
		const comma = url.indexOf(",");
		if (!DATA_URL_SCHEME.test(url) || comma < 0) return;
		const header = url.slice(url.indexOf(":") + 1, comma).trim();
		const base64 = BASE64_PARAMETER.exec(header);
		const essence = header.slice(0, base64 === null || base64 === void 0 ? void 0 : base64.index).split(";")[0].trim();
		const mediaType = MEDIA_TYPE.test(essence) ? essence.toLowerCase() : "text/plain";
		const body = url.slice(comma + 1).trimEnd();
		const data = base64 ? decodeBase64(body.replace(PERCENT_ESCAPE, (_, hex) => String.fromCharCode(parseInt(hex, 16)))) : percentDecode(body);
		return data === void 0 ? void 0 : {
			mediaType,
			data
		};
	};
	/**
	* Image data as bytes: a Uint8Array (or Node Buffer, which is one) as is, an ArrayBuffer viewed as bytes, and a string
	* as a data URL or as base64 (whitespace inside allowed). Undefined for a string that is neither.
	*
	* @param data - The image data
	* @returns Its bytes
	*/
	var toBytes = (data) => {
		var _decodeDataUrl;
		return typeof data === "string" ? DATA_URL_SCHEME.test(data) ? (_decodeDataUrl = decodeDataUrl(data)) === null || _decodeDataUrl === void 0 ? void 0 : _decodeDataUrl.data : decodeBase64(data) : ArrayBuffer.isView(data) ? data : new Uint8Array(data);
	};
	// src/html/images.ts
	var TRANSPARENT_PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=";
	var FLOAT_MARGIN = 114300;
	var EMUS_PER_POINT = 12700;
	var SVG_NAMESPACE = "http://www.w3.org/2000/svg";
	var XLINK_NAMESPACE = "http://www.w3.org/1999/xlink";
	/** An address resolved against the base address, or undefined if either isn't one */
	var resolveUrl = (address, base) => {
		try {
			return base === void 0 ? void 0 : new URL(address, base).href;
		} catch (_unused) {
			return;
		}
	};
	/** An image's bytes, and an SVG's picture's, from a data URL or the `images` option */
	var dataOf = (source, options) => {
		var _lookUp;
		if (/^\s*data:/i.test(source)) {
			const decoded = decodeDataUrl(source.trim());
			return decoded && { data: decoded.data };
		}
		const { images } = options;
		const lookUp = (address) => typeof images === "function" ? images(address) : images === null || images === void 0 ? void 0 : images[address];
		const resolved = resolveUrl(source, options.baseUrl);
		const image = (_lookUp = lookUp(source)) !== null && _lookUp !== void 0 ? _lookUp : resolved === void 0 ? void 0 : lookUp(resolved);
		if (image === void 0) return;
		const { data, fallback } = typeof image === "object" && "data" in image ? image : {
			data: image,
			fallback: void 0
		};
		const bytes = toBytes(data);
		const fallbackBytes = fallback === void 0 ? void 0 : toBytes(fallback);
		return bytes && _objectSpread2({ data: bytes }, fallbackBytes ? { fallback: fallbackBytes } : {});
	};
	/** A length in pixels, or a percentage of one, or undefined if it is a percentage of nothing */
	var pixelsOf = (size, percentOf) => {
		if (size === void 0) return;
		return "points" in size ? size.points / .75 : percentOf === void 0 ? void 0 : size.percent * percentOf / 100;
	};
	/** Whether CSS's widths do nothing to an element, as it is a table's row, or has no box of its own, or one around each line */
	var isWithoutWidth = ({ display, float, position }, parent) => /^(?:contents|ruby.*|table-(?:row|header|footer).*)$/.test(display) || display === "inline" && !float && !position && !parent.itemContainer;
	/**
	* The room for images in an element: as wide as its CSS says, within its minimum and maximum widths, or as the box it is
	* in when it says nothing. It is no wider than the page, where the lines of a wider element end in Word.
	*
	* @param style - The element's style
	* @param parent - The style of the element it is in
	* @param room - The room in that element
	*/
	var roomIn = (style, parent, room) => {
		var _pixelsOf, _pixelsOf2, _pixelsOf3;
		if (isWithoutWidth(style, parent)) return room;
		const { boxWidth, pageWidth } = room;
		const width = Math.min((_pixelsOf = pixelsOf(style.width, boxWidth)) !== null && _pixelsOf !== void 0 ? _pixelsOf : boxWidth, (_pixelsOf2 = pixelsOf(style.maxWidth, boxWidth)) !== null && _pixelsOf2 !== void 0 ? _pixelsOf2 : 1e400);
		return {
			boxWidth: Math.min(Math.max(width, (_pixelsOf3 = pixelsOf(style.minWidth, boxWidth)) !== null && _pixelsOf3 !== void 0 ? _pixelsOf3 : 0), pageWidth),
			pageWidth
		};
	};
	/**
	* An image's size in pixels, as a browser sizes it: as its CSS or attributes say, with its own aspect ratio for a
	* side they leave out, its own size if they say nothing, within its minimum and maximum sizes, and no wider than the
	* page. Its percentages are of the width of the box it is in.
	*/
	var sizeOf = (file, style, { boxWidth, pageWidth }) => {
		var _file$width, _file$height, _pixelsOf4, _pixelsOf5;
		const ownWidth = (_file$width = file.width) !== null && _file$width !== void 0 ? _file$width : 300;
		const ownHeight = (_file$height = file.height) !== null && _file$height !== void 0 ? _file$height : 150;
		const [cssWidth, cssHeight] = [pixelsOf(style.width, boxWidth), pixelsOf(style.height)].map((side) => side === 0 ? 1 : side);
		let width = cssWidth !== null && cssWidth !== void 0 ? cssWidth : cssHeight === void 0 ? ownWidth : cssHeight * ownWidth / ownHeight;
		let height = cssHeight !== null && cssHeight !== void 0 ? cssHeight : cssWidth === void 0 ? ownHeight : cssWidth * ownHeight / ownWidth;
		const scale = (factor) => {
			width *= factor;
			height *= factor;
		};
		const minWidth = pixelsOf(style.minWidth, boxWidth);
		const minHeight = pixelsOf(style.minHeight);
		const maxWidth = Math.min((_pixelsOf4 = pixelsOf(style.maxWidth, boxWidth)) !== null && _pixelsOf4 !== void 0 ? _pixelsOf4 : 1e400, pageWidth);
		const maxHeight = (_pixelsOf5 = pixelsOf(style.maxHeight)) !== null && _pixelsOf5 !== void 0 ? _pixelsOf5 : 1e400;
		if (minWidth !== void 0 && width < minWidth) scale(minWidth / width);
		if (minHeight !== void 0 && height < minHeight) scale(minHeight / height);
		if (height > maxHeight) scale(maxHeight / height);
		if (width > maxWidth) scale(maxWidth / width);
		return {
			width: Math.max(Math.round(width), 1),
			height: Math.max(Math.round(height), 1)
		};
	};
	/** The margins of a floating image in EMUs, from its CSS margins, with an eighth of an inch on the side the text is */
	var floatMarginsOf = (style, float) => {
		const emus = (side, fallback) => {
			const margin = style.margin[side];
			return typeof margin === "number" ? Math.max(Math.round(margin * EMUS_PER_POINT), 0) : fallback;
		};
		return {
			top: emus("top", 0),
			bottom: emus("bottom", 0),
			left: emus("left", float === "right" ? FLOAT_MARGIN : 0),
			right: emus("right", float === "left" ? FLOAT_MARGIN : 0)
		};
	};
	/** Writes an image of bytes it has read, with its size, alt text and float */
	var imageRunOf = (element, style, { data, fallback }, file, room) => {
		const { alt, title } = element.attribs;
		const transformation = sizeOf(file, style, room);
		const fallbackFile = fallback && readImageFile(fallback);
		const common = _objectSpread2(_objectSpread2(_objectSpread2({ transformation }, alt || title ? { altText: {
			name: alt !== null && alt !== void 0 ? alt : "",
			description: alt !== null && alt !== void 0 ? alt : "",
			title: title !== null && title !== void 0 ? title : ""
		} } : {}), alt === "" ? { decorative: true } : {}), style.float ? { floating: {
			horizontalPosition: {
				relative: docx.HorizontalPositionRelativeFrom.COLUMN,
				align: style.float === "left" ? docx.HorizontalPositionAlign.LEFT : docx.HorizontalPositionAlign.RIGHT
			},
			verticalPosition: {
				relative: docx.VerticalPositionRelativeFrom.PARAGRAPH,
				offset: 0
			},
			wrap: {
				type: docx.TextWrappingType.SQUARE,
				side: docx.TextWrappingSide.BOTH_SIDES
			},
			margins: floatMarginsOf(style, style.float)
		} } : {});
		if (file.format !== "svg") return new docx.ImageRun(_objectSpread2({
			type: file.format,
			data
		}, common));
		return new docx.ImageRun(_objectSpread2({
			type: "svg",
			data,
			fallback: fallbackFile && fallbackFile.format !== "svg" && [
				"png",
				"jpg",
				"gif",
				"bmp"
			].includes(fallbackFile.format) ? {
				type: fallbackFile.format,
				data: fallback
			} : {
				type: "png",
				data: TRANSPARENT_PIXEL
			}
		}, common));
	};
	var SHOWN = /* @__PURE__ */ new Set([
		"png",
		"jpg",
		"gif",
		"bmp",
		"svg"
	]);
	/** An image's name in a warning: its address, or the start of a data URL */
	var nameOf = (source) => source.length > 60 ? `${source.slice(0, 57)}...` : source;
	/**
	* An `<img>` as an image run, or undefined, with a warning, when it has no data or isn't an image Word can show.
	*
	* @param element - The `<img>`
	* @param style - Its style
	* @param context - The conversion's options, the room there is for it, and where the conversion's warnings go
	*/
	var imageOf = (element, style, { options, room, warn }) => {
		var _element$attribs$src;
		const source = ((_element$attribs$src = element.attribs.src) !== null && _element$attribs$src !== void 0 ? _element$attribs$src : "").trim();
		const data = source === "" ? void 0 : dataOf(source, options);
		if (data === void 0) {
			warn({
				code: "missing-image",
				message: source === "" ? "An image has no src, so it is left out" : `The image "${nameOf(source)}" isn't a data URL or in the images option, so it is left out`
			});
			return;
		}
		const file = readImageFile(data.data);
		if (file === void 0 || !SHOWN.has(file.format)) {
			warn({
				code: "unsupported-image",
				message: file ? `The image "${nameOf(source)}" is ${file.format.toUpperCase()}, which Word can't show, so it is left out` : `The image "${nameOf(source)}" isn't an image Word can show, so it is left out`
			});
			return;
		}
		return imageRunOf(element, style, data, file, room);
	};
	var XML_ESCAPES = /* @__PURE__ */ new Map([
		["&", "&amp;"],
		["<", "&lt;"],
		[">", "&gt;"],
		["\"", "&quot;"]
	]);
	var escapeXml = (text) => text.replace(/[&<>"]/g, (character) => XML_ESCAPES.get(character));
	/**
	* An `<svg>` in the HTML as an SVG file's XML, with the prefixes of its attributes, such as `xlink:href`, which HTML's
	* parser keeps apart. Its elements are written without recursion, so no depth of them is too deep.
	*/
	var svgFileOf = (svg) => {
		let markup = "";
		const stack = [svg];
		while (stack.length > 0) {
			const node = stack.pop();
			if (typeof node === "string") markup += node;
			else if (node.type === "text") markup += escapeXml(node.data);
			else if (node.type === "tag") {
				const prefixes = node["x-attribsPrefix"];
				const attributes = Object.entries(node.attribs).map(([name, value]) => ` ${prefixes[name] ? `${prefixes[name]}:` : ""}${name}="${escapeXml(value)}"`).join("");
				markup += `<${node.name}${attributes}${node.children.length === 0 ? "/>" : ">"}`;
				if (node.children.length > 0) stack.push(`</${node.name}>`, ...[...node.children].reverse());
			}
		}
		const [start] = /^<svg\b[^>]*/.exec(markup);
		return `<svg${(/\sxmlns=/.test(start) ? "" : ` xmlns="${SVG_NAMESPACE}"`) + (/\bxlink:/.test(markup) && !/\sxmlns:xlink=/.test(start) ? ` xmlns:xlink="${XLINK_NAMESPACE}"` : "")}${markup.slice(4)}`;
	};
	/**
	* An `<svg>` drawn in the HTML as an SVG image, sized by its attributes and CSS, as a browser sizes it.
	*
	* @param element - The `<svg>`
	* @param style - Its style
	* @param room - The room there is for it
	*/
	var svgImageOf = (element, style, room) => {
		const data = new TextEncoder().encode(svgFileOf(element));
		return imageRunOf(element, style, { data }, _objectSpread2(_objectSpread2({}, readImageFile(data)), {}, { format: "svg" }), room);
	};
	var BULLETS = /* @__PURE__ */ new Map([
		["disc", "•"],
		["circle", "◦"],
		["square", "▪"],
		["disclosure-closed", "▸"],
		["disclosure-open", "▾"],
		["none", ""]
	]);
	var NUMBERS = /* @__PURE__ */ new Map([
		["decimal", docx.LevelFormat.DECIMAL],
		["decimal-leading-zero", docx.LevelFormat.DECIMAL_ZERO],
		["lower-roman", docx.LevelFormat.LOWER_ROMAN],
		["upper-roman", docx.LevelFormat.UPPER_ROMAN],
		["lower-alpha", docx.LevelFormat.LOWER_LETTER],
		["lower-latin", docx.LevelFormat.LOWER_LETTER],
		["upper-alpha", docx.LevelFormat.UPPER_LETTER],
		["upper-latin", docx.LevelFormat.UPPER_LETTER],
		["cjk-decimal", docx.LevelFormat.IDEOGRAPH__DIGITAL],
		["cjk-ideographic", docx.LevelFormat.TAIWANESE_COUNTING],
		["trad-chinese-informal", docx.LevelFormat.TAIWANESE_COUNTING],
		["trad-chinese-formal", docx.LevelFormat.IDEOGRAPH_LEGAL_TRADITIONAL],
		["simp-chinese-informal", docx.LevelFormat.CHINESE_COUNTING_THOUSAND],
		["simp-chinese-formal", docx.LevelFormat.CHINESE_LEGAL_SIMPLIFIED],
		["japanese-informal", docx.LevelFormat.JAPANESE_COUNTING],
		["japanese-formal", docx.LevelFormat.JAPANESE_LEGAL],
		["katakana", docx.LevelFormat.AIUEO_FULL_WIDTH],
		["hiragana", docx.LevelFormat.AIUEO_FULL_WIDTH],
		["katakana-iroha", docx.LevelFormat.IROHA_FULL_WIDTH],
		["hiragana-iroha", docx.LevelFormat.IROHA_FULL_WIDTH],
		["korean-hangul-formal", docx.LevelFormat.KOREAN_COUNTING],
		["hangul", docx.LevelFormat.GANADA],
		["hangul-consonant", docx.LevelFormat.CHOSUNG],
		["cjk-earthly-branch", docx.LevelFormat.IDEOGRAPH_ZODIAC],
		["cjk-heavenly-stem", docx.LevelFormat.IDEOGRAPH_TRADITIONAL],
		["devanagari", docx.LevelFormat.HINDI_NUMBERS],
		["hebrew", docx.LevelFormat.HEBREW1],
		["thai", docx.LevelFormat.THAI_NUMBERS]
	]);
	var NESTED_BULLETS = [
		"•",
		"◦",
		"▪"
	];
	var NESTED_NUMBERS = [
		docx.LevelFormat.DECIMAL,
		docx.LevelFormat.LOWER_LETTER,
		docx.LevelFormat.LOWER_ROMAN
	];
	/**
	* The level of a list with a `list-style-type`, at a depth: a bullet, a string such as `"→ "`, or a number, with a
	* full stop after it. A number format Word doesn't have, such as `lower-greek`, is decimal.
	*
	* @param listStyleType - The list's `list-style-type`, or undefined for a list that has none, which has bullets
	* @param depth - How deep in lists the list is, from 0
	* @param start - The number its first item has
	*/
	var listLevelOf = (listStyleType, depth, start) => {
		var _NUMBERS$get;
		const type = listStyleType !== null && listStyleType !== void 0 ? listStyleType : "disc";
		const quoted = /^(["'])([^]*)\1$/.exec(type);
		if (quoted) return {
			format: docx.LevelFormat.BULLET,
			text: readEscapes(quoted[2]),
			start: 1
		};
		const bullet = BULLETS.get(type);
		return bullet !== void 0 ? {
			format: docx.LevelFormat.BULLET,
			text: bullet,
			start: 1
		} : {
			format: (_NUMBERS$get = NUMBERS.get(type)) !== null && _NUMBERS$get !== void 0 ? _NUMBERS$get : docx.LevelFormat.DECIMAL,
			text: `%${depth + 1}.`,
			start: Math.max(start, 0)
		};
	};
	/** The level Word is given for a depth no list of a definition is at, so the definition has every level */
	var defaultLevel = (bullets, depth) => bullets ? {
		format: docx.LevelFormat.BULLET,
		text: NESTED_BULLETS[Math.min(depth, 2)],
		start: 1
	} : {
		format: NESTED_NUMBERS[depth % 3],
		text: `%${depth + 1}.`,
		start: 1
	};
	var sameLevel = (a, b) => a.format === b.format && a.text === b.text && a.start === b.start;
	var definitions = 0;
	/**
	* Gives the items of the lists in blocks their numbering definitions and levels, in order. Blocks in table cells are
	* numbered on their own, as their lists are apart from those around the table.
	*/
	var numberLists = (blocks) => {
		let open = [];
		const assigned = blocks.filter((block) => block.type === "paragraph" && !!block.item).map((block) => {
			const { depth, level, list, outline } = block.item;
			const current = open[depth];
			let definition;
			if (current && current.list === list) ({definition} = current);
			else {
				var _open;
				const parent = (_open = open[depth - 1]) === null || _open === void 0 ? void 0 : _open.definition;
				const levelOfParent = parent === null || parent === void 0 ? void 0 : parent.levels.get(depth);
				const isInOutline = outline === null || outline === void 0 ? void 0 : outline.above.every((above, index) => {
					var _open$index, _open$index2, _parent$levels$get;
					return ((_open$index = open[index]) === null || _open$index === void 0 ? void 0 : _open$index.definition) === parent && ((_open$index2 = open[index]) === null || _open$index2 === void 0 ? void 0 : _open$index2.list) === above && (parent === null || parent === void 0 || (_parent$levels$get = parent.levels.get(index)) === null || _parent$levels$get === void 0 ? void 0 : _parent$levels$get.format) === docx.LevelFormat.DECIMAL;
				});
				const levelInParent = outline && isInOutline ? _objectSpread2(_objectSpread2({}, level), {}, { text: outline.text }) : level;
				const isInParent = parent && !parent.used.has(depth) && (levelOfParent === void 0 || sameLevel(levelOfParent, levelInParent));
				definition = isInParent ? parent : {
					levels: /* @__PURE__ */ new Map(),
					used: /* @__PURE__ */ new Set()
				};
				definition.levels.set(depth, isInParent ? levelInParent : level);
			}
			open = [
				...open.slice(0, depth),
				...Array.from({ length: Math.max(depth - open.length, 0) }, () => void 0),
				{
					list,
					definition
				}
			];
			for (const used of [...definition.used]) if (used > depth) definition.used.delete(used);
			definition.used.add(depth);
			return {
				block,
				definition,
				depth
			};
		});
		const references = new Map([...new Set(assigned.map(({ definition }) => definition))].map((definition) => {
			const [first] = [...definition.levels.values()];
			const bullets = first.format === docx.LevelFormat.BULLET;
			definitions++;
			return [definition, {
				reference: `docx-html-list-${definitions}`,
				levels: Array.from({ length: 9 }, (_, level) => {
					var _definition$levels$ge;
					const { format, text, start } = (_definition$levels$ge = definition.levels.get(level)) !== null && _definition$levels$ge !== void 0 ? _definition$levels$ge : defaultLevel(bullets, level);
					return {
						level,
						format,
						text,
						start,
						alignment: docx.AlignmentType.LEFT,
						style: { paragraph: { indent: {
							left: 720 * (level + 1),
							hanging: 360
						} } }
					};
				})
			}];
		}));
		return new Map(assigned.map(({ block, definition, depth }) => [block, {
			reference: references.get(definition),
			level: depth
		}]));
	};
	// src/html/math.ts
	var LARGE_OPERATORS = /* @__PURE__ */ new Map([
		["∑", "sum"],
		["∏", "product"],
		["∐", "coproduct"],
		["⋃", "union"],
		["⋂", "intersection"],
		["⨆", "squareUnion"],
		["⨄", "multisetUnion"],
		["⋁", "logicalOr"],
		["⋀", "logicalAnd"],
		["⨁", "directSum"],
		["⨂", "tensorProduct"],
		["⨀", "circledDot"],
		["∫", "integral"],
		["∬", "doubleIntegral"],
		["∭", "tripleIntegral"],
		["⨌", "quadrupleIntegral"],
		["∮", "contourIntegral"],
		["∯", "surfaceIntegral"],
		["∰", "volumeIntegral"]
	]);
	var ACCENTS = /* @__PURE__ */ new Map([
		["^", "hat"],
		["ˆ", "hat"],
		["̂", "hat"],
		["ˇ", "check"],
		["̌", "check"],
		["~", "tilde"],
		["˜", "tilde"],
		["̃", "tilde"],
		["´", "acute"],
		["́", "acute"],
		["`", "grave"],
		["̀", "grave"],
		["˙", "dot"],
		["̇", "dot"],
		["¨", "doubleDot"],
		["̈", "doubleDot"],
		["⃛", "tripleDot"],
		["˘", "breve"],
		["̆", "breve"],
		["˚", "ring"],
		["̊", "ring"],
		["→", "rightArrow"],
		["⃗", "rightArrow"],
		["←", "leftArrow"],
		["⃖", "leftArrow"],
		["↔", "leftRightArrow"],
		["⃡", "leftRightArrow"],
		["⇀", "rightHarpoon"],
		["⃑", "rightHarpoon"],
		["↼", "leftHarpoon"],
		["⃐", "leftHarpoon"]
	]);
	var BARS = /* @__PURE__ */ new Set([
		"¯",
		"̅",
		"_",
		"―",
		"‾",
		"̲"
	]);
	var VARIANTS = /* @__PURE__ */ new Map([
		["normal", { style: "plain" }],
		["bold", { style: "bold" }],
		["italic", { style: "italic" }],
		["bold-italic", { style: "boldItalic" }],
		["double-struck", { script: "doubleStruck" }],
		["fraktur", { script: "fraktur" }],
		["bold-fraktur", {
			script: "fraktur",
			style: "bold"
		}],
		["script", { script: "script" }],
		["bold-script", {
			script: "script",
			style: "bold"
		}],
		["sans-serif", { script: "sansSerif" }],
		["bold-sans-serif", {
			script: "sansSerif",
			style: "bold"
		}],
		["monospace", { script: "monospace" }]
	]);
	var OPENING_FENCES = /* @__PURE__ */ new Map([
		["(", ")"],
		["[", "]"],
		["{", "}"],
		["|", "|"],
		["‖", "‖"],
		["⟨", "⟩"],
		["⌈", "⌉"],
		["⌊", "⌋"]
	]);
	/** A token's text as math runs, in its mathvariant: an `<mi>` of more than one letter, such as "sin", is upright */
	var tokenOf = (element) => {
		var _element$attribs$math;
		const text = textOf(element).trim();
		if (text === "") return [];
		const variant = VARIANTS.get((_element$attribs$math = element.attribs.mathvariant) !== null && _element$attribs$math !== void 0 ? _element$attribs$math : "");
		if (element.name === "mtext" || element.name === "ms") return [new docx.MathRun({
			text: element.name === "ms" ? `"${text}"` : text,
			normalText: true
		})];
		if (element.name !== "mi") return [new docx.MathRun(_objectSpread2({ text }, variant))];
		const options = variant !== null && variant !== void 0 ? variant : [...text].length > 1 ? { style: "plain" } : {};
		return text.split(/([-*]+)/).filter((part) => part !== "").map((part) => new docx.MathRun(_objectSpread2({ text: part }, /^[-*]/.test(part) ? { normalText: true } : options)));
	};
	/** A row's math: each of its elements', with a bracket at each end, such as `(` and `)`, written as brackets around the rest */
	var rowOf = (elements) => {
		const first = elements[0];
		const last = elements[elements.length - 1];
		const open = (first === null || first === void 0 ? void 0 : first.name) === "mo" ? textOf(first).trim() : void 0;
		const close = (last === null || last === void 0 ? void 0 : last.name) === "mo" && elements.length > 1 ? textOf(last).trim() : void 0;
		return open !== void 0 && close !== void 0 && OPENING_FENCES.get(open) === close ? [new docx_math.MathBrackets({
			open,
			close,
			children: elements.slice(1, -1).flatMap(mathMlOf)
		})] : elements.flatMap(mathMlOf);
	};
	/** Math, with a zero-width space when it is empty, as Word and LibreOffice show a box in its place */
	var orSpace = (children) => children.length === 0 ? [new docx.MathRun("​")] : children;
	/** The math of an argument of a fraction, a script or another, which is an element that may be a row, or empty */
	var argumentOf = (element) => orSpace(element ? mathMlOf(element) : []);
	/** The math of a limit of a large operator or the degree of a root, or undefined if it is missing or empty, which hides it in Word */
	var optionalOf = (element) => {
		const children = element ? mathMlOf(element) : [];
		return children.length > 0 ? children : void 0;
	};
	/** An `<munder>`, `<mover>` or `<munderover>`: a large operator with limits, an accent or a bar, or a limit */
	var underOverOf = (element, [base, first, second]) => {
		const under = element.name === "mover" ? void 0 : first;
		const over = element.name === "munder" ? void 0 : element.name === "mover" ? first : second;
		const operator = (base === null || base === void 0 ? void 0 : base.name) === "mo" ? LARGE_OPERATORS.get(textOf(base).trim()) : void 0;
		if (operator) return [new docx_math.MathLargeOperator({
			operator,
			children: [],
			subScript: optionalOf(under),
			superScript: optionalOf(over)
		})];
		const overText = over ? textOf(over).trim() : "";
		const underText = under ? textOf(under).trim() : "";
		const accent = ACCENTS.get(overText);
		if (over && !under && accent) return [new docx_math.MathAccent({
			accent,
			children: argumentOf(base)
		})];
		if (over && !under && BARS.has(overText) || under && !over && BARS.has(underText)) return [new docx_math.MathBar({
			position: over ? "above" : "below",
			children: argumentOf(base)
		})];
		const withUnder = under ? [new docx.MathLimitLower({
			children: argumentOf(base),
			limit: argumentOf(under)
		})] : argumentOf(base);
		return over ? [new docx.MathLimitUpper({
			children: withUnder,
			limit: argumentOf(over)
		})] : withUnder;
	};
	/** The scripts of an `<mmultiscripts>` as pairs of a subscript and a superscript, from left to right */
	var scriptPairsOf = (scripts) => Array.from({ length: Math.ceil(scripts.length / 2) }, (_, pair) => ({
		subScript: argumentOf(scripts[pair * 2]),
		superScript: argumentOf(scripts[pair * 2 + 1])
	}));
	/** An `<mmultiscripts>`: a base with pairs of scripts after it and, after an `<mprescripts>`, before it, as in an isotope */
	var multiScriptsOf = ([base, ...scripts]) => {
		const split = scripts.findIndex(({ name }) => name === "mprescripts");
		const after = scriptPairsOf(split === -1 ? scripts : scripts.slice(0, split));
		const before = scriptPairsOf(split === -1 ? [] : scripts.slice(split + 1));
		const withAfter = after.reduce((children, pair) => [new docx.MathSubSuperScript(_objectSpread2({ children }, pair))], argumentOf(base));
		return before.reduceRight((children, pair) => [new docx.MathPreSubSuperScript(_objectSpread2({ children }, pair))], withAfter);
	};
	/**
	* MathML's presentation markup as docx's math components. Elements it doesn't know have their content read, so their
	* text is kept.
	*/
	var mathMlOf = (element) => {
		const children = elementsOf(element);
		const [first, second, third] = children;
		switch (element.name) {
			case "mi":
			case "mn":
			case "mo":
			case "mtext":
			case "ms": return tokenOf(element);
			case "mspace": return [new docx.MathRun({
				text: " ",
				normalText: true
			})];
			case "semantics": return children.slice(0, 1).flatMap(mathMlOf);
			case "annotation":
			case "annotation-xml":
			case "mprescripts":
			case "none": return [];
			case "mfrac":
				var _element$attribs$line;
				return [new docx.MathFraction(_objectSpread2({
					numerator: argumentOf(first),
					denominator: argumentOf(second)
				}, /^0(?:\D|$)/.test((_element$attribs$line = element.attribs.linethickness) !== null && _element$attribs$line !== void 0 ? _element$attribs$line : "") ? { type: "noBar" } : {}))];
			case "msqrt": return [new docx.MathRadical({ children: orSpace(rowOf(children)) })];
			case "mroot": return [new docx.MathRadical({
				children: argumentOf(first),
				degree: optionalOf(second)
			})];
			case "msup": return [new docx.MathSuperScript({
				children: argumentOf(first),
				superScript: argumentOf(second)
			})];
			case "msub": return [new docx.MathSubScript({
				children: argumentOf(first),
				subScript: argumentOf(second)
			})];
			case "msubsup": return [new docx.MathSubSuperScript({
				children: argumentOf(first),
				subScript: argumentOf(second),
				superScript: argumentOf(third)
			})];
			case "mmultiscripts": return multiScriptsOf(children);
			case "munder":
			case "mover":
			case "munderover": return underOverOf(element, children);
			case "mfenced": {
				var _element$attribs$open, _element$attribs$clos, _element$attribs$sepa;
				const open = (_element$attribs$open = element.attribs.open) !== null && _element$attribs$open !== void 0 ? _element$attribs$open : "(";
				const close = (_element$attribs$clos = element.attribs.close) !== null && _element$attribs$clos !== void 0 ? _element$attribs$clos : ")";
				const separator = ((_element$attribs$sepa = element.attribs.separators) !== null && _element$attribs$sepa !== void 0 ? _element$attribs$sepa : ",").trim().charAt(0);
				const parts = children.flatMap((child, index) => [...index > 0 && separator ? [new docx.MathRun({ text: separator })] : [], ...mathMlOf(child)]);
				return [new docx_math.MathBrackets({
					open,
					close,
					children: parts
				})];
			}
			case "mtable": return [new docx_math.MathMatrix({ rows: children.filter((row) => row.name === "mtr" || row.name === "mlabeledtr").map((row) => elementsOf(row).slice(row.name === "mlabeledtr" ? 1 : 0).map((cell) => rowOf(elementsOf(cell)))) })];
			case "mphantom": return [new docx_math.MathPhantom({ children: rowOf(children) })];
			default: return rowOf(children);
		}
	};
	/** The LaTeX an element of math keeps, such as KaTeX's annotation, or undefined if it keeps none */
	var latexIn = (math) => {
		const annotation = math.children.length === 0 ? void 0 : findAnnotation(math);
		return annotation && textOf(annotation);
	};
	var findAnnotation = (element) => {
		for (const child of elementsOf(element)) {
			var _child$attribs$encodi;
			if (child.name === "annotation" && /^(?:application\/x-tex|tex|latex|application\/x-latex)$/i.test((_child$attribs$encodi = child.attribs.encoding) !== null && _child$attribs$encodi !== void 0 ? _child$attribs$encodi : "")) return child;
			const found = findAnnotation(child);
			if (found) return found;
		}
	};
	var ANNOTATIONS = /* @__PURE__ */ new Set(["annotation", "annotation-xml"]);
	/**
	* Whether MathML nests deeper than it is read. An element is one deeper than the one it is in, and an `<mmultiscripts>`
	* is one deeper for each of its pairs of scripts, as each is written around those before it
	*/
	var isTooDeep = (math) => {
		const depths = /* @__PURE__ */ new Map();
		for (const element of descendantsOf(math)) {
			var _depths$get;
			const levels = element.name === "mmultiscripts" ? Math.ceil(elementsOf(element).length / 2) : 1;
			const depth = ANNOTATIONS.has(element.name) ? -1e400 : ((_depths$get = depths.get(element.parent)) !== null && _depths$get !== void 0 ? _depths$get : 0) + levels;
			if (depth > 512) return true;
			depths.set(element, depth);
		}
		return false;
	};
	/**
	* A `<math>`'s components: from its LaTeX, if it keeps it, or its MathML. LaTeX that can't be read has its MathML used
	* instead, and MathML that is too deep throws an error.
	*/
	var mathOf = (math) => {
		const latex = latexIn(math);
		if (latex !== void 0) try {
			return (0, docx_math.latexToMath)(latex);
		} catch (_unused) {}
		if (isTooDeep(math)) throw new Error(`It nests more than 512 deep`);
		return mathMlOf(math);
	};
	/**
	* The LaTeX of an editor's element of math, if it is one: Quill's `.ql-formula` and TipTap's math keep it in an
	* attribute, CKEditor's `.math-tex` and `<script type="math/tex">` in their text.
	*/
	var editorLatexOf = (element) => {
		var _attribs$type;
		const { attribs } = element;
		if (attribs["data-latex"] !== void 0) return attribs["data-latex"];
		if (hasClass(element, "ql-formula") && attribs["data-value"] !== void 0) return attribs["data-value"];
		return hasClass(element, "math-tex") || element.name === "script" && /^math\/tex\b/i.test((_attribs$type = attribs.type) !== null && _attribs$type !== void 0 ? _attribs$type : "") ? textOf(element) : void 0;
	};
	/** Whether an element shows math that the HTML also has as MathML, such as KaTeX's HTML, which is left out */
	var isMathRendering = (element) => hasClass(element, "katex-html");
	// src/html/notes.ts
	/** The notes of HTML that has none */
	var NO_NOTES = {
		references: /* @__PURE__ */ new Map(),
		notes: /* @__PURE__ */ new Map(),
		containers: /* @__PURE__ */ new Set(),
		hidden: /* @__PURE__ */ new Set()
	};
	var BLOCKS = /* @__PURE__ */ new Set([
		"p",
		"div",
		"li",
		"dd",
		"aside",
		"section",
		"article",
		"blockquote",
		"footer",
		"td",
		"th",
		"pre"
	]);
	var INLINE = /* @__PURE__ */ new Set([
		"sup",
		"sub",
		"span",
		"small",
		"b",
		"strong",
		"i",
		"em",
		"u",
		"s",
		"mark",
		"font",
		"a"
	]);
	var HEADINGS$1 = /* @__PURE__ */ new Set([
		"h1",
		"h2",
		"h3",
		"h4",
		"h5",
		"h6"
	]);
	var words = (value) => (value !== null && value !== void 0 ? value : "").toLowerCase().split(/\s+/);
	var WORD_REFERENCE = /mso-(foot|end)note-id\s*:/i;
	var WORD_NOTE = /mso-element\s*:\s*(foot|end)note\s*(?:;|$)/i;
	/** Whether Word's HTML says an element is a footnote's or an endnote's, as its reference or the note */
	var wordKindOf = (element, style) => {
		var _style$exec, _element$attribs$styl;
		const kind = (_style$exec = style.exec((_element$attribs$styl = element.attribs.style) !== null && _element$attribs$styl !== void 0 ? _element$attribs$styl : "")) === null || _style$exec === void 0 ? void 0 : _style$exec[1].toLowerCase();
		return kind === void 0 ? void 0 : kind === "end" ? "endnote" : "footnote";
	};
	/** Whether a link says it is a note's reference, or the mark it is in does */
	var saysItIsReference = (link) => [link, link.parent].some((element) => words(element.attribs.role).includes("doc-noteref") || words(element.attribs["epub:type"]).includes("noteref") || words(element.attribs.rel).includes("footnote") || element.attribs["data-footnote-ref"] !== void 0 || element.attribs["data-type"] === "footnote-reference" || hasClass(element, "footnote-ref") || hasClass(element, "footnote-reference") || wordKindOf(element, WORD_REFERENCE) !== void 0);
	/** Whether an element says it is a note */
	var saysItIsNote = (element) => words(element.attribs.role).some((role) => role === "doc-footnote" || role === "doc-endnote") || words(element.attribs["epub:type"]).some((type) => type === "footnote" || type === "endnote" || type === "rearnote") || element.attribs["data-type"] === "footnote" || hasClass(element, "footnote-item") || wordKindOf(element, WORD_NOTE) !== void 0;
	/** Whether an element says it is a list or section of notes */
	var saysItHasNotes = (element) => {
		var _element$attribs$styl2;
		return words(element.attribs.role).some((role) => role === "doc-endnotes" || role === "doc-footnotes") || words(element.attribs["epub:type"]).some((type) => type === "footnotes" || type === "endnotes" || type === "rearnotes") || element.attribs["data-footnotes"] !== void 0 || [
			"footnotes",
			"footnote",
			"footnote-list",
			"footnotes-list",
			"references",
			"reflist",
			"mw-references-wrap"
		].some((name) => hasClass(element, name)) || /mso-element\s*:\s*(?:footnote|endnote)-list/i.test((_element$attribs$styl2 = element.attribs.style) !== null && _element$attribs$styl2 !== void 0 ? _element$attribs$styl2 : "");
	};
	/** Whether a link's text is a note's mark, such as `1`, `[12]`, `(a)` or `*` */
	var isMark = (link) => /^[[({]?[^\s[\](){}]{1,6}[\])}]?$/u.test(textOf(link).replace(/\s+/g, ""));
	/** The elements an element is in, nearest first, up to the body */
	var ancestorsOf = (element, body) => {
		const ancestors = [];
		let { parent } = element;
		while ((parent === null || parent === void 0 ? void 0 : parent.type) === "tag" && parent !== body) {
			ancestors.push(parent);
			({parent} = parent);
		}
		return ancestors;
	};
	var isIn = (element, container, body) => element === container || ancestorsOf(element, body).includes(container);
	/**
	* Finds the notes of HTML.
	*
	* @param body - The HTML's body
	* @param kind - What the notes are in Word, other than those of Word's own HTML, which says
	*/
	var notesOf = (body, kind) => {
		const elements = descendantsOf(body);
		const links = elements.filter((element) => {
			var _hrefOf;
			return element.name === "a" && ((_hrefOf = hrefOf(element)) === null || _hrefOf === void 0 ? void 0 : _hrefOf.startsWith("#"));
		});
		if (links.length === 0) return NO_NOTES;
		const order = new Map(elements.map((element, index) => [element, index]));
		const byId = /* @__PURE__ */ new Map();
		const byName = /* @__PURE__ */ new Map();
		for (const element of elements) for (const [map, key] of [[byId, element.attribs.id], [byName, element.name === "a" ? element.attribs.name : void 0]]) if (key !== void 0 && !map.has(key)) map.set(key, element);
		const targetOf = (link) => {
			var _byId$get;
			const id = decodeFragment(hrefOf(link).slice(1));
			return (_byId$get = byId.get(id)) !== null && _byId$get !== void 0 ? _byId$get : byName.get(id);
		};
		const targets = new Set(links.flatMap((link) => {
			var _targetOf;
			return (_targetOf = targetOf(link)) !== null && _targetOf !== void 0 ? _targetOf : [];
		}));
		/**
		* The <div> a note's block is the first of, when it is the note: Google Docs and Word write a note as a <div> of
		* its paragraphs, the first starting with its mark. It is the note when it has no other note, and not the link.
		*/
		const wrapperOf = (block, link) => {
			const parent = block.parent;
			return (block.name === "p" || block.name === "div") && parent !== body && parent.name === "div" && elementsOf(parent)[0] === block && !isIn(link, parent, body) && !descendantsOf(parent).some((element) => targets.has(element) && !isIn(element, block, body)) ? parent : void 0;
		};
		/** The note a link goes to: an element that says it is a note, or the block it is, or is the start of */
		const noteOf = (target, link) => {
			const around = [target, ...ancestorsOf(target, body)];
			const said = around.find(saysItIsNote);
			if (said) return said;
			let note = around.find((element) => BLOCKS.has(element.name));
			let wrapper = note && wrapperOf(note, link);
			while (wrapper) {
				note = wrapper;
				wrapper = wrapperOf(note, link);
			}
			return note;
		};
		/** The ids that a note's links back to a reference go to: the reference's, and those of the mark it is in */
		const idsOf = (link) => {
			const around = [link, ...ancestorsOf(link, body)];
			const block = around.findIndex((element) => !INLINE.has(element.name));
			return new Set(around.slice(0, block === -1 ? around.length : block).flatMap((element) => [element.attribs.id, ...element.name === "a" ? [element.attribs.name] : []]).filter((id) => id !== void 0));
		};
		const candidates = links.flatMap((link) => {
			const target = targetOf(link);
			const note = target && noteOf(target, link);
			if (!note || order.get(note) <= order.get(link) || isIn(note, link, body)) return [];
			const ids = idsOf(link);
			const linksBack = descendantsOf(note).filter((element) => {
				var _hrefOf2;
				return element.name === "a" && ((_hrefOf2 = hrefOf(element)) === null || _hrefOf2 === void 0 ? void 0 : _hrefOf2.startsWith("#")) === true && ids.has(decodeFragment(hrefOf(element).slice(1)));
			});
			return saysItIsReference(link) || isMark(link) && (linksBack.length > 0 || saysItIsNote(note) || ancestorsOf(note, body).some(saysItHasNotes)) ? [{
				link,
				note,
				linksBack
			}] : [];
		});
		const notedElements = new Set(candidates.map(({ note }) => note));
		const references = candidates.filter(({ link }) => !ancestorsOf(link, body).some((element) => notedElements.has(element)));
		if (references.length === 0) return NO_NOTES;
		const notes = /* @__PURE__ */ new Map();
		const linksBackOf = /* @__PURE__ */ new Map();
		for (const { link, note, linksBack } of references) {
			var _linksBackOf$get;
			if (!notes.has(note)) {
				var _ref, _wordKindOf;
				notes.set(note, { kind: (_ref = (_wordKindOf = wordKindOf(link, WORD_REFERENCE)) !== null && _wordKindOf !== void 0 ? _wordKindOf : wordKindOf(note, WORD_NOTE)) !== null && _ref !== void 0 ? _ref : kind });
			}
			linksBackOf.set(note, [...(_linksBackOf$get = linksBackOf.get(note)) !== null && _linksBackOf$get !== void 0 ? _linksBackOf$get : [], ...linksBack]);
		}
		const hidden = /* @__PURE__ */ new Set();
		for (const [note, linksBack] of linksBackOf) {
			const skipped = new Set(linksBack);
			for (const linkBack of linksBack) {
				var _wordless$pop;
				const around = ancestorsOf(linkBack, body);
				const wordless = around.slice(0, around.indexOf(note)).filter((wrapper) => !new RegExp("[\\p{L}\\p{N}]", "u").test(textOf(wrapper, skipped)));
				hidden.add(linkBack).add((_wordless$pop = wordless.pop()) !== null && _wordless$pop !== void 0 ? _wordless$pop : linkBack);
			}
		}
		const containers = /* @__PURE__ */ new Set();
		const isLeftOut = (element) => notes.has(element) || containers.has(element) || hidden.has(element);
		for (const note of notes.keys()) for (const ancestor of ancestorsOf(note, body)) {
			if (!ancestor.children.every((child) => child.type === "text" ? !/\S/.test(child.data) : !isElement(child) || isLeftOut(child) || child.name === "hr" || child.name === "br" || saysItHasNotes(ancestor) && (HEADINGS$1.has(child.name) || child.attribs.role === "heading") || textOf(child).trim() === "" && !descendantsOf(child).some((inner) => [
				"img",
				"svg",
				"math",
				"input",
				"table"
			].includes(inner.name)))) break;
			containers.add(ancestor);
		}
		for (const rule of elements.filter((element) => element.name === "hr" && !containers.has(element.parent))) {
			const after = rule.parent.children.slice(rule.parent.children.indexOf(rule) + 1);
			if (after.every((child) => child.type === "tag" ? isLeftOut(child) || child.name === "br" : child.type !== "text" || !/\S/.test(child.data)) && after.some((child) => child.type === "tag" && isLeftOut(child))) hidden.add(rule);
		}
		return {
			references: new Map(references.map(({ link, note }) => [link, notes.get(note)])),
			notes,
			containers,
			hidden
		};
	};
	// src/html/write-inline.ts
	/**
	* Writes a paragraph's content as docx's runs, hyperlinks and bookmarks, after collapsing its spaces as CSS does.
	*
	* @module
	*/
	var COLLAPSIBLE = /[ \t\n\r\f]+/g;
	var NEW_LINE = /\r\n|\r|\n/;
	/** Whether text ends in a word that already has a letter or number, in it or, if `inWord`, before it */
	var endsInWord = (text, inWord) => {
		const words = text.split(new RegExp("[\\s\\p{Pd}/]", "u"));
		return new RegExp("[\\p{L}\\p{N}]", "u").test(words[words.length - 1]) || inWord && words.length === 1;
	};
	/**
	* The locale whose rules change the case of text. Only Turkish and Azerbaijani need one, as they have an i with a dot and
	* one without. Others don't get one, as a `lang` that isn't valid, such as `en_US`, throws, and Greek loses its accents
	*/
	var caseLocaleOf = (language) => {
		var _exec;
		return (_exec = /^(tr|az)(?=-|$)/i.exec(language !== null && language !== void 0 ? language : "")) === null || _exec === void 0 ? void 0 : _exec[0];
	};
	/** Text with `text-transform`'s lowercase, or capitals at the start of words, the first of which may continue one before it */
	var transformed = (text, transform, language, inWord) => {
		const locale = caseLocaleOf(language);
		if (transform === "lowercase") return locale ? text.toLocaleLowerCase(locale) : text.toLowerCase();
		return transform === "capitalize" ? text.replace(new RegExp("[^\\s\\p{Pd}/]+", "gu"), (word, offset) => offset === 0 && inWord ? word : word.replace(new RegExp("^([^\\p{L}\\p{N}]*)(\\p{L})", "u"), (_, opening, letter) => opening + (locale ? letter.toLocaleUpperCase(locale) : letter.toUpperCase()))) : text;
	};
	/**
	* Collapses a paragraph's spaces as CSS does: in text whose `white-space` collapses them, spaces, tabs and new lines
	* are one space, which is left out at the start and end of a line and after another space, whatever elements it is
	* between. Preserved text, such as `<pre>`'s, keeps its spaces, and its tabs and new lines are tabs and line breaks.
	* A line break that ends the paragraph is left out, as it starts a line with nothing on it.
	*/
	var collapse = (content) => {
		const pieces = [];
		let lineStart = true;
		let previous = "";
		let inWord = false;
		let space;
		const addSpace = () => {
			if (space) {
				pieces.push(space);
				previous = " ";
				inWord = false;
				space = void 0;
			}
		};
		const addText = (text, item) => {
			if (text !== "") {
				var _item$format$language;
				addSpace();
				pieces.push({
					type: "text",
					text: transformed(text, item.transform, (_item$format$language = item.format.language) === null || _item$format$language === void 0 ? void 0 : _item$format$language.value, inWord),
					format: item.format,
					link: item.link,
					revision: item.revision
				});
				previous = text[text.length - 1];
				inWord = endsInWord(text, inWord);
				lineStart = false;
			}
		};
		const addBreak = (format, link) => {
			pieces.push({
				type: "break",
				format,
				link
			});
			space = void 0;
			lineStart = true;
			previous = "";
			inWord = false;
		};
		for (const item of content) if (item.type === "bookmark") pieces.push(item);
		else if (item.type === "atom") {
			addSpace();
			pieces.push(item);
			lineStart = false;
			previous = "￼";
			inWord = false;
		} else if (item.type === "break") addBreak(item.format, item.link);
		else if (item.whiteSpaceCollapse === "preserve" || item.whiteSpaceCollapse === "break-spaces") for (const [index, line] of item.text.split(NEW_LINE).entries()) {
			if (index > 0) addBreak(item.format, item.link);
			for (const [partIndex, part] of line.split("	").entries()) {
				if (partIndex > 0) {
					addSpace();
					pieces.push({
						type: "tab",
						format: item.format,
						link: item.link,
						revision: item.revision
					});
					previous = "	";
					inWord = false;
					lineStart = false;
				}
				addText(part, item);
			}
		}
		else {
			const lines = item.whiteSpaceCollapse === "preserve-breaks" ? item.text.split(NEW_LINE) : [item.text];
			for (const [index, line] of lines.entries()) {
				if (index > 0) addBreak(item.format, item.link);
				for (const part of line.replace(COLLAPSIBLE, " ").split(/( )/)) if (part === " ") {
					if (!lineStart && !space && previous !== " ") space = {
						type: "text",
						text: " ",
						format: item.format,
						link: item.link,
						revision: item.revision
					};
				} else addText(part, item);
			}
		}
		const last = pieces.map((piece) => piece.type).lastIndexOf("break");
		return last !== -1 && pieces.slice(last + 1).every((piece) => piece.type === "bookmark") ? [...pieces.slice(0, last), ...pieces.slice(last + 1)] : pieces;
	};
	var sameFormat = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	/** Runs of text, tabs and line breaks, with each stretch of one formatting and revision in one run */
	var runsOf = (pieces, idOf) => {
		const runs = [];
		let breaks = 0;
		let children = [];
		let current;
		const flush = () => {
			if (current === void 0) return;
			const options = _objectSpread2(_objectSpread2(_objectSpread2({}, current.format), breaks > 0 ? { break: breaks } : {}), {}, { children });
			const { revision } = current;
			if (revision === void 0) runs.push(new docx.TextRun(options));
			else {
				const change = {
					id: idOf(),
					author: revision.author,
					date: revision.date
				};
				runs.push(revision.kind === "insertion" ? new docx.InsertedTextRun(_objectSpread2(_objectSpread2({}, options), change)) : new docx.DeletedTextRun(_objectSpread2(_objectSpread2({}, options), change)));
			}
			breaks = 0;
			children = [];
			current = void 0;
		};
		for (const piece of pieces) if (piece.type === "break") {
			flush();
			breaks++;
		} else {
			var _current;
			if (current && (!sameFormat(current.format, piece.format) || current.revision !== piece.revision)) flush();
			current = (_current = current) !== null && _current !== void 0 ? _current : piece;
			const last = children[children.length - 1];
			if (piece.type === "tab") children.push(new docx.Tab());
			else if (typeof last === "string") children[children.length - 1] = last + piece.text;
			else children.push(piece.text);
		}
		flush();
		if (breaks > 0) runs.push(new docx.TextRun(_objectSpread2(_objectSpread2({}, pieces[pieces.length - 1].format), {}, { break: breaks })));
		return runs;
	};
	/** The content of a link, or of the text between links: its runs, with images and other content between them */
	var childrenOf = (pieces, idOf) => {
		const children = [];
		let runs = [];
		for (const piece of pieces) if (piece.type === "atom") {
			children.push(...runsOf(runs, idOf), piece.child);
			runs = [];
		} else runs.push(piece);
		return [...children, ...runsOf(runs, idOf)];
	};
	/**
	* Writes a paragraph's content: its text in runs, with links in hyperlinks, and its images, checkboxes and other
	* content as they are.
	*
	* @param content - The paragraph's content
	* @param idOf - Gives each tracked change an id no other in the document has
	*/
	var writeInline = (content, idOf) => {
		const pieces = collapse(content);
		const children = [];
		let index = 0;
		while (index < pieces.length) {
			const piece = pieces[index];
			if (piece.type === "bookmark") {
				children.push(new docx.Bookmark({
					id: piece.name,
					children: []
				}));
				index++;
				continue;
			}
			const { link } = piece;
			let end = index + 1;
			while (end < pieces.length && pieces[end].type !== "bookmark" && pieces[end].link === link) end++;
			const written = childrenOf(pieces.slice(index, end), idOf);
			if (link === void 0) children.push(...written);
			else if ("href" in link) children.push(new docx.ExternalHyperlink({
				link: link.href,
				tooltip: link.tooltip,
				children: written
			}));
			else children.push(new docx.InternalHyperlink({
				anchor: link.anchor,
				tooltip: link.tooltip,
				children: written
			}));
			index = end;
		}
		return children;
	};
	// src/html/write-blocks.ts
	/**
	* Writes blocks as docx's paragraphs and tables, with their lists numbered, each page or column break in the block
	* after it, a hidden paragraph between two tables, the space above and below a table in the paragraphs next to it, and
	* their notes' references as footnotes' and endnotes' references.
	*
	* @module
	*/
	/** A cell's content with the break before its table or row, as Word moves them with it. An empty cell gets a paragraph for it */
	var withBreakBefore = (content, kind) => [
		{
			type: "block-break",
			kind
		},
		...content,
		...content.some((block) => block.type !== "block-break") ? [] : [{
			type: "paragraph",
			format: {},
			content: []
		}]
	];
	/**
	* A paragraph that keeps two tables apart, as Word joins tables that are next to each other into one. Its mark is hidden,
	* as in the one Word puts there, so it takes no space. With space between the tables it is shown, as a line a point high
	* under the rest of that space, and with none after it, as it would have that of the document's styles.
	*
	* @param space - The space between the tables, in twips
	*/
	var createTableSeparator = (space) => space > 0 ? new docx.Paragraph({ spacing: {
		before: Math.max(space - 20, 0),
		after: 0,
		line: 20,
		lineRule: docx.LineRuleType.EXACT
	} }) : new docx.Paragraph({ run: { vanish: true } });
	/**
	* The space that a table adds to that of the block next to it on a side: its own there, less the smaller of the two
	* blocks' margins, which join, so only the larger is shown. A block that isn't a table adds none.
	*
	* @param margin - The margin of the block next to it, in twips
	*/
	var tableSpaceOf = (block, side, margin = 0) => {
		var _block$spacing$side, _block$spacing, _block$margin$side, _block$margin;
		return (block === null || block === void 0 ? void 0 : block.type) === "table" ? ((_block$spacing$side = (_block$spacing = block.spacing) === null || _block$spacing === void 0 ? void 0 : _block$spacing[side]) !== null && _block$spacing$side !== void 0 ? _block$spacing$side : 0) - Math.min((_block$margin$side = (_block$margin = block.margin) === null || _block$margin === void 0 ? void 0 : _block$margin[side]) !== null && _block$margin$side !== void 0 ? _block$margin$side : 0, margin) : 0;
	};
	/**
	* The space that the paragraph above a paragraph adds to the space before it. Word shows the larger of the space after
	* the first and the space before the second, which is right for their margins, as they join. What either has on top of
	* its margin, such as padding, is between the two margins in a browser, so when both have more space than the smaller
	* margin, the first's is added to the second's, less that margin. None is added after a block that floats or is
	* positioned, as the paragraph isn't below it in a browser.
	*/
	var paragraphSpaceOf = (above, block) => {
		var _above$format$spacing, _above$format$spacing2, _above$margin$after, _above$margin, _block$margin$before, _block$margin2, _block$format$spacing, _block$format$spacing2;
		if ((above === null || above === void 0 ? void 0 : above.type) !== "paragraph" || above.isOutOfFlow) return 0;
		const after = (_above$format$spacing = (_above$format$spacing2 = above.format.spacing) === null || _above$format$spacing2 === void 0 ? void 0 : _above$format$spacing2.after) !== null && _above$format$spacing !== void 0 ? _above$format$spacing : 0;
		const joined = Math.min((_above$margin$after = (_above$margin = above.margin) === null || _above$margin === void 0 ? void 0 : _above$margin.after) !== null && _above$margin$after !== void 0 ? _above$margin$after : 0, (_block$margin$before = (_block$margin2 = block.margin) === null || _block$margin2 === void 0 ? void 0 : _block$margin2.before) !== null && _block$margin$before !== void 0 ? _block$margin$before : 0);
		return Math.min(after, (_block$format$spacing = (_block$format$spacing2 = block.format.spacing) === null || _block$format$spacing2 === void 0 ? void 0 : _block$format$spacing2.before) !== null && _block$format$spacing !== void 0 ? _block$format$spacing : 0) > joined ? after - joined : 0;
	};
	/** A paragraph's format with more space on a side, when there is any to add */
	var spaced = (format, side, space) => {
		var _format$spacing$side, _format$spacing;
		return space > 0 ? _objectSpread2(_objectSpread2({}, format), {}, { spacing: _objectSpread2(_objectSpread2({}, format.spacing), {}, { [side]: ((_format$spacing$side = (_format$spacing = format.spacing) === null || _format$spacing === void 0 ? void 0 : _format$spacing[side]) !== null && _format$spacing$side !== void 0 ? _format$spacing$side : 0) + space }) }) : format;
	};
	/**
	* Writes blocks. A break that ends the blocks is left out, as it would start a page or column with nothing on it.
	*
	* @param blocks - The blocks, in order
	* @param idOf - Gives each tracked change an id no other in the document has
	*/
	var writeBlocks = (blocks, idOf) => {
		const numbering = numberLists(blocks);
		const written = [];
		let pending;
		for (const [index, block] of blocks.entries()) {
			if (block.type === "block-break") {
				pending = pending === "page" ? pending : block.kind;
				continue;
			}
			if (block.type === "paragraph") {
				var _block$margin3, _block$margin4;
				const list = numbering.get(block);
				const children = writeInline(withNotes(block.content, idOf), idOf);
				const before = tableSpaceOf(blocks[index - 1], "after", (_block$margin3 = block.margin) === null || _block$margin3 === void 0 ? void 0 : _block$margin3.before) + paragraphSpaceOf(blocks[index - 1], block);
				const after = tableSpaceOf(blocks[index + 1], "before", (_block$margin4 = block.margin) === null || _block$margin4 === void 0 ? void 0 : _block$margin4.after);
				written.push(new docx.Paragraph(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2({}, spaced(spaced(block.format, "before", before), "after", after)), pending === "page" ? { pageBreakBefore: true } : {}), list ? { numbering: {
					reference: list.reference,
					level: list.level
				} } : {}), {}, { children: pending === "column" ? [new docx.ColumnBreak(), ...children] : children })));
			} else {
				const breakBefore = pending;
				if (written[written.length - 1] instanceof docx.Table) {
					var _block$margin5, _block$spacing$before, _block$spacing2;
					const above = blocks[index - 1];
					const space = above.type === "table" ? tableSpaceOf(above, "after", (_block$margin5 = block.margin) === null || _block$margin5 === void 0 ? void 0 : _block$margin5.before) + ((_block$spacing$before = (_block$spacing2 = block.spacing) === null || _block$spacing2 === void 0 ? void 0 : _block$spacing2.before) !== null && _block$spacing$before !== void 0 ? _block$spacing$before : 0) : 0;
					written.push(createTableSeparator(space));
				}
				written.push(new docx.Table(_objectSpread2(_objectSpread2({}, block.options), {}, { rows: block.rows.map((row, rowIndex) => new docx.TableRow(_objectSpread2(_objectSpread2({}, row.options), {}, { children: row.cells.map((cell, cellIndex) => new docx.TableCell(_objectSpread2(_objectSpread2({}, cell.options), {}, { children: writeBlocks(rowIndex === 0 && cellIndex === 0 && breakBefore ? withBreakBefore(cell.content, breakBefore) : cell.content, idOf) }))) }))) })));
			}
			pending = void 0;
		}
		return written;
	};
	/**
	* A paragraph's content, with each note's reference written as a footnote's or endnote's reference with the note's
	* paragraphs, which each reference has a copy of, as Word's notes have one reference each. The reference to a note that
	* isn't read, such as a hidden one, is written as it is in the HTML.
	*
	* @param content - The paragraph's content
	* @param idOf - Gives each tracked change an id no other in the document has
	*/
	var withNotes = (content, idOf) => content.flatMap((item) => {
		if (item.type !== "note") return [item];
		const { note } = item;
		if (note.content === void 0) return withNotes(item.fallback, idOf);
		const children = writeBlocks(note.content, idOf);
		return [{
			type: "atom",
			child: note.kind === "endnote" ? new docx.EndnoteReferenceRun({ children }) : new docx.FootnoteReferenceRun({ children })
		}];
	});
	// src/html/read-html.ts
	var _excluded = ["indent"];
	var USER_AGENT_STYLE_SHEET = compileUserAgentStyleSheet(USER_AGENT_STYLES);
	var HEADINGS = {
		h1: docx.HeadingLevel.HEADING_1,
		h2: docx.HeadingLevel.HEADING_2,
		h3: docx.HeadingLevel.HEADING_3,
		h4: docx.HeadingLevel.HEADING_4,
		h5: docx.HeadingLevel.HEADING_5,
		h6: docx.HeadingLevel.HEADING_6
	};
	var INLINE_DISPLAYS = /* @__PURE__ */ new Set([
		"inline",
		"inline-block",
		"inline-flex",
		"inline-grid",
		"inline-table",
		"contents",
		"ruby",
		"ruby-base",
		"ruby-text"
	]);
	var ITEM_CONTAINERS = /* @__PURE__ */ new Set(["flex", "grid"]);
	var PARAGRAPHS = /* @__PURE__ */ new Set([
		"p",
		"h1",
		"h2",
		"h3",
		"h4",
		"h5",
		"h6",
		"dt",
		"dd"
	]);
	var UNSUPPORTED = /* @__PURE__ */ new Set([
		"iframe",
		"video",
		"audio",
		"canvas",
		"object",
		"embed",
		"applet",
		"frame",
		"frameset",
		"portal",
		"fencedframe"
	]);
	var SHOWN_WITHOUT_TEXT = /* @__PURE__ */ new Set([
		"img",
		"svg",
		"math",
		"input",
		"hr"
	]);
	/** Whether an element that `visibility: hidden` hides is left out whole: math, and an image with nothing visible in it */
	var isHiddenWhole = (element) => element.name === "svg" ? !descendantsOf(element).some(({ attribs }) => {
		var _attribs$style;
		return attribs.visibility === "visible" || /visibility\s*:\s*visible/i.test((_attribs$style = attribs.style) !== null && _attribs$style !== void 0 ? _attribs$style : "");
	}) : SHOWN_WITHOUT_TEXT.has(element.name) || editorLatexOf(element) !== void 0;
	var LISTS = /* @__PURE__ */ new Set([
		"ul",
		"ol",
		"menu",
		"dir"
	]);
	var UNSAFE_LINK = /^(?:javascript|vbscript|data|livescript):/i;
	var QUOTES = [["“", "”"], ["‘", "’"]];
	/** A bookmark name that Word allows: letters, digits and underscores, starting with a letter, and at most 40 characters */
	var bookmarkNameOf = (id, taken) => {
		const name = id.replace(new RegExp("[^\\p{L}\\p{N}_]", "gu"), "_");
		const valid = (new RegExp("^\\p{L}", "u").test(name) ? name : `_${name}`).slice(0, 40);
		let unique = valid;
		for (let suffix = 2; taken.has(unique.toLowerCase()); suffix++) unique = `${valid.slice(0, 40 - `_${suffix}`.length)}_${suffix}`;
		return unique;
	};
	/**
	* The ids that links in the document go to, and their bookmark names
	*
	* @param skipped - Links that aren't written as links: notes' references, and their notes' links back to them
	*/
	var bookmarksOf = (body, skipped) => {
		const elements = descendantsOf(body);
		const ids = new Set(elements.flatMap((element) => [element.attribs.id, ...element.name === "a" ? [element.attribs.name] : []]));
		const targets = /* @__PURE__ */ new Map();
		const taken = /* @__PURE__ */ new Set();
		for (const element of elements) {
			const href = element.name === "a" && !skipped.has(element) ? hrefOf(element) : void 0;
			const id = (href === null || href === void 0 ? void 0 : href.startsWith("#")) ? decodeFragment(href.slice(1)) : void 0;
			if (id === void 0 || targets.has(id)) continue;
			const name = id === "" || id.toLowerCase() === "top" && !ids.has(id) ? "_top" : bookmarkNameOf(id, taken);
			targets.set(id, name);
			taken.add(name.toLowerCase());
		}
		return targets;
	};
	var isBlockDisplay = (display) => !INLINE_DISPLAYS.has(display);
	/** Whether inline content has anything to show, rather than only spaces that are collapsed away and bookmarks */
	var hasContent = (content) => content.some((item) => item.type === "atom" || item.type === "break" || item.type === "note" || item.type === "text" && (/[^ \t\n\r\f]/.test(item.text) || item.whiteSpaceCollapse !== "collapse" && item.text !== ""));
	/**
	* Groups content into blocks: blocks as they are, and the inline content between them in paragraphs of the format
	* given. Bookmarks in inline content with nothing else go in the next paragraph, or the last if there is none after.
	*
	* @returns The blocks, and the bookmarks after them if there is no paragraph for them to go in
	*/
	var toBlocks = (contents, format) => {
		const blocks = [];
		let inline = [];
		let bookmarks = [];
		const flush = () => {
			if (hasContent(inline)) {
				blocks.push({
					type: "paragraph",
					format,
					content: [...bookmarks, ...inline]
				});
				bookmarks = [];
			} else bookmarks = [...bookmarks, ...inline.filter((item) => item.type === "bookmark")];
			inline = [];
		};
		for (const content of contents) {
			if (!isBlock(content)) {
				inline.push(content);
				continue;
			}
			flush();
			if (content.type === "empty-block") continue;
			if (content.type === "paragraph" && bookmarks.length > 0) {
				blocks.push(_objectSpread2(_objectSpread2({}, content), {}, { content: [...bookmarks, ...content.content] }));
				bookmarks = [];
			} else blocks.push(content);
		}
		flush();
		if (bookmarks.length > 0) {
			const last = blocks.map((block) => block.type).lastIndexOf("paragraph");
			if (last !== -1) {
				const paragraph = blocks[last];
				blocks[last] = _objectSpread2(_objectSpread2({}, paragraph), {}, { content: [...paragraph.content, ...bookmarks] });
				bookmarks = [];
			}
		}
		return [...blocks, ...bookmarks];
	};
	/** Blocks, and the bookmarks after them that have no paragraph to go in, apart */
	var withoutBookmarks = (contents) => ({
		blocks: contents.filter((content) => content.type !== "bookmark"),
		bookmarks: contents.filter((content) => content.type === "bookmark")
	});
	/** The bookmarks in a block, which are kept where the block itself is left out */
	var bookmarksIn = (block) => block.type === "paragraph" ? block.content.filter((item) => item.type === "bookmark") : block.type === "table" ? block.rows.flatMap(({ cells }) => cells.flatMap(({ content }) => content.flatMap(bookmarksIn))) : [];
	/** The indent of a list's text at a depth in lists, in twips, or nothing out of lists */
	var listIndentOf = (flow) => flow.listDepth === void 0 ? 0 : 720 * (flow.listDepth + 1);
	var points = (value) => typeof value === "number" ? value : 0;
	/** A table's or cell's width as Word has it: in twips, or a percentage */
	var widthOf = (size) => "points" in size ? {
		size: twips(size.points),
		type: docx.WidthType.DXA
	} : {
		size: `${Math.round(size.percent * 100) / 100}%`,
		type: docx.WidthType.PERCENTAGE
	};
	var VERTICAL_ALIGNMENTS = {
		top: docx.VerticalAlignTable.TOP,
		middle: docx.VerticalAlignTable.CENTER,
		bottom: docx.VerticalAlignTable.BOTTOM
	};
	var SIDES = [
		"top",
		"right",
		"bottom",
		"left"
	];
	/** Reads the content of an element, or a text, comment or other node */
	var readNodes = (nodes, state, conversion) => nodes.flatMap((node) => readNode(node, state, conversion));
	var readNode = (node, state, conversion) => {
		if (node.type === "text") return state.style.hidden ? [] : [textItem(node.data, state)];
		if (node.type === "comment") return /^\s*pagebreak\s*$/i.test(node.data) ? [{
			type: "block-break",
			kind: "page"
		}] : [];
		return isElement(node) ? readElement(node, state, conversion) : [];
	};
	var textItem = (text, state) => _objectSpread2(_objectSpread2(_objectSpread2({
		type: "text",
		text,
		format: state.format,
		whiteSpaceCollapse: state.style.whiteSpaceCollapse
	}, state.style.textTransform === "lowercase" || state.style.textTransform === "capitalize" ? { transform: state.style.textTransform } : {}), state.inline.link ? { link: state.inline.link } : {}), state.inline.revision ? { revision: state.inline.revision } : {});
	var atom = (child, state) => _objectSpread2({
		type: "atom",
		child
	}, state.inline.link ? { link: state.inline.link } : {});
	/** The state of an element's content: its style, and its inline formatting */
	var stateIn = (style, state, inline, flow = state.flow) => _objectSpread2(_objectSpread2({}, state), {}, {
		style,
		inline,
		flow,
		room: roomIn(style, state.style, state.room),
		format: runFormatOf(style, inline),
		depth: state.depth + 1,
		wrappers: style.display === "contents" ? state.wrappers + 1 : 0
	});
	/** Whether an element is in an `<svg>`, such as in a `<foreignObject>` of one */
	var isInSvg = (element) => {
		let { parent } = element;
		while (parent && !(isElement(parent) && parent.name === "svg")) ({parent} = parent);
		return parent !== null;
	};
	/** Whether a node has text, an input's value included, other than in an `<svg>`, whose text is part of its picture */
	var hasText = (node) => {
		const elements = isElement(node) ? descendantsOf(node) : [];
		return textOf(node, new Set(elements.filter(({ name }) => name === "svg"))).trim() !== "" || elements.some((element) => {
			var _element$attribs$type, _element$attribs$valu;
			return element.name === "input" && !/^(?:checkbox|radio|hidden)$/i.test((_element$attribs$type = element.attribs.type) !== null && _element$attribs$type !== void 0 ? _element$attribs$type : "") && ((_element$attribs$valu = element.attribs.value) !== null && _element$attribs$valu !== void 0 ? _element$attribs$valu : "").trim() !== "" && !isInSvg(element);
		});
	};
	/** Whether a node is an icon, a picture, a checkbox or a radio button, or an element with only those in it */
	var isIcon = (node) => isElement(node) && !hasText(node) && descendantsOf(node).some(({ name, attribs }) => {
		var _attribs$type;
		return name === "img" || name === "svg" || name === "input" && /^(?:checkbox|radio)$/i.test((_attribs$type = attribs.type) !== null && _attribs$type !== void 0 ? _attribs$type : "");
	});
	/**
	* Whether what is before or after an element is an icon, as next to a label, but for white space and empty elements. What is
	* next to the elements with `display: contents` it is at the edge of, `wrappers` of them, is next to it too
	*/
	var isNextToIcon = (element, wrappers) => ["prev", "next"].some((side) => {
		let sibling = element[side];
		let edge = element;
		let left = wrappers;
		while (sibling ? !isIcon(sibling) && !hasText(sibling) : left > 0) if (sibling) sibling = sibling[side];
		else {
			edge = edge.parent;
			sibling = edge[side];
			left--;
		}
		return sibling !== null && isIcon(sibling);
	});
	/**
	* An element's cascaded values, with those of a link, which has a colour of its own in a browser: the Hyperlink style's
	* here, rather than the colour of the text around it. One that is left out is text as any other, so it has none
	*/
	var cascadedOf = (element, { style }, conversion) => {
		var _cascaded$values$get;
		const cascaded = conversion.cascade(element, style.customProperties);
		return element.name === "a" && linkOf(element, _objectSpread2(_objectSpread2({}, conversion), {}, { warn: () => void 0 })) ? _objectSpread2(_objectSpread2({}, cascaded), {}, { values: new Map([...cascaded.values, ["color", [...(_cascaded$values$get = cascaded.values.get("color")) !== null && _cascaded$values$get !== void 0 ? _cascaded$values$get : [], "initial"]]]) }) : cascaded;
	};
	var readElement = (element, parentState, conversion) => {
		var _parentState$style$it, _element$attribs$type2, _element$attribs$styl;
		if (conversion.notes.hidden.has(element)) return [];
		if (parentState.depth >= 512) {
			conversion.warn({
				code: "too-deep",
				message: `Content in more than 512 elements in each other keeps its text, without its formatting`
			});
			return [textItem(textOf(element), parentState)];
		}
		const cascaded = cascadedOf(element, parentState, conversion);
		const computed = computeStyle(cascaded, parentState.style, element.attribs.lang);
		const tracked = conversion.options.trackChanges !== void 0 && (element.name === "ins" || element.name === "del");
		const isItem = ITEM_CONTAINERS.has((_parentState$style$it = parentState.style.itemContainer) !== null && _parentState$style$it !== void 0 ? _parentState$style$it : "") && INLINE_DISPLAYS.has(computed.display) && computed.display !== "contents" && hasText(element) && !isNextToIcon(element, parentState.wrappers);
		const isInContainer = parentState.style.itemContainer !== void 0;
		const itemDisplay = !isItem ? void 0 : computed.display === "inline-flex" ? "flex" : computed.display === "inline-grid" ? "grid" : "block";
		const itemContainer = itemDisplay === "flex" || itemDisplay === "grid" ? itemDisplay : void 0;
		const style = _objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2({}, computed), {}, { decorations: _objectSpread2(_objectSpread2({}, isInContainer || !isInlineBlock(computed.display) ? parentState.style.decorations : {}), tracked ? {} : computed.decorations) }, itemDisplay ? { display: itemDisplay } : {}), itemContainer ? { itemContainer } : {}), element.name === "table" && computed.blockAlign ? {
			textAlign: void 0,
			blockAlign: void 0
		} : {});
		if (style.hidden && isHiddenWhole(element)) {
			const breaks = isBlockDisplay(style.display) && !isBeside(style, parentState) ? withBreaks(style, []) : [];
			return style.display === "none" ? [] : endingLine(breaks, style, parentState);
		}
		const scriptType = element.name === "script" ? (_element$attribs$type2 = element.attribs.type) !== null && _element$attribs$type2 !== void 0 ? _element$attribs$type2 : "" : "";
		if (/^math\/tex\b/i.test(scriptType)) {
			const display = /[;\s]mode\s*=\s*display(?:[;\s]|$)/i.test(scriptType) ? "block" : "inline";
			return mathContent(element, _objectSpread2(_objectSpread2({}, style), {}, { display }), parentState, conversion, () => (0, docx_math.latexToMath)(textOf(element)), textOf(element));
		}
		if (style.display === "none" || /mso-list:\s*ignore/i.test((_element$attribs$styl = element.attribs.style) !== null && _element$attribs$styl !== void 0 ? _element$attribs$styl : "") || isMathRendering(element)) return [];
		if (readNote(element, style, parentState, conversion)) return [];
		if (conversion.notes.containers.has(element)) {
			readNodes(element.children, stateIn(style, parentState, {}), conversion);
			return [];
		}
		const note = conversion.notes.references.get(element);
		if (note) {
			const inLink = stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded));
			return [{
				type: "note",
				note,
				fallback: readNodes(element.children, inLink, conversion).flatMap((item) => isBlock(item) ? bookmarksIn(item) : [item])
			}];
		}
		return withBookmark(element, readShown(element, style, parentState, conversion, cascaded), conversion);
	};
	/** Reads an element that is shown where it is, without its bookmark */
	var readShown = (element, style, parentState, conversion, cascaded) => {
		var _element$attribs$styl2;
		const { name } = element;
		const state = _objectSpread2(_objectSpread2({}, parentState), {}, { style });
		const latex = editorLatexOf(element);
		if (latex !== void 0) return mathContent(element, style, parentState, conversion, () => (0, docx_math.latexToMath)(latex), latex);
		if (UNSUPPORTED.has(name)) {
			conversion.warn({
				code: "unsupported-element",
				message: `A document can't have an <${name}>, so it is left out`
			});
			return [];
		}
		switch (name) {
			case "br": return style.breakBefore === "page" || style.breakAfter === "page" ? [{
				type: "block-break",
				kind: "page"
			}] : [_objectSpread2({
				type: "break",
				format: parentState.format
			}, parentState.inline.link ? { link: parentState.inline.link } : {})];
			case "wbr": return [textItem("​", parentState)];
			case "img": {
				const image = imageOf(element, style, _objectSpread2(_objectSpread2({}, conversion), {}, { room: parentState.room }));
				return image === void 0 ? [] : placed(atom(image, parentState), style, parentState);
			}
			case "svg": return placed(atom(svgImageOf(element, style, parentState.room), parentState), style, parentState);
			case "math": return mathContent(element, style, parentState, conversion, () => mathOf(element), textOf(element));
			case "input": return inputOf(element, parentState);
			case "select": {
				var _options$find;
				const options = elementsOf(element).flatMap((child) => child.name === "optgroup" ? elementsOf(child) : [child]);
				const selected = (_options$find = options.find((option) => option.attribs.selected !== void 0)) !== null && _options$find !== void 0 ? _options$find : options[0];
				return selected ? [textItem(textOf(selected), stateIn(style, parentState, parentState.inline))] : [];
			}
			case "hr": return withBreaks(style, withMargins(style, {
				type: "paragraph",
				format: horizontalRuleOf(style, parentState),
				content: []
			}));
			case "table": return endingLine(readTable(element, style, parentState, conversion), style, parentState);
			case "q": {
				const [open, close] = QUOTES[parentState.quotes % 2];
				const insideQuote = _objectSpread2(_objectSpread2({}, stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded))), {}, { quotes: parentState.quotes + 1 });
				const content = readInline(element, style, parentState, insideQuote, conversion);
				return [
					textItem(open, insideQuote),
					...content,
					textItem(close, insideQuote)
				];
			}
			case "rt": {
				const insideRuby = stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded));
				const content = readInline(element, style, parentState, insideRuby, conversion);
				return hasRp(element.parent) ? content : [
					textItem("(", insideRuby),
					...content,
					textItem(")", insideRuby)
				];
			}
		}
		if (LISTS.has(name)) return endingLine(readList(element, style, state, conversion), style, parentState);
		if (name === "li" || /mso-list:\s*l\d+\s+level\d+/i.test((_element$attribs$styl2 = element.attribs.style) !== null && _element$attribs$styl2 !== void 0 ? _element$attribs$styl2 : "")) return readStrayItem(element, style, state, conversion);
		if (isBlockDisplay(style.display)) {
			const inline = inlineOf(element, _objectSpread2(_objectSpread2({}, style), {}, { wordStyle: void 0 }), parentState, conversion, cascaded);
			return endingLine(readBlock(element, style, _objectSpread2(_objectSpread2({}, parentState), {}, { inline }), conversion), style, parentState);
		}
		return readInline(element, style, parentState, stateIn(style, parentState, inlineOf(element, style, parentState, conversion, cascaded)), conversion);
	};
	/**
	* Whether an element is a box that can be beside the text around it: one that floats or is positioned, an item of a flex
	* or grid container, or an inline block, such as a button. With nothing to write, neither it nor a block in it ends the line
	*/
	var isBeside = (style, parentState) => {
		var _parentState$style$it2;
		return style.float !== void 0 || style.position !== void 0 || style.display.startsWith("inline-") || ITEM_CONTAINERS.has((_parentState$style$it2 = parentState.style.itemContainer) !== null && _parentState$style$it2 !== void 0 ? _parentState$style$it2 : "");
	};
	/** The content of an inline element, read in the state inside it */
	var readInline = (element, style, parentState, inner, conversion) => {
		var _ref;
		const contents = element.children.map((child) => readNode(child, inner, conversion));
		const content = (_ref = element.name === "ruby" ? rubyOf(element, contents) : void 0) !== null && _ref !== void 0 ? _ref : contents.flat();
		if (!isBeside(style, parentState)) return content;
		const inside = {
			space: 0,
			margin: 0,
			joins: false,
			always: false
		};
		const shown = content.filter(({ type }) => type !== "empty-block");
		const isOutOfFlow = style.float !== void 0 || style.position !== void 0;
		return spacedAt(spacedAt(shown, "before", inside), "after", _objectSpread2(_objectSpread2({}, inside), {}, { isOutOfFlow }));
	};
	/** The content of a block, which ends the line before it even with nothing to write, such as an empty `<div>` */
	var endingLine = (content, style, parentState) => content.some(isBlock) || !isBlockDisplay(style.display) || isBeside(style, parentState) ? content : [{ type: "empty-block" }, ...content];
	/** The content of a block, a rule or a table with the page or column breaks its CSS puts before and after it */
	var withBreaks = ({ breakBefore, breakAfter }, content) => [
		...breakBefore ? [{
			type: "block-break",
			kind: breakBefore
		}] : [],
		...content,
		...breakAfter ? [{
			type: "block-break",
			kind: breakAfter
		}] : []
	];
	/** A rule, a block image, or a table and its caption, with the space of its margins above and below it */
	var withMargins = ({ margin, float, position }, ...blocks) => {
		const [before, after] = [margin.top, margin.bottom].map((side) => twips(Math.max(points(side), 0)));
		return spacedAt(spacedAt(blocks, "before", {
			space: before,
			margin: before,
			joins: false,
			always: false
		}), "after", {
			space: after,
			margin: after,
			joins: false,
			always: false,
			isOutOfFlow: float !== void 0 || position !== void 0
		});
	};
	/** An element's bookmark, when a link in the HTML goes to it */
	var bookmarkOf = (element, conversion) => {
		var _element$attribs$id;
		const id = (_element$attribs$id = element.attribs.id) !== null && _element$attribs$id !== void 0 ? _element$attribs$id : element.name === "a" ? element.attribs.name : void 0;
		const name = id === void 0 ? void 0 : conversion.bookmarks.get(id);
		return name === void 0 || name === "_top" ? [] : [{
			type: "bookmark",
			name
		}];
	};
	/** An element's content with its bookmark before the first text, image or block to show in it, or at the end if there is none */
	var withBookmark = (element, content, conversion) => {
		const bookmark = bookmarkOf(element, conversion);
		if (bookmark.length === 0) return content;
		const start = content.findIndex((item) => isBlock(item) ? item.type === "paragraph" || item.type === "table" : hasContent([item]));
		const index = start === -1 ? content.length : start;
		const first = content[index];
		return (first === null || first === void 0 ? void 0 : first.type) === "paragraph" || (first === null || first === void 0 ? void 0 : first.type) === "table" ? [
			...content.slice(0, index),
			bookmarkedBlock(first, bookmark),
			...content.slice(index + 1)
		] : [
			...content.slice(0, index),
			...bookmark,
			...content.slice(index)
		];
	};
	/** Whether a `<ruby>` has brackets of its own for its guides, in `<rp>` */
	var hasRp = (ruby) => ruby.children.some((child) => isElement(child) && child.name === "rp");
	/** The text of items, with its white space collapsed */
	var collapsedTextOf = (items) => items.map(({ text }) => text).join("").replace(/[ \t\n\r\f]+/g, " ");
	/** Items without those at either end that are only white space */
	var withoutEdgeSpaces = (items) => {
		const shown = items.map(({ text }) => /[^ \t\n\r\f]/.test(text));
		return items.slice(shown.indexOf(true), shown.lastIndexOf(true) + 1);
	};
	/**
	* A `<ruby>`'s texts with their guides over them, from what each of its children is read as, or undefined for one that
	* Word's guides can't have all of, which keeps its guides in brackets: one with other than plain text of one formatting
	* and link in a text or a guide, a guide without a text, a tracked one, or one of a size that only its Word style has.
	* A guide has the formatting of its text
	*/
	var rubyOf = (element, contents) => {
		const names = element.children.map((child) => isElement(child) ? child.name : void 0);
		const isPlain = (item) => item.type === "text" && !item.transform && !item.revision && (item.whiteSpaceCollapse === "collapse" || !/[ \t\n\r\f]/.test(item.text));
		if (!contents.every((content) => content.every(isPlain))) return;
		const parts = contents.map((content, index) => names[index] === "rp" ? [] : content.filter(isPlain));
		const written = [];
		let start = 0;
		for (const [index, part] of parts.entries()) {
			if (names[index] !== "rt") continue;
			const base = parts.slice(start, index).flat();
			const [first, ...others] = withoutEdgeSpaces(base);
			const [guide, ...otherGuides] = withoutEdgeSpaces(names.includes("rp") ? part : part.slice(1, -1));
			if (typeof (first === null || first === void 0 ? void 0 : first.format.size) !== "number" || !guide || others.some(({ format, link }) => link !== first.link || !sameFormat(format, first.format)) || otherGuides.some(({ format, link }) => link !== guide.link || !sameFormat(format, guide.format)) || guide.link && guide.link !== first.link) return;
			const text = collapsedTextOf([first, ...others]);
			const [trimmedText, trimmedRuby] = [text, collapsedTextOf([guide, ...otherGuides])].map((value) => value.replace(/^ | $/g, ""));
			const run = new docx.RubyRun(_objectSpread2(_objectSpread2({}, first.format), {}, {
				size: first.format.size,
				text: trimmedText,
				ruby: trimmedRuby
			}));
			const space = _objectSpread2(_objectSpread2({}, first), {}, { text: " " });
			const firstIndex = base.indexOf(first);
			written.push([
				...base.slice(0, firstIndex),
				...text.startsWith(" ") ? [space] : [],
				_objectSpread2({
					type: "atom",
					child: run
				}, first.link ? { link: first.link } : {}),
				...text.endsWith(" ") ? [space] : [],
				...base.slice(firstIndex + 1 + others.length)
			]);
			start = index + 1;
		}
		return [...written, ...parts.slice(start)].flat();
	};
	/** The inline formatting of an inline element's content: its link, background, script, character style and revision */
	var inlineOf = (element, style, state, conversion, cascaded) => {
		var _ref2, _revisionDateOf, _style$backgroundColo, _style$wordStyle;
		const link = element.name === "a" ? linkOf(element, conversion) : void 0;
		const tracked = conversion.options.trackChanges;
		const revision = tracked && (element.name === "ins" || element.name === "del") ? {
			kind: element.name === "ins" ? "insertion" : "deletion",
			author: tracked.author,
			date: (_ref2 = (_revisionDateOf = revisionDateOf(element.attribs.datetime)) !== null && _revisionDateOf !== void 0 ? _revisionDateOf : revisionDateOf(tracked.date)) !== null && _ref2 !== void 0 ? _ref2 : (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d+Z$/, "Z")
		} : state.inline.revision;
		const script = style.verticalAlign === "super" || style.verticalAlign === "sub" || typeof style.verticalAlign === "object" ? style.verticalAlign : state.inline.script;
		const removeUnderline = link ? removesUnderline(cascaded, state.style) : state.inline.removeUnderline;
		return _objectSpread2(_objectSpread2(_objectSpread2({
			background: (_style$backgroundColo = style.backgroundColor) !== null && _style$backgroundColo !== void 0 ? _style$backgroundColo : state.inline.background,
			script,
			characterStyle: (_style$wordStyle = style.wordStyle) !== null && _style$wordStyle !== void 0 ? _style$wordStyle : link ? "Hyperlink" : state.inline.characterStyle
		}, (link !== null && link !== void 0 ? link : state.inline.link) ? { link: link !== null && link !== void 0 ? link : state.inline.link } : {}), revision ? { revision } : {}), removeUnderline ? { removeUnderline } : {});
	};
	var DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;
	/**
	* A tracked change's date and time as Word writes them, such as `2026-10-13T09:30:00Z`, from a date, or a date and
	* time, in UTC when it has an offset, and as it is when it hasn't, as Word writes its own. Undefined for any other
	* text, or a date there isn't, such as the 30th of February, as Word can't open a document with it.
	*/
	var revisionDateOf = (text) => {
		var _text$trim, _parts$7$toUpperCase, _parts$;
		const parts = DATE_TIME.exec((_text$trim = text === null || text === void 0 ? void 0 : text.trim()) !== null && _text$trim !== void 0 ? _text$trim : "");
		if (!parts) return;
		const [year, month, day, hour, minute, second] = parts.slice(1, 7).map((part) => Number(part !== null && part !== void 0 ? part : 0));
		const zone = (_parts$7$toUpperCase = (_parts$ = parts[7]) === null || _parts$ === void 0 ? void 0 : _parts$.toUpperCase()) !== null && _parts$7$toUpperCase !== void 0 ? _parts$7$toUpperCase : "Z";
		const offset = zone === "Z" ? 0 : (zone.startsWith("-") ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)));
		const time = Date.UTC(year, month - 1, day, hour, minute, second);
		const date = new Date(time);
		return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day && hour < 24 && minute < 60 && second < 60 ? (/* @__PURE__ */ new Date(time - offset * 6e4)).toISOString().replace(/\.\d+Z$/, "Z") : void 0;
	};
	/**
	* Where a link goes, with its title as the ScreenTip Word shows over it, or undefined, with a warning, for an address
	* that could run code, as it is written or resolved, after the tabs and new lines a URL parser leaves out, as in
	* `java&#9;script:`
	*/
	var linkOf = (element, conversion) => {
		var _element$attribs$titl, _resolveUrl;
		const href = hrefOf(element);
		if (href === void 0 || href === "") return;
		const title = (_element$attribs$titl = element.attribs.title) !== null && _element$attribs$titl !== void 0 ? _element$attribs$titl : "";
		const tooltip = title.trim() ? { tooltip: title } : {};
		if (href.startsWith("#")) {
			const anchor = conversion.bookmarks.get(decodeFragment(href.slice(1)));
			return anchor === void 0 ? void 0 : _objectSpread2({ anchor }, tooltip);
		}
		const resolved = (_resolveUrl = resolveUrl(href, conversion.options.baseUrl)) !== null && _resolveUrl !== void 0 ? _resolveUrl : href;
		if (UNSAFE_LINK.test(href) || UNSAFE_LINK.test(resolved)) {
			conversion.warn({
				code: "unsafe-link",
				message: `The link to "${href.slice(0, 60)}" could run code, so its text is kept without it`
			});
			return;
		}
		return _objectSpread2({ href: resolved }, tooltip);
	};
	/**
	* Reads a note, when an element is one, into the paragraphs and tables its references' footnotes or endnotes have, in
	* the style of Word's notes. They aren't indented, or in the lists and links the note is in, and start with a space
	* after the note's number, as Word's do, without the spaces around the HTML's mark and its link back.
	*
	* A note starts and ends with a paragraph, as Word's do. One that starts with a table has a paragraph above it, which
	* its number is in, and one that ends with a table has a paragraph below it: the line Word adds there, which is then in
	* the note's style rather than Normal, so it is as tall as the note's other lines.
	*
	* @returns Whether the element is a note, which is left out where it is
	*/
	var readNote = (element, style, state, conversion) => {
		var _blocks$, _blocks;
		const note = conversion.notes.notes.get(element);
		if (note === void 0) return false;
		const textStyle = note.kind === "endnote" ? "EndnoteText" : "FootnoteText";
		const { blocks: read, bookmarks } = withoutBookmarks(readBlock(element, style, _objectSpread2(_objectSpread2({}, state), {}, {
			inline: {},
			flow: {
				indentLeft: 0,
				indentRight: 0
			}
		}), conversion, { box: false }));
		const blocks = blocksOfNote(read, textStyle);
		const written = [
			...((_blocks$ = blocks[0]) === null || _blocks$ === void 0 ? void 0 : _blocks$.type) === "paragraph" ? [] : [emptyParagraph(textStyle)],
			...blocks,
			...((_blocks = blocks[blocks.length - 1]) === null || _blocks === void 0 ? void 0 : _blocks.type) === "table" ? [emptyParagraph(textStyle)] : []
		];
		const start = [...bookmarkOf(element, conversion), ...bookmarks];
		const space = {
			type: "text",
			text: " ",
			format: {},
			whiteSpaceCollapse: "preserve"
		};
		note.content = written.map((block, index) => {
			if (block.type === "table") return block;
			const started = index === 0 ? trimmed(block.content, "start") : block.content;
			const content = index === written.length - 1 ? trimmed(started, "end") : started;
			return _objectSpread2(_objectSpread2({}, block), {}, { content: index === 0 ? [
				space,
				...start,
				...content
			] : content });
		});
		return true;
	};
	/** An empty paragraph in a style */
	var emptyParagraph = (style) => ({
		type: "paragraph",
		format: { style },
		content: []
	});
	/**
	* A note's paragraphs and tables, without its breaks, as notes have none. Its paragraphs, and those of its tables'
	* cells, are in the note's style, unless they have a style of their own, as Word's are.
	*
	* A cell ends with a paragraph, which docx adds, in Normal, to one that is empty or ends with a table. In a note it is
	* added here instead, in the note's style, so the cell's last line is as tall as the note's others.
	*/
	var blocksOfNote = (blocks, textStyle) => blocks.flatMap((block) => {
		if (block.type === "block-break") return [];
		if (block.type === "paragraph") return [block.format.style || block.format.heading ? block : _objectSpread2(_objectSpread2({}, block), {}, { format: _objectSpread2(_objectSpread2({}, block.format), {}, { style: textStyle }) })];
		return [_objectSpread2(_objectSpread2({}, block), {}, { rows: block.rows.map((row) => _objectSpread2(_objectSpread2({}, row), {}, { cells: row.cells.map((cell) => {
			var _content;
			const content = blocksOfNote(cell.content, textStyle);
			return _objectSpread2(_objectSpread2({}, cell), {}, { content: ((_content = content[content.length - 1]) === null || _content === void 0 ? void 0 : _content.type) === "paragraph" ? content : [...content, emptyParagraph(textStyle)] });
		}) })) })];
	});
	/** Content without the spaces at its start or end, which leaves out text that is only spaces, and keeps bookmarks */
	var trimmed = (content, edge) => {
		const items = edge === "start" ? content : [...content].reverse();
		const index = items.findIndex((other) => other.type !== "bookmark" && (other.type !== "text" || /\S/.test(other.text)));
		if (index === -1) return items.filter((other) => other.type === "bookmark");
		const item = items[index];
		const kept = [
			...items.slice(0, index).filter((other) => other.type === "bookmark"),
			item.type === "text" ? _objectSpread2(_objectSpread2({}, item), {}, { text: edge === "start" ? item.text.replace(/^\s+/, "") : item.text.replace(/\s+$/, "") }) : item,
			...items.slice(index + 1)
		];
		return edge === "start" ? kept : [...kept].reverse();
	};
	/**
	* An image, or other content of its own, inline, or in a paragraph of its own when it is a block. Its `auto` margins align
	* it, or else what aligns the blocks in the block it is in, which is `align` or a `<center>`. CSS's `text-align` and
	* `text-indent` are only for the lines of text, which a block isn't in
	*/
	var placed = (content, style, state, align = state.style.blockAlign) => {
		var _sideOf;
		if (!isBlockDisplay(style.display) || style.float) return [content];
		return withBreaks(style, withMargins(style, {
			type: "paragraph",
			format: paragraphFormatOf(_objectSpread2(_objectSpread2({}, state.style), {}, {
				wordStyle: style.wordStyle,
				textAlign: (_sideOf = sideOf(style)) !== null && _sideOf !== void 0 ? _sideOf : align,
				textIndent: void 0
			}), state.flow, listIndentOf(state.flow)),
			content: [content]
		}));
	};
	/** Math, as a Word equation, or its text, with a warning, if it can't be read */
	var mathContent = (element, style, state, conversion, read, text) => {
		try {
			const equation = atom(new docx.Math({ children: read() }), state);
			return element.attribs.display === "block" ? placed(equation, _objectSpread2(_objectSpread2({}, style), {}, { display: "block" }), state, state.style.textAlign) : placed(equation, style, state, state.style.textAlign);
		} catch (error) {
			conversion.warn({
				code: "invalid-math",
				message: `The math "${text.trim().slice(0, 60)}" can't be read, so its text is kept: ${error.message}`
			});
			return [textItem(text, state)];
		}
	};
	/** A checkbox or radio button as a checkbox, and other inputs as their values */
	var inputOf = (element, state) => {
		var _element$attribs$type3, _element$attribs$valu2;
		const type = ((_element$attribs$type3 = element.attribs.type) !== null && _element$attribs$type3 !== void 0 ? _element$attribs$type3 : "text").toLowerCase();
		const checked = element.attribs.checked !== void 0;
		if (type === "checkbox") return [atom(new docx.CheckBox({ checked }), state), textItem(" ", state)];
		if (type === "radio") return [atom(new docx.CheckBox({
			checked,
			checkedState: {
				value: "25C9",
				font: "Segoe UI Symbol"
			},
			uncheckedState: {
				value: "25CB",
				font: "Segoe UI Symbol"
			}
		}), state), textItem(" ", state)];
		const value = (_element$attribs$valu2 = element.attribs.value) !== null && _element$attribs$valu2 !== void 0 ? _element$attribs$valu2 : "";
		return type === "hidden" || value === "" ? [] : [textItem(value, state)];
	};
	/** A horizontal rule: a paragraph with a line under it, of its CSS colour and thickness, or Word's own */
	var horizontalRuleOf = (style, state) => {
		var _style$border$top, _side$color, _side$width, _side$style;
		const format = _objectSpread2(_objectSpread2({}, paragraphFormatOf(_objectSpread2(_objectSpread2({}, state.style), {}, { wordStyle: style.wordStyle }), state.flow, listIndentOf(state.flow))), style.margin.top === void 0 ? {} : { spacing: {
			line: 20,
			lineRule: docx.LineRuleType.EXACT
		} });
		const side = (_style$border$top = style.border.top) !== null && _style$border$top !== void 0 ? _style$border$top : style.border.bottom;
		const color = (_side$color = side === null || side === void 0 ? void 0 : side.color) !== null && _side$color !== void 0 ? _side$color : style.backgroundColor;
		if (!side && !style.backgroundColor) return _objectSpread2(_objectSpread2({}, format), {}, { thematicBreak: true });
		const width = (_side$width = side === null || side === void 0 ? void 0 : side.width) !== null && _side$width !== void 0 ? _side$width : style.height && "points" in style.height ? style.height.points : .75;
		return _objectSpread2(_objectSpread2({}, format), {}, { border: { bottom: borderOf({
			style: (_side$style = side === null || side === void 0 ? void 0 : side.style) !== null && _side$style !== void 0 ? _side$style : "solid",
			width,
			color
		}) } });
	};
	/** The borders of a block, as Word's paragraph borders, with the block's padding as the space inside them */
	var paragraphBordersOf = (style) => {
		const sides = SIDES.filter((side) => style.border[side]);
		return sides.length === 0 ? void 0 : Object.fromEntries(sides.map((side) => [side, borderOf(style.border[side], style.padding[side])]));
	};
	/**
	* Reads a block: its content, in paragraphs of its format, with the indents of its margins and padding, its
	* background and its borders, its margins above and below it, and its page breaks. Bookmarks that it has no paragraph
	* for are after its blocks, to go in the next paragraph after it.
	*
	* @param box - Whether the block's own margins, padding, background and borders are its paragraphs', which a table
	* cell's aren't, as the cell has them
	* @param readChildren - Reads the block's content, which a list reads as its items
	*/
	var readBlock = (element, style, state, conversion, { box = true, readChildren = readNodes, padding = true } = {}) => {
		var _HEADINGS$element$nam, _element$attribs$aria, _style$backgroundColo2;
		const borders = box ? paragraphBordersOf(style) : void 0;
		const inset = (side) => box ? points(style.margin[side]) + (padding && !style.border[side] ? style.padding[side] : 0) : 0;
		const heading = (_HEADINGS$element$nam = HEADINGS[element.name]) !== null && _HEADINGS$element$nam !== void 0 ? _HEADINGS$element$nam : element.attribs.role === "heading" ? HEADINGS[`h${(_element$attribs$aria = element.attribs["aria-level"]) !== null && _element$attribs$aria !== void 0 ? _element$attribs$aria : "2"}`] : void 0;
		const isList = element.name === "li" || readChildren !== readNodes;
		const flow = _objectSpread2(_objectSpread2({}, state.flow), {}, {
			indentLeft: state.flow.indentLeft + inset("left"),
			indentRight: state.flow.indentRight + inset("right"),
			background: box ? (_style$backgroundColo2 = style.backgroundColor) !== null && _style$backgroundColo2 !== void 0 ? _style$backgroundColo2 : state.flow.background : state.flow.background,
			borders: borders !== null && borders !== void 0 ? borders : state.flow.borders,
			wordStyle: style.wordStyle ? isList ? void 0 : style.wordStyle : heading ? void 0 : state.flow.wordStyle
		});
		const { link, revision, characterStyle, removeUnderline } = state.inline;
		const inner = stateIn(style, state, _objectSpread2({
			link,
			revision
		}, link ? {
			characterStyle,
			removeUnderline
		} : {}), flow);
		const contents = readChildren(element.children, inner, conversion);
		const format = _objectSpread2(_objectSpread2({}, paragraphFormatOf(style, flow, listIndentOf(flow))), heading && !style.wordStyle ? { heading } : {});
		let { blocks, bookmarks } = withoutBookmarks(toBlocks(contents, format));
		if (blocks.length === 0 && PARAGRAPHS.has(element.name)) {
			blocks = [{
				type: "paragraph",
				format,
				content: bookmarks
			}];
			bookmarks = [];
		}
		if (box) {
			const before = twips(Math.max(points(style.margin.top) + (style.border.top ? 0 : style.padding.top), 0));
			const after = twips(Math.max(points(style.margin.bottom) + (style.border.bottom ? 0 : style.padding.bottom), 0));
			const isOwn = (edge) => {
				const index = edgeOf(blocks, edge);
				return index !== -1 && blocks[index].type === "paragraph" && blocks[index].format === format;
			};
			const noSpace = {
				before: before === 0 && style.margin.top === 0 && isOwn("before"),
				after: after === 0 && style.margin.bottom === 0 && isOwn("after")
			};
			const { height, minHeight } = style;
			const containsMargins = style.containsMargins || element.name === "fieldset";
			const hasHeight = [height, minHeight].some((size) => size && "points" in size && size.points > 0);
			const joins = {
				before: !containsMargins && !style.border.top && style.padding.top === 0,
				after: !containsMargins && !style.border.bottom && style.padding.bottom === 0 && !hasHeight
			};
			const isInFlow = !style.float && !style.position;
			const margin = (side) => isInFlow ? twips(Math.max(points(style.margin[side]), 0)) : 0;
			blocks = spacedAt(blocks, "before", {
				space: before,
				margin: margin("top"),
				joins: joins.before,
				always: noSpace.before
			});
			blocks = spacedAt(blocks, "after", {
				space: after,
				margin: margin("bottom"),
				joins: joins.after,
				always: noSpace.after,
				isOutOfFlow: !isInFlow
			});
		}
		if (style.breakInside === "avoid") blocks = blocks.map((block, index) => block.type === "paragraph" ? _objectSpread2(_objectSpread2({}, block), {}, { format: _objectSpread2(_objectSpread2({}, block.format), {}, { keepLines: true }, index < blocks.length - 1 ? { keepNext: true } : {}) }) : block);
		return [...withBreaks(style, blocks), ...bookmarks];
	};
	/** The index of the first or last paragraph or table of content, or -1 if there is none */
	var edgeOf = (content, edge) => {
		const blocks = content.map(({ type }) => type === "paragraph" || type === "table");
		return edge === "before" ? blocks.indexOf(true) : blocks.lastIndexOf(true);
	};
	/**
	* Blocks with the space of the block they are in added before the first paragraph or table, or after the last. A table
	* keeps its space for the paragraph next to it, as it has none of its own in Word.
	*
	* @param space - The space, with the block's margin and padding
	* @param margin - How much of it is a margin that can join those of the blocks around the block
	* @param joins - Whether the space joins the paragraph's margin, so the larger of the two is written, rather than both
	* @param always - Whether no space is written too
	* @param isOutOfFlow - Whether the block floats or is positioned, which the paragraph that ends it is marked with
	*/
	var spacedAt = (blocks, edge, { space, margin, joins, always, isOutOfFlow = false }) => {
		var _block$margin$edge, _block$margin, _own$edge;
		const index = edgeOf(blocks, edge);
		const block = blocks[index];
		if (block === void 0) return blocks;
		const joined = joins ? (_block$margin$edge = (_block$margin = block.margin) === null || _block$margin === void 0 ? void 0 : _block$margin[edge]) !== null && _block$margin$edge !== void 0 ? _block$margin$edge : 0 : 0;
		const own = block.type === "paragraph" ? block.format.spacing : block.spacing;
		const spacing = _objectSpread2(_objectSpread2({}, own), {}, { [edge]: ((_own$edge = own === null || own === void 0 ? void 0 : own[edge]) !== null && _own$edge !== void 0 ? _own$edge : 0) + Math.max(space - joined, 0) });
		const spaced = _objectSpread2(_objectSpread2(_objectSpread2({}, block), space > 0 || always ? block.type === "paragraph" ? { format: _objectSpread2(_objectSpread2({}, block.format), {}, { spacing }) } : { spacing } : {}), {}, { margin: _objectSpread2(_objectSpread2({}, block.margin), {}, { [edge]: Math.max(joined, margin) }) }, isOutOfFlow && block.type === "paragraph" ? { isOutOfFlow } : {});
		return [
			...blocks.slice(0, index),
			spaced,
			...blocks.slice(index + 1)
		];
	};
	/** An item's checkbox, for the lists of to-dos that Quill and Lexical write without an `<input>` */
	var checkboxOf = (item) => {
		var _list$attribs;
		const quill = item.attribs["data-list"];
		if (quill === "checked" || quill === "unchecked") return quill === "checked";
		if (item.attribs.role === "checkbox") return item.attribs["aria-checked"] === "true";
		const list = item.parent;
		const checked = list === null || list === void 0 || (_list$attribs = list.attribs) === null || _list$attribs === void 0 ? void 0 : _list$attribs["data-checked"];
		return checked === void 0 || (list === null || list === void 0 ? void 0 : list.attribs["data-type"]) === "taskList" ? void 0 : checked === "true";
	};
	/** Whether an item of a list has nothing but lists in it */
	var isListWrapper = (item) => elementsOf(item).length > 0 && item.children.every((child) => isElement(child) ? LISTS.has(child.name) : child.type !== "text" || !/\S/.test(child.data));
	var QUILL_NUMBERS = [
		"decimal",
		"lower-alpha",
		"lower-roman"
	];
	/** The depth of an item of a list that Quill writes flat, with its classes for how far in it is */
	var quillIndentOf = (item) => {
		var _exec$, _exec, _item$attribs$class;
		return Number((_exec$ = (_exec = /(?:^|\s)ql-indent-(\d+)(?:\s|$)/.exec((_item$attribs$class = item.attribs.class) !== null && _item$attribs$class !== void 0 ? _item$attribs$class : "")) === null || _exec === void 0 ? void 0 : _exec[1]) !== null && _exec$ !== void 0 ? _exec$ : 0);
	};
	/**
	* Reads a list: its items, each a list item of its own paragraphs, at the list's depth, numbered from its start,
	* or the other way for a reversed list. Quill's lists, which are flat, have their items' depths from their classes,
	* and each item's kind from its `data-list`.
	*/
	var readList = (element, style, state, conversion) => {
		var _element$attribs$star;
		const depth = Math.min(state.flow.listDepth === void 0 ? 0 : state.flow.listDepth + 1, 8);
		const items = elementsOf(element).filter((child) => child.name === "li");
		const ordered = element.name === "ol";
		const reversed = ordered && element.attribs.reversed !== void 0;
		const startAttribute = Number.parseInt((_element$attribs$star = element.attribs.start) !== null && _element$attribs$star !== void 0 ? _element$attribs$star : "", 10);
		let itemNumber = ordered && !Number.isNaN(startAttribute) ? startAttribute : reversed ? items.length : 1;
		let lists = /* @__PURE__ */ new Map();
		const readChildren = (children, inner) => children.flatMap((child) => {
			var _child$attribs$value;
			if (!isElement(child) || child.name !== "li") return readNode(child, _objectSpread2(_objectSpread2({}, inner), {}, { flow: _objectSpread2(_objectSpread2({}, inner.flow), {}, { listDepth: depth }) }), conversion);
			const itemStyle = computeStyle(conversion.cascade(child, inner.style.customProperties), inner.style, child.attribs.lang);
			if (itemStyle.display === "none" || readNote(child, itemStyle, inner, conversion)) return [];
			if (isListWrapper(child)) return withBookmark(child, readBlock(child, itemStyle, _objectSpread2(_objectSpread2({}, inner), {}, { flow: _objectSpread2(_objectSpread2({}, inner.flow), {}, { listDepth: depth }) }), conversion), conversion);
			const value = Number.parseInt((_child$attribs$value = child.attribs.value) !== null && _child$attribs$value !== void 0 ? _child$attribs$value : "", 10);
			const restart = ordered && !Number.isNaN(value) && value !== itemNumber;
			itemNumber = restart ? value : itemNumber;
			const quill = child.attribs["data-list"];
			const itemDepth = Math.min(depth + quillIndentOf(child), 8);
			const checkbox = checkboxOf(child);
			const level = listLevelOf(checkbox !== void 0 ? "none" : quill === "bullet" ? "disc" : quill === "ordered" ? QUILL_NUMBERS[itemDepth % QUILL_NUMBERS.length] : itemStyle.listStyleType, itemDepth, itemDepth === depth ? itemNumber : 1);
			const kind = `${level.format} ${level.text}`;
			const current = lists.get(itemDepth);
			const list = current && current.kind === kind && !restart && !reversed ? current.list : {};
			lists = new Map([...lists].filter(([listDepth]) => listDepth < itemDepth));
			lists.set(itemDepth, {
				kind,
				list
			});
			itemNumber += itemDepth !== depth ? 0 : reversed ? -1 : 1;
			return withBookmark(child, readItem(child, itemStyle, _objectSpread2(_objectSpread2({}, inner), {}, { flow: _objectSpread2(_objectSpread2({}, inner.flow), {}, { listDepth: itemDepth }) }), conversion, {
				depth: itemDepth,
				level,
				list
			}, checkbox), conversion);
		});
		return readBlock(element, style, _objectSpread2(_objectSpread2({}, state), {}, { flow: _objectSpread2(_objectSpread2({}, state.flow), {}, { listDepth: depth }) }), conversion, {
			readChildren,
			padding: false
		});
	};
	/** Reads a list item: its paragraphs, the first of which starts it, and its checkbox, if it has one */
	var readItem = (element, style, state, conversion, item, checkbox) => {
		const readChildren = (children, inner) => [...checkbox === void 0 ? [] : [atom(new docx.CheckBox({ checked: checkbox }), inner), textItem(" ", inner)], ...readNodes(children, inner, conversion)];
		const { blocks, bookmarks } = withoutBookmarks(readBlock(element, style, state, conversion, { readChildren }));
		const firstIndex = blocks.findIndex((block) => block.type !== "block-break");
		const first = blocks[firstIndex];
		const marked = (paragraph) => {
			const _paragraph$format = paragraph.format, { indent } = _paragraph$format, format = _objectWithoutProperties(_paragraph$format, _excluded);
			const indentStart = twips(indentsOf(state.flow, format.bidirectional === true).start);
			return _objectSpread2(_objectSpread2({}, paragraph), {}, {
				format: indentStart === 0 && !(indent === null || indent === void 0 ? void 0 : indent.right) ? format : _objectSpread2(_objectSpread2({}, format), {}, { indent: _objectSpread2({
					left: indentStart + 720 * (item.depth + 1),
					hanging: 360
				}, (indent === null || indent === void 0 ? void 0 : indent.right) ? { right: indent.right } : {}) }),
				item
			});
		};
		return (first === null || first === void 0 ? void 0 : first.type) === "paragraph" ? [
			...blocks.slice(0, firstIndex),
			marked(first),
			...blocks.slice(firstIndex + 1)
		] : [marked({
			type: "paragraph",
			format: paragraphFormatOf(style, state.flow, 0),
			content: bookmarks
		}), ...blocks];
	};
	/** Reads an item that isn't in a list, such as an `<li>` on its own, or a paragraph that Word's HTML puts in a list */
	var readStrayItem = (element, style, state, conversion) => {
		var _element$attribs$styl3, _word$, _ref3;
		const word = /mso-list:\s*(l\d+)\s+level(\d+)(?:\s+lfo(\d+)\b)?/i.exec((_element$attribs$styl3 = element.attribs.style) !== null && _element$attribs$styl3 !== void 0 ? _element$attribs$styl3 : "");
		const depth = word ? Math.min(Number(word[2]) - 1, 8) : Math.min(state.flow.listDepth === void 0 ? 0 : state.flow.listDepth + 1, 8);
		const key = word ? `${word[1]} ${depth}` : void 0;
		const instance = `${key} ${(_word$ = word === null || word === void 0 ? void 0 : word[3]) !== null && _word$ !== void 0 ? _word$ : ""}`;
		const own = conversion.wordLists.get(instance);
		const before = own !== null && own !== void 0 ? own : key === void 0 ? void 0 : conversion.wordLists.get(key);
		const above = word ? Array.from({ length: depth }, (_, index) => {
			var _conversion$wordLists, _word$2;
			return (_conversion$wordLists = conversion.wordLists.get(`${word[1]} ${index} ${(_word$2 = word[3]) !== null && _word$2 !== void 0 ? _word$2 : ""}`)) !== null && _conversion$wordLists !== void 0 ? _conversion$wordLists : conversion.wordLists.get(`${word[1]} ${index}`);
		}) : [];
		const { level, outline } = word ? wordListLevelOf(element, depth, above.map((outer) => outer === null || outer === void 0 ? void 0 : outer.level), before === null || before === void 0 ? void 0 : before.level) : {
			level: listLevelOf(style.listStyleType, depth, 1),
			outline: void 0
		};
		const list = (_ref3 = !own && level.start === 1 && level.format !== docx.LevelFormat.BULLET ? void 0 : before) !== null && _ref3 !== void 0 ? _ref3 : {};
		list.level = level;
		if (key !== void 0) conversion.wordLists.set(key, list).set(instance, list);
		return readItem(element, style, _objectSpread2(_objectSpread2({}, state), {}, { flow: _objectSpread2(_objectSpread2({}, state.flow), {}, { listDepth: depth }) }), conversion, _objectSpread2({
			depth,
			level,
			list
		}, outline ? { outline: {
			text: outline,
			above
		} } : {}), checkboxOf(element));
	};
	var BULLET_FONT = /(?:^|;)\s*font-family:\s*["']?(?:symbol|wingdings|webdings|courier\s+new)/i;
	var LONGEST_MARKER = 255;
	var NUMBER_ALONE = /^(?:\d+|([a-z])\1*|[ivxlcdm]+)[.)]?$/i;
	var NUMERAL = /^(.*?)(\d+)((?![a-z])\D*)$/i;
	var LETTERS = new RegExp("^((?:.*[^\\p{L}\\p{N}])?)([a-z]|([a-z])\\3+|[ivxlcdm]+)([^\\p{L}\\p{N}]*)$", "iu");
	/**
	* The `list-style-type` and value of an item's number: a numeral, a Roman numeral or a letter. The level of the item before
	* it, if it has one, tells a letter from a Roman numeral
	*/
	var numberOf = (numeral, before) => {
		var _before$format$endsWi;
		if (/^\d/.test(numeral)) return [/^0\d/.test(numeral) ? "decimal-leading-zero" : "decimal", Number(numeral)];
		const letterCase = numeral === numeral.toLowerCase() ? "lower" : "upper";
		const isRepeated = /^([a-z])\1*$/i.test(numeral);
		const position = 26 * (numeral.length - 1) + numeral.toLowerCase().charCodeAt(0) - 96;
		const followsLetter = ((_before$format$endsWi = before === null || before === void 0 ? void 0 : before.format.endsWith("Letter")) !== null && _before$format$endsWi !== void 0 ? _before$format$endsWi : false) && position - 1 === (before === null || before === void 0 ? void 0 : before.start);
		const isLetter = isRepeated && !(before === null || before === void 0 ? void 0 : before.format.endsWith("Roman")) && (followsLetter || /^[a-hj-z]$/i.test(numeral));
		return /^[ivxlcdm]+$/i.test(numeral) && !isLetter ? [`${letterCase}-roman`, romanValue(numeral)] : [`${letterCase}-alpha`, position];
	};
	/**
	* The level of a list in Word's HTML, from the number or bullet of its item, such as `3.`, `iv)`, `1.2`, `Article 1` or `•`,
	* the levels above it, and the level of the item before it, if it has one. When the item's number has those of all the levels
	* above in it, `outline` is the level's text with theirs in it, as in `%1.%2`
	*/
	var wordListLevelOf = (item, depth, above, before) => {
		var _textBefore$match;
		const ignored = descendantsOf(item).find((element) => {
			var _element$attribs$styl4;
			return /mso-list:\s*ignore/i.test((_element$attribs$styl4 = element.attribs.style) !== null && _element$attribs$styl4 !== void 0 ? _element$attribs$styl4 : "");
		});
		const marker = ignored ? textOf(ignored).trim().replace(/\s+/g, " ") : textOf(item).trim().split(/\s/)[0];
		const canBeNumber = !(marker.length === 1 && [ignored, ignored === null || ignored === void 0 ? void 0 : ignored.parent].some((node) => {
			var _node$attribs$style;
			return node && isElement(node) && BULLET_FONT.test((_node$attribs$style = node.attribs.style) !== null && _node$attribs$style !== void 0 ? _node$attribs$style : "");
		})) && marker.length <= LONGEST_MARKER && (ignored !== void 0 || NUMBER_ALONE.test(marker));
		const numeral = canBeNumber ? NUMERAL.exec(marker) : null;
		const letters = canBeNumber ? LETTERS.exec(marker) : null;
		const parts = letters && (depth > 0 || !numeral) ? [
			letters[0],
			letters[1],
			letters[2],
			letters[4]
		] : numeral;
		if (!parts) return { level: listLevelOf("disc", depth, 1) };
		const [, textBefore, ownNumber, textAfter] = parts;
		const [type, start] = numberOf(ownNumber, before);
		const levelText = (prefix) => `${prefix}%${depth + 1}${textAfter}`;
		const level = _objectSpread2(_objectSpread2({}, listLevelOf(type, depth, start)), {}, { text: levelText(textBefore) });
		const numbers = (_textBefore$match = textBefore.match(/\d+/g)) !== null && _textBefore$match !== void 0 ? _textBefore$match : [];
		const isOutline = depth > 0 && numbers.length === depth && numbers.every((digits, index) => {
			var _above$index;
			return digits === String((_above$index = above[index]) === null || _above$index === void 0 ? void 0 : _above$index.start);
		});
		const around = textBefore.split(/\d+/);
		return isOutline ? {
			level,
			outline: levelText(around.reduce((text, next, index) => `${text}%${index}${next}`))
		} : { level };
	};
	var romanValue = (roman) => {
		const values = {
			i: 1,
			v: 5,
			x: 10,
			l: 50,
			c: 100,
			d: 500,
			m: 1e3
		};
		const digits = [...roman.toLowerCase()].map((digit) => values[digit]);
		return digits.reduce((total, value, index) => {
			var _digits;
			return total + (value < ((_digits = digits[index + 1]) !== null && _digits !== void 0 ? _digits : 0) ? -value : value);
		}, 0);
	};
	/** Whether a table or its cells say what their borders are, in their CSS or attributes. A style that isn't valid says nothing */
	var hasBorders = (cascaded) => SIDES.some((side) => {
		var _cascaded$values$get2;
		return (_cascaded$values$get2 = cascaded.values.get(`border-${side}-style`)) === null || _cascaded$values$get2 === void 0 ? void 0 : _cascaded$values$get2.some((value) => borderStyleOf(value) !== void 0 || isCssWideKeyword(value));
	});
	/** The side of the page that a box's `float` or its `auto` margins put it on, or undefined if they put it on none */
	var sideOf = ({ float, margin: { left, right } }) => float !== null && float !== void 0 ? float : left === "auto" ? right === "auto" ? "center" : "right" : right === "auto" ? "left" : void 0;
	/** The break where two are, which is a page break if either is */
	var pageOr = (a, b) => a === "page" || b === "page" ? "page" : a !== null && a !== void 0 ? a : b;
	/** Whether a table is in the `<figure class="table">` that CKEditor 5 writes around each one */
	var isInTableFigure = ({ parent }) => parent !== null && isElement(parent) && parent.name === "figure" && hasClass(parent, "table");
	/**
	* Reads a table, with the cells of its rows placed as HTML places them: each in the first column of its row that a
	* cell above doesn't span, spanning the columns and rows it says, within its rows' group. Rows with fewer cells are
	* given empty ones, so each row has as many columns as the table. Its caption is a paragraph before it, or after it when its
	* `caption-side` is `bottom`.
	*/
	var readTable = (element, style, state, conversion) => {
		var _ref6, _sideOf2;
		const inner = stateIn(style, state, {}, {
			indentLeft: 0,
			indentRight: 0
		});
		const children = elementsOf(element);
		const rightToLeft = style.direction === "rtl";
		const pageSides = {
			top: "top",
			right: rightToLeft ? "left" : "right",
			bottom: "bottom",
			left: rightToLeft ? "right" : "left"
		};
		const styleOf = (child, parent) => {
			return stateIn(computeStyle(conversion.cascade(child, parent.style.customProperties), parent.style, child.attribs.lang), parent, {});
		};
		const caption = children.find((child) => child.name === "caption");
		const captionStyle = caption && styleOf(caption, inner).style;
		const isBelow = (captionStyle === null || captionStyle === void 0 ? void 0 : captionStyle.captionSide) === "bottom";
		const captionBlocks = captionStyle ? withBookmark(caption, readBlock(caption, captionStyle, inner, conversion), conversion).map((block) => block.type === "paragraph" && !isBelow ? _objectSpread2(_objectSpread2({}, block), {}, { format: _objectSpread2(_objectSpread2({}, block.format), {}, { keepNext: true }) }) : block) : [];
		const groups = children.filter((child) => [
			"thead",
			"tbody",
			"tfoot"
		].includes(child.name));
		const head = groups.find((group) => group.name === "thead");
		const foot = groups.find((group) => group.name === "tfoot");
		const ordered = [
			...head ? [head] : [],
			...groups.filter((group) => group !== head && group !== foot),
			...foot ? [foot] : []
		];
		let borders = hasBorders(conversion.cascade(element, style.customProperties));
		const cellsInGrid = [];
		const rowStates = [];
		const taken = /* @__PURE__ */ new Set();
		let lastStart = 0;
		let spanned = 0;
		let bookmarks = children.filter(({ name }) => name === "colgroup").flatMap((group) => bookmarkOf(group, conversion));
		for (const group of ordered) {
			const groupState = styleOf(group, inner);
			if (groupState.style.display === "none") continue;
			bookmarks = [...bookmarks, ...bookmarkOf(group, conversion)];
			const groupRows = elementsOf(group).filter((child) => child.name === "tr").map((row) => ({
				row,
				state: styleOf(row, groupState)
			})).filter((row) => row.state.style.display !== "none");
			const firstRow = rowStates.length;
			const groupOfRows = {
				style: groupState.style,
				first: firstRow,
				last: firstRow + groupRows.length - 1
			};
			borders = borders || style.bordersCollapse && hasBorders(conversion.cascade(group, inner.style.customProperties));
			for (const [rowIndex, { row, state: rowState }] of groupRows.entries()) {
				const rowNumber = firstRow + rowIndex;
				bookmarks = [...bookmarks, ...bookmarkOf(row, conversion)];
				borders = borders || style.bordersCollapse && hasBorders(conversion.cascade(row, groupState.style.customProperties));
				let column = 0;
				const cells = elementsOf(row).filter((cell) => cell.name === "td" || cell.name === "th");
				for (const cell of cells) {
					var _cell$attribs$colspan, _cell$attribs$rowspan;
					const cellState = styleOf(cell, rowState);
					if (cellState.style.display === "none") continue;
					borders = borders || hasBorders(conversion.cascade(cell, rowState.style.customProperties));
					while (taken.has(`${rowNumber} ${column}`)) column++;
					const columns = Math.min(Math.max(Number.parseInt((_cell$attribs$colspan = cell.attribs.colspan) !== null && _cell$attribs$colspan !== void 0 ? _cell$attribs$colspan : "1", 10) || 1, 1), 1e3);
					const rowSpan = Number.parseInt((_cell$attribs$rowspan = cell.attribs.rowspan) !== null && _cell$attribs$rowspan !== void 0 ? _cell$attribs$rowspan : "1", 10);
					const rowsLeft = groupRows.length - rowIndex;
					const spannedRows = Number.isNaN(rowSpan) || rowSpan < 0 ? 1 : rowSpan === 0 ? rowsLeft : Math.min(rowSpan, rowsLeft, 65534);
					for (let spannedRow = 0; spannedRow < spannedRows; spannedRow++) for (let spannedColumn = 0; spannedColumn < columns; spannedColumn++) taken.add(`${rowNumber + spannedRow} ${column + spannedColumn}`);
					cellsInGrid.push({
						row: rowNumber,
						column,
						groupStyle: groupState.style,
						element: cell,
						state: cellState,
						columns,
						rows: spannedRows,
						bookmarks: [...bookmarks, ...bookmarkOf(cell, conversion)]
					});
					bookmarks = [];
					lastStart = Math.max(lastStart, column);
					column += columns;
					spanned = Math.max(spanned, column);
				}
				const header = group === head || head === void 0 && rowNumber === rowStates.length && cells.length > 0 && cells.every((cell) => cell.name === "th") && rowStates.every((other) => other.header);
				rowStates.push({
					state: rowState,
					header,
					cells: cells.length,
					group: groupOfRows
				});
			}
		}
		if (spanned === 0) return [...captionBlocks, ...bookmarks];
		const allSizes = columnSizesOf(children, (column, parent = inner) => styleOf(column, parent)).slice(0, spanned);
		const width = allSizes.reduce((last, size, column) => size ? Math.max(last, column) : last, lastStart) + 1;
		const givenSizes = allSizes.slice(0, width);
		const placedCells = cellsInGrid.map((cell) => _objectSpread2(_objectSpread2({}, cell), {}, { columns: Math.min(cell.columns, width - cell.column) }));
		const cellsOfRows = rowStates.map(() => []);
		for (const cell of placedCells) cellsOfRows[cell.row].push(cell);
		const columnWidths = columnWidthsOf(givenSizes, width);
		const columnSizes = style.width && givenSizes.length === width && givenSizes.every(Boolean) && givenSizes.some(isPercentage) ? givenSizes.map((size) => isPercentage(size) ? size : void 0) : givenSizes;
		/**
		* A cell's borders on Word's sides. At the table's edge Word draws them in place of the table's, even when they are none, so
		* they are the wider of the cell's and the table's there. When the table's borders are collapsed, the cell's row and row
		* group have borders too, at their edges, and a border that is `hidden` takes away those it meets:
		* https://www.w3.org/TR/CSS22/tables.html#border-conflict-resolution
		*/
		const cellBordersOf = (cell, cellStyle = ROOT_STYLE) => {
			const sides = SIDES.map((side) => {
				const pageSide = pageSides[side];
				const row = side === "bottom" ? cell.row + cell.rows - 1 : cell.row;
				const { state: rowState, group } = rowStates[row];
				const isRowEdge = side === "left" ? cell.column === 0 : side === "right" ? cell.column + cell.columns === width : true;
				const isGroupEdge = side === "top" ? row === group.first : side === "bottom" ? row === group.last : isRowEdge;
				const isTableEdge = side === "top" ? row === 0 : side === "bottom" ? row === rowStates.length - 1 : isRowEdge;
				const meeting = [
					cellStyle,
					...style.bordersCollapse && isRowEdge ? [rowState.style] : [],
					...style.bordersCollapse && isGroupEdge ? [group.style] : [],
					...isTableEdge ? [style] : []
				];
				return {
					side,
					border: style.bordersCollapse && meeting.some(({ hiddenBorders }) => hiddenBorders.includes(pageSide)) ? void 0 : meeting.map(({ border }) => border[pageSide]).reduce(widerBorder),
					tableBorder: isTableEdge ? style.border[pageSide] : void 0
				};
			});
			return sides.every(({ border, tableBorder }) => border === tableBorder) ? {} : { borders: Object.fromEntries(sides.map(({ side, border }) => [side, border ? borderOf(border) : NO_BORDER])) };
		};
		const cellBlockOf = (cell) => {
			var _ref4, _ref5, _cellStyle$background, _cellStyle$width;
			const cellStyle = cell.state.style;
			const rowStyle = rowStates[cell.row].state.style;
			const { groupStyle } = cell;
			const background = (_ref4 = (_ref5 = (_cellStyle$background = cellStyle.backgroundColor) !== null && _cellStyle$background !== void 0 ? _cellStyle$background : rowStyle.backgroundColor) !== null && _ref5 !== void 0 ? _ref5 : groupStyle.backgroundColor) !== null && _ref4 !== void 0 ? _ref4 : style.backgroundColor;
			const verticalAlign = [
				cellStyle.verticalAlign,
				rowStyle.verticalAlign,
				groupStyle.verticalAlign
			].find((align) => align === "top" || align === "middle" || align === "bottom");
			const { padding } = cellStyle;
			const spannedSizes = Array.from({ length: cell.columns }, (_, index) => columnSizes[cell.column + index]);
			const cellWidth = (_cellStyle$width = cellStyle.width) !== null && _cellStyle$width !== void 0 ? _cellStyle$width : columnWidths ? void 0 : sumOf(spannedSizes);
			const fillsTable = width === 1 && cellStyle.width !== void 0 && (style.width !== void 0 || "percent" in cellStyle.width);
			return {
				options: _objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2({}, cell.columns > 1 ? { columnSpan: cell.columns } : {}), cell.rows > 1 ? { rowSpan: cell.rows } : {}), background ? { shading: {
					type: docx.ShadingType.CLEAR,
					fill: background,
					color: "auto"
				} } : {}), verticalAlign ? { verticalAlign: VERTICAL_ALIGNMENTS[verticalAlign] } : {}), cellWidth ? { width: widthOf(cellWidth) } : {}), cellStyle.hasSidePadding || SIDES.some((side) => padding[side] > 0) ? { margins: {
					top: twips(padding.top),
					right: twips(padding.right),
					bottom: twips(padding.bottom),
					left: twips(padding.left)
				} } : {}), cellBordersOf(cell, cellStyle)),
				content: readCell(cell.element, fillsTable ? _objectSpread2(_objectSpread2({}, cellStyle), {}, { width: void 0 }) : cellStyle, _objectSpread2(_objectSpread2({}, cell.state), {}, {
					style: rowStyle,
					room: rowStates[cell.row].state.room,
					wrappers: rowStates[cell.row].state.wrappers,
					flow: {
						indentLeft: 0,
						indentRight: 0
					}
				}), conversion, cell.bookmarks)
			};
		};
		/** The break between a row and the one before it, from either of them, or from a row group that starts or ends there */
		const breakBeforeRow = (rowNumber) => {
			const previous = rowStates[rowNumber - 1];
			const next = rowStates[rowNumber];
			return [
				previous === null || previous === void 0 ? void 0 : previous.state.style.breakAfter,
				(previous === null || previous === void 0 ? void 0 : previous.group.last) === rowNumber - 1 ? previous.group.style.breakAfter : void 0,
				(next === null || next === void 0 ? void 0 : next.group.first) === rowNumber ? next.group.style.breakBefore : void 0,
				next === null || next === void 0 ? void 0 : next.state.style.breakBefore
			].reduce(pageOr);
		};
		const rows = rowStates.map(({ state: rowState, header }, rowNumber) => {
			const own = cellsOfRows[rowNumber];
			const free = Array.from({ length: width }, (_, column) => column).filter((column) => !taken.has(`${rowNumber} ${column}`));
			const heights = [rowState.style.height, ...own.map((cell) => cell.state.style.height)].flatMap((height) => height && "points" in height ? [height.points] : []);
			return {
				options: _objectSpread2(_objectSpread2(_objectSpread2({}, header ? { tableHeader: true } : {}), heights.length > 0 ? { height: {
					value: twips(Math.max(...heights)),
					rule: docx.HeightRule.ATLEAST
				} } : {}), rowState.style.breakInside === "avoid" ? { cantSplit: true } : {}),
				cells: [...own.map(cellBlockOf), ...free.map((column) => ({
					options: cellBordersOf({
						row: rowNumber,
						column,
						rows: 1,
						columns: 1
					}),
					content: []
				}))]
			};
		});
		let startsPage = false;
		const rowsWithBreaks = rows.map((row, rowNumber) => {
			startsPage || (startsPage = rowNumber > 0 && breakBeforeRow(rowNumber) === "page");
			if (!startsPage || row.cells.length === 0) return row;
			startsPage = false;
			const [first, ...others] = row.cells;
			return _objectSpread2(_objectSpread2({}, row), {}, { cells: [_objectSpread2(_objectSpread2({}, first), {}, { content: withBreakBefore(first.content, "page") }), ...others] });
		});
		const tableAlign = (_ref6 = (_sideOf2 = sideOf(style)) !== null && _sideOf2 !== void 0 ? _sideOf2 : isInTableFigure(element) ? sideOf(state.style) : void 0) !== null && _ref6 !== void 0 ? _ref6 : state.style.blockAlign;
		const indent = twips(indentsOf(state.flow, rightToLeft).start + points(style.margin[pageSides.left])) + listIndentOf(state.flow);
		const tableBorderOf = (side) => {
			const border = style.border[pageSides[side]];
			return border ? borderOf(border) : NO_BORDER;
		};
		const table = {
			type: "table",
			options: _objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2(_objectSpread2({}, style.width ? { width: widthOf(style.width) } : {}), tableAlign === "center" ? { alignment: docx.AlignmentType.CENTER } : tableAlign === pageSides.right ? { alignment: docx.AlignmentType.RIGHT } : {}), indent > 0 ? { indent: {
				size: indent,
				type: docx.WidthType.DXA
			} } : {}), borders ? { borders: {
				top: tableBorderOf("top"),
				right: tableBorderOf("right"),
				bottom: tableBorderOf("bottom"),
				left: tableBorderOf("left"),
				insideHorizontal: NO_BORDER,
				insideVertical: NO_BORDER
			} } : {}), style.tableLayout === "fixed" ? { layout: docx.TableLayoutType.FIXED } : {}), rightToLeft ? { visuallyRightToLeft: true } : {}), style.wordStyle ? { style: style.wordStyle } : {}), columnWidths ? { columnWidths } : {}),
			rows: rowsWithBreaks
		};
		return [...withBreaks({
			breakBefore: pageOr(style.breakBefore, breakBeforeRow(0)),
			breakAfter: startsPage ? "page" : pageOr(style.breakAfter, breakBeforeRow(rowStates.length))
		}, withMargins(style, ...isBelow ? [table, ...captionBlocks] : [...captionBlocks, table])), ...bookmarks];
	};
	/** Reads a cell's blocks, with its own bookmarks at their start, and then those that have no paragraph to go in */
	var readCell = (element, style, state, conversion, own) => {
		const { blocks, bookmarks } = withoutBookmarks(readBlock(element, style, state, conversion, { box: false }));
		const start = [...own, ...bookmarks];
		return start.length === 0 ? blocks : bookmarkedCell(blocks, start);
	};
	/**
	* A cell's blocks with bookmarks at their start: in the first paragraph, or in the first cell of a table that starts them.
	* They aren't in the paragraph that Word needs after that table, as LibreOffice shows it as an empty line if it has any.
	* A cell with nothing in it has them in the empty paragraph that Word needs there, which docx adds otherwise.
	*/
	var bookmarkedCell = (blocks, bookmarks) => {
		const index = blocks.findIndex((block) => block.type !== "block-break");
		const first = blocks[index];
		return first === void 0 ? [{
			type: "paragraph",
			format: {},
			content: bookmarks,
			isCellEnd: true
		}] : [
			...blocks.slice(0, index),
			bookmarkedBlock(first, bookmarks),
			...blocks.slice(index + 1)
		];
	};
	/** A paragraph with bookmarks at its start, or a table with them at the start of its first cell */
	var bookmarkedBlock = (block, bookmarks) => {
		if (block.type === "paragraph") return _objectSpread2(_objectSpread2({}, block), {}, { content: [...bookmarks, ...block.content] });
		const [row, ...rows] = block.rows;
		const [cell, ...cells] = row.cells;
		const marked = _objectSpread2(_objectSpread2({}, cell), {}, { content: bookmarkedCell(cell.content, bookmarks) });
		return _objectSpread2(_objectSpread2({}, block), {}, { rows: [_objectSpread2(_objectSpread2({}, row), {}, { cells: [marked, ...cells] }), ...rows] });
	};
	var BORDER_STYLES = [
		"inset",
		"groove",
		"outset",
		"ridge",
		"dotted",
		"dashed",
		"solid",
		"double"
	];
	/** The border that CSS draws where two meet: the wider, or if they are as wide, by their styles, or else the first */
	var widerBorder = (one, other) => {
		if (!one || !other) return one !== null && one !== void 0 ? one : other;
		return (other.width - one.width || BORDER_STYLES.indexOf(other.style) - BORDER_STYLES.indexOf(one.style)) > 0 ? other : one;
	};
	var NO_BORDER = {
		style: docx.BorderStyle.NONE,
		size: 0,
		color: "auto"
	};
	var isPercentage = (size) => size !== void 0 && "percent" in size;
	/** The widths that a table's `<col>`s give its columns */
	var columnSizesOf = (children, styleOf) => {
		return children.filter(({ name }) => name === "colgroup").flatMap((group) => {
			const groupState = styleOf(group);
			const inGroup = elementsOf(group).map((column) => ({
				column,
				style: styleOf(column, groupState).style
			}));
			return inGroup.length > 0 ? inGroup : [{
				column: group,
				style: groupState.style
			}];
		}).flatMap(({ column, style }) => {
			var _column$attribs$span;
			const span = Math.min(Math.max(Number.parseInt((_column$attribs$span = column.attribs.span) !== null && _column$attribs$span !== void 0 ? _column$attribs$span : "1", 10) || 1, 1), 1e3);
			return Array.from({ length: span }, () => style.width);
		});
	};
	/** The widths of a table's columns in twips, when its `<col>`s give every column a width that isn't a percentage */
	var columnWidthsOf = (sizes, width) => {
		const widths = sizes.flatMap((size) => size && "points" in size ? [twips(size.points)] : []);
		return widths.length === width ? widths : void 0;
	};
	/** The width of columns next to each other, when each has one and they are all percentages, or none is */
	var sumOf = (sizes) => sizes.reduce((sum, size) => sum && size && "percent" in sum && "percent" in size ? { percent: sum.percent + size.percent } : sum && size && "points" in sum && "points" in size ? { points: sum.points + size.points } : void 0);
	/**
	* Reads HTML into blocks.
	*
	* @param html - The HTML: a whole document, or some of its body
	* @param options - The options of the conversion
	*/
	var readHtml = (html, options) => {
		var _options$styleMap, _options$stylesheet, _options$maxImageWidt;
		const root = parseHtml(html).children.find((node) => isElement(node) && node.name === "html");
		const body = elementsOf(root).find((element) => element.name === "body");
		const inTemplate = (element) => {
			let { parent } = element;
			while (parent && parent.type === "tag" && parent.name !== "template") ({parent} = parent);
			return (parent === null || parent === void 0 ? void 0 : parent.type) === "tag";
		};
		const styleElements = descendantsOf(root).filter((element) => {
			var _element$attribs$medi;
			return element.name === "style" && isForPrint((_element$attribs$medi = element.attribs.media) !== null && _element$attribs$medi !== void 0 ? _element$attribs$medi : "") && !inTemplate(element);
		});
		const styleMap = Object.entries((_options$styleMap = options.styleMap) !== null && _options$styleMap !== void 0 ? _options$styleMap : {}).map(([selector, style]) => `${selector} { ${WORD_STYLE}: "${style.replace(/["\\]/g, "\\$&")}"; }`).join("\n");
		const cascade = createCascade(USER_AGENT_STYLE_SHEET, [
			...styleElements.map((element) => textOf(element)),
			withoutInvalidCharacters((_options$stylesheet = options.stylesheet) !== null && _options$stylesheet !== void 0 ? _options$stylesheet : ""),
			styleMap
		], presentationalHints);
		const warnings = /* @__PURE__ */ new Set();
		const notes = notesOf(body, options.notes === "endnotes" ? "endnote" : "footnote");
		const conversion = {
			options,
			warn: (warning) => {
				if (!warnings.has(warning.message)) {
					var _options$onWarning;
					warnings.add(warning.message);
					(_options$onWarning = options.onWarning) === null || _options$onWarning === void 0 || _options$onWarning.call(options, warning);
				}
			},
			cascade,
			bookmarks: bookmarksOf(body, /* @__PURE__ */ new Set([...notes.references.keys(), ...notes.hidden])),
			notes,
			wordLists: /* @__PURE__ */ new Map()
		};
		const pageWidth = (_options$maxImageWidt = options.maxImageWidth) !== null && _options$maxImageWidt !== void 0 ? _options$maxImageWidt : 601;
		const rootStyle = computeStyle(cascade(root, /* @__PURE__ */ new Map()), ROOT_STYLE, root.attribs.lang);
		const rootState = {
			style: rootStyle,
			format: {},
			inline: {},
			flow: {
				indentLeft: 0,
				indentRight: 0
			},
			room: roomIn(rootStyle, ROOT_STYLE, {
				boxWidth: pageWidth,
				pageWidth
			}),
			quotes: 0,
			depth: 0,
			wrappers: 0
		};
		const bodyStyle = computeStyle(cascade(body, rootState.style.customProperties), rootState.style, body.attribs.lang);
		if (bodyStyle.display === "none") return [];
		const state = stateIn(bodyStyle, rootState, {}, _objectSpread2(_objectSpread2({}, rootState.flow), {}, { wordStyle: bodyStyle.wordStyle }));
		return withoutBookmarks(withBookmark(body, toBlocks(readNodes(body.children, state, conversion), paragraphFormatOf(bodyStyle, state.flow, 0)), conversion)).blocks;
	};
	// src/html/html-to-content.ts
	var revisions = 1e6;
	var nextRevisionId = () => ++revisions;
	/**
	* Turns HTML into paragraphs and tables, to go in a document's sections, headers, footers, table cells and anywhere
	* else they go, among others, or to patch a template with.
	*
	* It reads what rich-text editors write, such as TinyMCE, CKEditor, Quill, TipTap and Lexical, and what Word and
	* Google Docs put on the clipboard, as a browser reads it: its `<style>` elements and `style` attributes, the styles
	* of the classes those editors write, and HTML's own meanings, such as `<b>`'s bold. Paragraphs, headings, lists and
	* links are in the Word document's own styles, such as Heading 1 and Hyperlink, with only what the HTML says, such as
	* a colour or a font size, written as direct formatting.
	*
	* It has headings, paragraphs and line breaks; bold, italic, underlined, struck through, superscript and subscript
	* text, its colours, backgrounds, fonts, sizes and spacing; alignment, indents, line spacing, borders and shading of
	* paragraphs; lists, numbered or not, in each other, with their numbers' styles and starts; tables, with merged cells,
	* header rows, widths, borders, backgrounds and alignment; images, with their sizes and alt text, floating or not;
	* links, within the document too; checkboxes; math, as Word's equations; page breaks; and tracked changes.
	*
	* Nothing is downloaded: images that aren't data URLs are given with the `images` option. HTML that isn't valid is
	* read as a browser reads it, and what the document can't have, such as a video, is left out, with a warning to
	* `onWarning`. It never throws for the HTML it is given.
	*
	* @param html - The HTML: some of a document's body, such as an editor's content, or a whole document
	* @param options - Options, such as the images and CSS of the HTML
	* @returns The paragraphs and tables
	*
	* @example
	* ```typescript
	* import { Document, Packer } from "docx";
	* import { htmlToContent } from "docx/html";
	*
	* const doc = new Document({
	*     sections: [{ children: htmlToContent("<h1>Report</h1><p>The <b>results</b> are in.</p>") }],
	* });
	* const buffer = await Packer.toBuffer(doc);
	* ```
	*/
	var htmlToContent = (html, options = {}) => writeBlocks(readHtml(html, options), nextRevisionId);
	/** The paragraphs of blocks, with those of tables' cells in order */
	var flatten = (blocks) => blocks.flatMap((block) => {
		if (block.type === "paragraph") return [block];
		return block.type === "table" ? block.rows.flatMap((row) => row.cells.flatMap((cell) => flatten(cell.content))) : [];
	});
	/**
	* Turns HTML into the content of a paragraph: runs of text, hyperlinks, images and the rest, such as for a paragraph
	* of a document's own, or to patch a paragraph of a template with.
	*
	* It reads HTML as `htmlToContent` does. Paragraphs in the HTML are lines of the paragraph, and the content of tables
	* and lists is kept, without the tables and lists, with a warning, as a paragraph can't have them.
	*
	* @param html - The HTML, such as `"<b>Due</b> on <i>Friday</i>"`
	* @param options - Options, such as the images and CSS of the HTML
	* @returns The paragraph's content
	*
	* @example
	* ```typescript
	* new Paragraph({ children: htmlToRuns("Total: <b>£120</b>") });
	* ```
	*/
	var htmlToRuns = (html, options = {}) => {
		const blocks = readHtml(html, options);
		if (blocks.some((block) => block.type === "table" || block.type === "paragraph" && block.item)) {
			var _options$onWarning;
			(_options$onWarning = options.onWarning) === null || _options$onWarning === void 0 || _options$onWarning.call(options, {
				code: "block-in-paragraph",
				message: "A paragraph can't have the HTML's tables and lists, so their content is kept without them"
			});
		}
		const paragraphs = flatten(blocks);
		const lastLine = paragraphs.map((paragraph) => paragraph.isCellEnd === true).lastIndexOf(false);
		const breakAfter = (line) => {
			var _last$format;
			const last = [...line].reverse().find((item) => item.type === "text");
			return {
				type: "break",
				format: (_last$format = last === null || last === void 0 ? void 0 : last.format) !== null && _last$format !== void 0 ? _last$format : {}
			};
		};
		return writeInline(withNotes(paragraphs.flatMap(({ content, isCellEnd }, index) => index === lastLine || isCellEnd ? content : [...content, breakAfter(content)]), nextRevisionId), nextRevisionId);
	};
	exports.htmlToContent = htmlToContent;
	exports.htmlToRuns = htmlToRuns;
	return exports;
})({}, docx, docxMath);
