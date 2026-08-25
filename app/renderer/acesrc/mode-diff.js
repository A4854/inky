import oop from "../lib/oop";
import textHighlightRules from "./text_highlight_rules";
import oop from "../../lib/oop";
import foldMode from "./fold_mode";
import range from "../../range";
import text from "./text";
import diffHighlightRules from "./diff_highlight_rules";
import diff from "./folding/diff";
define("ace/mode/diff_highlight_rules", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text_highlight_rules"], function (require, exports, module) {
    "use strict";
    var TextHighlightRules = textHighlightRules.TextHighlightRules;
    var DiffHighlightRules = function () {
        this.$rules = {
            "start": [{
                    regex: "^(?:\\*{15}|={67}|-{3}|\\+{3})$",
                    token: "punctuation.definition.separator.diff",
                    "name": "keyword"
                }, {
                    regex: "^(@@)(\\s*.+?\\s*)(@@)(.*)$",
                    token: [
                        "constant",
                        "constant.numeric",
                        "constant",
                        "comment.doc.tag"
                    ]
                }, {
                    regex: "^(\\d+)([,\\d]+)(a|d|c)(\\d+)([,\\d]+)(.*)$",
                    token: [
                        "constant.numeric",
                        "punctuation.definition.range.diff",
                        "constant.function",
                        "constant.numeric",
                        "punctuation.definition.range.diff",
                        "invalid"
                    ],
                    "name": "meta."
                }, {
                    regex: "^(\\-{3}|\\+{3}|\\*{3})( .+)$",
                    token: [
                        "constant.numeric",
                        "meta.tag"
                    ]
                }, {
                    regex: "^([!+>])(.*?)(\\s*)$",
                    token: [
                        "support.constant",
                        "text",
                        "invalid"
                    ]
                }, {
                    regex: "^([<\\-])(.*?)(\\s*)$",
                    token: [
                        "support.function",
                        "string",
                        "invalid"
                    ]
                }, {
                    regex: "^(diff)(\\s+--\\w+)?(.+?)( .+)?$",
                    token: ["variable", "variable", "keyword", "variable"]
                }, {
                    regex: "^Index.+$",
                    token: "variable"
                }, {
                    regex: "^\\s+$",
                    token: "text"
                }, {
                    regex: "\\s*$",
                    token: "invalid"
                }, {
                    defaultToken: "invisible",
                    caseInsensitive: true
                }
            ]
        };
    };
    oop.inherits(DiffHighlightRules, TextHighlightRules);
});
define("ace/mode/folding/diff", ["require", "exports", "module", "ace/lib/oop", "ace/mode/folding/fold_mode", "ace/range"], function (require, exports, module) {
    "use strict";
    var BaseFoldMode = foldMode.FoldMode;
    var Range = range.Range;
    var FoldMode = function (levels, flag) {
        this.regExpList = levels;
        this.flag = flag;
        this.foldingStartMarker = RegExp("^(" + levels.join("|") + ")", this.flag);
    };
    oop.inherits(FoldMode, BaseFoldMode);
    (function () {
        this.getFoldWidgetRange = function (session, foldStyle, row) {
            var line = session.getLine(row);
            var start = { row: row, column: line.length };
            var regList = this.regExpList;
            for (var i = 1; i <= regList.length; i++) {
                var re = RegExp("^(" + regList.slice(0, i).join("|") + ")", this.flag);
                if (re.test(line))
                    break;
            }
            for (var l = session.getLength(); ++row < l;) {
                line = session.getLine(row);
                if (re.test(line))
                    break;
            }
            if (row == start.row + 1)
                return;
            return Range.fromPoints(start, { row: row - 1, column: line.length });
        };
    }).call(FoldMode.prototype);
});
define("ace/mode/diff", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/diff_highlight_rules", "ace/mode/folding/diff"], function (require, exports, module) {
    "use strict";
    var oop = oop;
    var TextMode = text.Mode;
    var HighlightRules = diffHighlightRules.DiffHighlightRules;
    var FoldMode = diff.FoldMode;
    var Mode = function () {
        this.HighlightRules = HighlightRules;
        this.foldingRules = new FoldMode(["diff", "index", "\\+{3}", "@@|\\*{5}"], "i");
    };
    oop.inherits(Mode, TextMode);
    (function () {
        this.$id = "ace/mode/diff";
    }).call(Mode.prototype);
});
export { DiffHighlightRules };
export { FoldMode };
export { Mode };
