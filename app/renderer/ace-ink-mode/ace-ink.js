const oop = ace.require("ace/lib/oop");
const TextMode = ace.require("ace/mode/text").Mode;
const Tokenizer = ace.require("ace/tokenizer").Tokenizer;
const TextHighlightRules = ace.require("ace/mode/text_highlight_rules").TextHighlightRules;
const BaseFoldMode = ace.require("ace/mode/folding/fold_mode").FoldMode;
var Range = ace.require("ace/range").Range;
var inkHighlightRules = function () {
    // regexp must not have capturing parentheses. Use (?:) instead.
    // regexps are ordered -> the first match is used
    this.$rules = {
        start: [{
                include: "#escapes"
            }, {
                include: "#comments"
            }, {
                regex: /^(\s*)(={2,})(\s*)((?:function)?)(\s*)(\w+)(\s*)(\([\w,\s->]*\))?(\s*)((?:={1,})?)/,
                token: [
                    "",
                    "flow.knot.declaration.punctuation",
                    "flow.knot.declaration",
                    "flow.knot.declaration.function",
                    "flow.knot.declaration",
                    "flow.knot.declaration.name",
                    "flow.knot.declaration",
                    "flow.knot.declaration.parameters",
                    "flow.knot.declaration",
                    "flow.knot.declaration.punctuation" // ====
                ]
            }, {
                regex: /^(\s*)(=)(\s*)(\w+)(\s*)(\([\w,\s->]*\))?/,
                token: [
                    "flow.stitch.declaration",
                    "flow.stitch.declaration.punctuation",
                    "flow.stitch.declaration",
                    "flow.stitch.declaration.name",
                    "flow.stitch.declaration",
                    "flow.stitch.declaration.parameters" // parameters
                ]
            }, {
                include: "#statements"
            }],
        "#TODO": [{
                regex: /^(\s*)(TODO\b)(.*)/,
                token: [
                    "todo",
                    "todo.TODO",
                    "todo" // user text
                ]
            }],
        "#choice": [{
                regex: /^(\s*)((?:[\*\+]\s?)+)(\s*)(?:(\(\s*)(\w+)(\s*\)))?/,
                token: [
                    "choice",
                    "choice.bullets",
                    "choice",
                    "choice.label",
                    "choice.label.name",
                    "choice.label" // )
                ],
                // Sub section within choice
                push: [{
                        token: "choice",
                        regex: /$/,
                        next: "pop"
                    }, {
                        token: "choice.weaveBracket",
                        regex: /\s*\[\s*/,
                        push: [{
                                token: "choice.weaveBracket",
                                regex: /\s*\]\s*/,
                                next: "start"
                            }, {
                                include: "#inlineContent"
                            }, {
                                defaultToken: "choice.weaveInsideBrackets"
                            }]
                    }, {
                        include: "#choice"
                    }, {
                        include: "#gather"
                    }, {
                        include: "#mixedContent"
                    }, {
                        include: "#comments"
                    }, {
                        defaultToken: "choice"
                    }]
            }],
        "#escapes": [{
                token: "escape",
                regex: /\\[\[\]()\\~{}\/#*+-]/ // backslash escape sequences (e.g. \\ or \[ or \] or \~ or \#)
            }],
        "#comments": [{
                token: "punctuation.definition.comment.json",
                regex: /\/\*\*/,
                push: [{
                        token: "punctuation.definition.comment.json",
                        regex: /\*\//,
                        next: "pop"
                    }, {
                        defaultToken: "comment.block.documentation.json"
                    }]
            }, {
                token: "punctuation.definition.comment.json",
                regex: /\/\*/,
                push: [{
                        token: "punctuation.definition.comment.json",
                        regex: /\*\//,
                        next: "pop"
                    }, {
                        defaultToken: "comment.block.json"
                    }]
            }, {
                token: [
                    "punctuation.definition.comment.json",
                    "comment.line.double-slash.js"
                ],
                regex: /(\/\/)(.*$)/ // // comment
            }],
        // Try different types of divert in sequence, since it's a bit complicated
        // to try to do it in one expression!
        // It's partly complicated because we need to parse it fairly accurately in
        // order to find the divert targets for hyperlinking.
        "#divert": [{
                // -> DONE|END
                regex: /(->|<-)(\s*)(DONE|END)(\s*)/,
                token: [
                    "divert.operator",
                    "divert",
                    "divert.to-special",
                    "divert" // whitespace
                ]
            }, {
                // Tunnel onwards
                regex: /(->->)(\s*)(\w[\w\.\s]*)/,
                token: [
                    "divert.to-tunnel",
                    "divert",
                    "divert.target" // target.name
                ]
            }, {
                // Divert with parameters: -> knot (param, -> param2)
                regex: /(->|<-)(\s*)(\w[\w\.\s]*?)(\s*)(\()/,
                token: [
                    "divert.operator",
                    "divert",
                    "divert.target",
                    "divert",
                    "divert.operator", // (
                ],
                push: [{
                        // Divert target, as parameter to the current divert
                        regex: /(->)(\s*)(\w[\w\.\s]*?)(\s*)(?![\w\.])/,
                        token: [
                            "divert.parameter.operator",
                            "divert.parameter",
                            "divert.target",
                            "divert.parameter" // whitespace
                        ]
                    }, {
                        // Explicitly parse function calls so that the close bracket
                        // doesn't accidentally get parsed as the end of the parameters
                        include: "#functionCallInDivertParameter"
                    }, {
                        regex: /\)/,
                        token: "divert.parameter.operator",
                        next: "pop"
                    }, {
                        defaultToken: "divert.parameter"
                    }]
            }, {
                // Vanilla divert
                regex: /(->|<-)(\s*)(\w[\w\.\s]*?)(\s*)(?![\w\.])/,
                token: [
                    "divert.operator",
                    "divert",
                    "divert.target",
                    "divert" // whitespace
                ]
            }, {
                // Divert to gather/choice point, or end of tunnel divert
                regex: /->/,
                token: "divert.operator"
            }],
        // Used to parse function calls within divert parameters so that
        // the closing bracket doesn't accidentally cause the rule to end early. 
        // Having it as a separate rule also allows it to be recursive.
        "#functionCallInDivertParameter": [{
                regex: /\w+\s*\(/,
                token: "divert.parameter",
                push: [{
                        "include": "#functionCallInDivertParameter"
                    }, {
                        regex: /\)/,
                        token: "divert.parameter",
                        next: "pop"
                    }, {
                        defaultToken: "divert.parameter"
                    }]
            }],
        "#gather": [{
                regex: /^(\s*)((?:-(?!>)\s*)+)/,
                token: [
                    "gather",
                    "gather.bullets", // - - 
                ],
                push: [{
                        regex: /$/,
                        token: "gather",
                        next: "pop"
                    }, {
                        include: "#escapes"
                    }, {
                        include: "#gather"
                    }, {
                        include: "#comments"
                    }, {
                        include: "#logicLineInsert"
                    }, {
                        regex: /(\(\s*)(\w+)(\s*\)\s*)/,
                        token: [
                            "gather.label",
                            "gather.label.name",
                            "gather.label" // )
                        ],
                    }, {
                        include: "#choice"
                    }, {
                        include: "#mixedContent"
                    }, {
                        defaultToken: "gather.innerContent"
                    }]
            }],
        "#globalVAR": [{
                regex: /^(\s*)(VAR|CONST)\b/,
                token: [
                    "var-decl",
                    "var-decl.keyword"
                ],
                push: [{
                        regex: /(\s*)(\w+)(\s*)/,
                        token: [
                            "var-decl",
                            "var-decl.name",
                            "var-decl" // whitespace
                        ]
                    },
                    // The rest of the assignment line
                    {
                        regex: /$/,
                        token: "var-decl",
                        next: "pop"
                    }, {
                        include: "#comments"
                    }, {
                        defaultToken: "var-decl"
                    }]
            }],
        "#listDef": [{
                regex: /^(\s*)(LIST)\b/,
                token: [
                    "list-decl",
                    "list-decl.keyword"
                ],
                push: [{
                        regex: /(\s*)(\w+)(\s*)/,
                        token: [
                            "list-decl",
                            "list-decl.name",
                            "list-decl" // whitespace
                        ]
                    },
                    // The rest of the assignment line
                    {
                        regex: /$/,
                        token: "list-decl",
                        next: "pop"
                    }, {
                        include: "#comments"
                    }, {
                        defaultToken: "list-decl"
                    }]
            }],
        "#INCLUDE": [{
                regex: /(\s*)(INCLUDE\b)/,
                token: [
                    "include",
                    "include.keyword"
                ],
                push: [{
                        regex: /(\s*)([^\r\n]+)/,
                        token: [
                            "include",
                            "include.filepath"
                        ]
                    },
                    // The rest of the assignment line
                    {
                        regex: /$/,
                        token: "include",
                        next: "pop"
                    }, {
                        defaultToken: "include"
                    }]
            }],
        "#EXTERNAL": [{
                regex: /(\s*)(EXTERNAL\b)/,
                token: [
                    "external",
                    "external.keyword"
                ],
                // The rest of the external line until a newline
                push: [{
                        regex: /(\s*)(\w+)(\([\w,\s->]*\))?/,
                        token: [
                            "external",
                            "external.declaration.name",
                            "external.declaration.parameters" //function parameters
                        ]
                    },
                    {
                        regex: /$/,
                        token: "external",
                        next: "pop"
                    }, {
                        defaultToken: "external"
                    }]
            }],
        "#inlineConditional": [{
                regex: /(\{)([^:\|\}]+:)/,
                token: [
                    "logic.punctuation",
                    "logic.inline.conditional.condition"
                ],
                push: [{
                        token: "logic.inline.conditional.punctuation",
                        regex: /\}/,
                        next: "pop"
                    }, {
                        token: "logic.inline.conditional.punctuation",
                        regex: /\|/
                    }, {
                        include: "#mixedContent"
                    }, {
                        defaultToken: "logic.inline.innerContent"
                    }]
            }],
        "#inlineSequence": [{
                regex: /(\{)(\s*)((?:~|&|!|\$)?)(?=[^\|\}]*\|)/,
                token: [
                    "logic.punctuation",
                    "logic.sequence",
                    "logic.sequence.operator" // sequence type char (~&!$)
                ],
                push: [{
                        token: "logic.punctuation",
                        regex: /\}/,
                        next: "pop"
                    }, {
                        token: "logic.sequence.punctuation",
                        regex: /\|(?!\|)/
                    }, {
                        include: "#mixedContent"
                    }, {
                        defaultToken: "logic.sequence.innerContent"
                    }]
            }],
        "#inlineLogic": [{
                token: "logic.punctuation",
                regex: /\{/,
                push: [{
                        token: "logic.punctuation",
                        regex: /\}/,
                        next: "pop"
                    }, {
                        defaultToken: "logic.inline"
                    }]
            }],
        "#multiLineLogic": [{
                regex: /^(\s*)(\{)(?:([^}:]+)(:))?(?=[^}]*$)/,
                token: [
                    "logic",
                    "logic.punctuation",
                    "logic.conditional.multiline.condition",
                    "logic.conditional.multiline.condition.punctuation" // :
                ],
                push: [{
                        token: "logic.punctuation",
                        regex: /\}/,
                        next: "pop"
                    }, {
                        regex: /^\s*else\s*\:/,
                        token: "conditional.multiline.else" // else :
                    }, {
                        regex: /^(\s*)(-)(?!>)((?:\s?[^:\{}]+):)?/,
                        token: [
                            "logic.multiline.branch",
                            "logic.multiline.branch.operator",
                            "logic.multiline.branch.condition" // 
                        ]
                    }, {
                        include: "#statements"
                    }, {
                        defaultToken: "logic.multiline.innerContent"
                    }]
            }],
        "#logicLine": [{
                token: "logic.tilda",
                regex: /^\s*~\s*/,
                push: [{
                        token: "logic.tilda",
                        regex: /$/,
                        next: "pop"
                    }, {
                        include: "#escapes"
                    }, {
                        include: "#comments"
                    }, {
                        defaultToken: "logic.tilda"
                    }]
            }],
        "#logicLineInsert": [{
                token: "logic.tilda",
                regex: /\s*~\s*/,
                push: [{
                        token: "logic.tilda",
                        regex: /$/,
                        next: "pop"
                    }, {
                        include: "#escapes"
                    }, {
                        include: "#comments"
                    }, {
                        defaultToken: "logic.tilda"
                    }]
            }],
        "#tags": [{
                // e.g. #tag should be highlighted
                token: "tag",
                // End of tag condition: Note that it's very hard to get
                // this exactly right because because you can do both:
                //
                //   1. # {blue|red|green} {one|two}      
                //   2. {red #red|blue #blue|green #green} 
                //
                // So we can't have "{" or "}" signify the end of a tag
                // since that would break the most common case (1), but
                // the compromise is that it breaks the less usual case (2).
                // (Maybe there's a way to handle this with Ace's push/pop
                //  state/stack based system? I never fully understood how
                //  it works!)
                //
                // Right now we simply assume that tags are always at the
                // of a line unless they're in a choice, in which case we
                // stop parsing the tag at "[" or "]".
                regex: /#[^\[\]$]+/
            }],
        "#inlineContent": [{
                include: "#inlineConditional"
            }, {
                include: "#inlineSequence"
            }, {
                include: "#inlineLogic"
            }],
        "#mixedContent": [{
                include: "#inlineContent"
            }, {
                include: "#divert"
            }, {
                include: "#tags"
            }, {
                token: "glue",
                regex: /<>/
            }],
        "#statements": [{
                include: "#comments"
            }, {
                include: "#escapes"
            }, {
                include: "#TODO"
            }, {
                include: "#globalVAR"
            }, {
                include: "#listDef"
            }, {
                include: "#EXTERNAL"
            }, {
                include: "#INCLUDE"
            }, {
                include: "#choice"
            }, {
                include: "#gather"
            }, {
                include: "#multiLineLogic"
            }, {
                include: "#endOfSection"
            }, {
                include: "#logicLine"
            }, {
                include: "#mixedContent"
            }, {
                include: "#customInstruction"
            }],
        // This will be added when overriden in project settings
        // "#customInstruction": [{
        // }],
    };
    this.normalizeRules();
};
inkHighlightRules.metaData = {
    fileTypes: ["ink", "ink2"],
    name: "ink",
    scopeName: "source.ink"
};
oop.inherits(inkHighlightRules, TextHighlightRules);
// Set up the folding rules for ink
var inkFoldingRules = function () { };
oop.inherits(inkFoldingRules, BaseFoldMode);
(function () {
    // Use a regular expression to say which line starts a fold.   
    this.foldingStartMarker = /^(\s*)(=)(?<knot>={1,})?(\s*)((?:function)?)(\s*)(\w+)(\s*)(\([\w,\s->]*\))?(\s*)((?:={1,})?)/;
    // Get the range of text that will be included in the fold. 
    // Note - properties of Range : {start : {row, column}, end : {row, column}}
    // Different then the ones provided in Ace documentation
    this.getFoldWidgetRange = function (session, foldStyle, row) {
        var line = session.getLine(row);
        var matchResult = line.match(this.foldingStartMarker);
        // Check to see if the we're folding a knot or a stitch is a knot or a stitch. 
        if (matchResult.groups.knot) {
            return this.getKnotFoldRange(session, foldStyle, row, line);
        }
        else {
            return this.getStitchFoldRange(session, foldStyle, row, line);
        }
    };
    this.getKnotFoldRange = function (session, foldStyle, row, line) {
        // Collect all text into the fold until you get to a knot
        var endLineRegex = /^(\s*)(={2,})(\s*)((?:function)?)(\s*)(\w+)(\s*)(\([\w,\s->]*\))?(\s*)((?:={1,})?)/;
        return this.getRangeFromStartToRegex(session, foldStyle, row, line, endLineRegex);
    };
    this.getStitchFoldRange = function (session, foldStyle, row, line) {
        // Collect all text into the fold until you get to a knot or a stitch
        var endLineRegex = /^(\s*)(={1,})(\s*)((?:function)?)(\s*)(\w+)(\s*)(\([\w,\s->]*\))?(\s*)((?:={1,})?)/;
        return this.getRangeFromStartToRegex(session, foldStyle, row, line, endLineRegex);
    };
    this.getRangeFromStartToRegex = function (session, foldStyle, row, line, regex) {
        // Start from the end of the first line, then check every line until the RegEx is found, 
        // or until you get to the end of the text editor. 
        var startRow = row;
        var startCol = line.length;
        var endRow = row;
        var maxRow = session.getLength();
        while (endRow < maxRow) {
            endRow++;
            var regexLine = session.getLine(endRow).match(regex);
            if (regexLine) {
                break;
            }
        }
        // Make sure we don't include the RegEx line in the fold. 
        if (startRow != endRow) {
            endRow -= 1;
        }
        var endCol = session.getLine(row).length;
        var range = new Range(startRow, startCol, endRow, endCol);
        range = this.removeWhitespaceFromRange(session, range);
        return range;
    };
    this.removeWhitespaceFromRange = function (session, range) {
        // Remove empty lines from the range of text. 
        var endRow = range.end.row;
        while (session.getLine(endRow) === "") {
            endRow -= 1;
        }
        range.end.row = endRow;
        range.end.column = session.getLine(endRow).length;
        return range;
    };
}).call(inkFoldingRules.prototype);
// Provide Ink Keywords for Auto-Completer
const keywords = [
    "CONST",
    "CHOICE_COUNT",
    "DONE",
    "END",
    "INCLUDE",
    "LIST",
    "LIST_ALL",
    "LIST_COUNT",
    "LIST_INVERT",
    "LIST_MAX",
    "LIST_MIN",
    "LIST_RANGE",
    "LIST_VALUE",
    "LIST_RANDOM",
    "TODO",
    "TURNS_SINCE",
    "VAR",
];
var InkMode = function (instructionPrefix) {
    // With instruction prefix
    if (instructionPrefix) {
        var extendedRules = function () {
            this.$rules = new inkHighlightRules().getRules();
            var regex = new RegExp("(\\s*)(" + instructionPrefix + ")(.*)");
            this.$rules["#customInstruction"] = [{
                    regex: regex,
                    token: [
                        "customInstruction",
                        "customInstruction.punctuation",
                        "customInstruction" // user content
                    ]
                }];
            this.normalizeRules();
        };
        extendedRules.metaData = inkHighlightRules.metaData;
        oop.inherits(extendedRules, TextHighlightRules);
        this.HighlightRules = extendedRules;
    }
    // Standard rules, no instruction prefix
    else {
        this.HighlightRules = inkHighlightRules;
    }
    this.foldingRules = new inkFoldingRules();
};
oop.inherits(InkMode, TextMode);
(function () {
    // configure comment start/end characters
    this.lineCommentStart = "//";
    this.blockComment = { start: "/*", end: "*/" };
    this.$id = "ace/mode/ink";
    this.getCompletions = function (state, session, pos, prefix) {
        return keywords.map((keyword) => ({
            caption: keyword,
            value: keyword,
            meta: "Ink Keyword",
        }));
    };
}).call(InkMode.prototype);
export { InkMode };
