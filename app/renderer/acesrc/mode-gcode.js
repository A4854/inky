import oop from "../lib/oop";
import textHighlightRules from "./text_highlight_rules";
import text from "./text";
import gcodeHighlightRules from "./gcode_highlight_rules";
import range from "../range";
define("ace/mode/gcode_highlight_rules", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text_highlight_rules"], function (require, exports, module) {
    "use strict";
    var TextHighlightRules = textHighlightRules.TextHighlightRules;
    var GcodeHighlightRules = function () {
        var keywords = ("IF|DO|WHILE|ENDWHILE|CALL|ENDIF|SUB|ENDSUB|GOTO|REPEAT|ENDREPEAT|CALL");
        var builtinConstants = ("PI");
        var builtinFunctions = ("ATAN|ABS|ACOS|ASIN|SIN|COS|EXP|FIX|FUP|ROUND|LN|TAN");
        var keywordMapper = this.createKeywordMapper({
            "support.function": builtinFunctions,
            "keyword": keywords,
            "constant.language": builtinConstants
        }, "identifier", true);
        this.$rules = {
            "start": [{
                    token: "comment",
                    regex: "\\(.*\\)"
                }, {
                    token: "comment",
                    regex: "([N])([0-9]+)"
                }, {
                    token: "string",
                    regex: "([G])([0-9]+\\.?[0-9]?)"
                }, {
                    token: "string",
                    regex: "([M])([0-9]+\\.?[0-9]?)"
                }, {
                    token: "constant.numeric",
                    regex: "([-+]?([0-9]*\\.?[0-9]+\\.?))|(\\b0[xX][a-fA-F0-9]+|(\\b\\d+(\\.\\d*)?|\\.\\d+)([eE][-+]?\\d+)?)"
                }, {
                    token: keywordMapper,
                    regex: "[A-Z]"
                }, {
                    token: "keyword.operator",
                    regex: "EQ|LT|GT|NE|GE|LE|OR|XOR"
                }, {
                    token: "paren.lparen",
                    regex: "[\\[]"
                }, {
                    token: "paren.rparen",
                    regex: "[\\]]"
                }, {
                    token: "text",
                    regex: "\\s+"
                }]
        };
    };
    oop.inherits(GcodeHighlightRules, TextHighlightRules);
});
define("ace/mode/gcode", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/gcode_highlight_rules", "ace/range"], function (require, exports, module) {
    "use strict";
    var oop = oop;
    var TextMode = text.Mode;
    var GcodeHighlightRules = gcodeHighlightRules.GcodeHighlightRules;
    var Range = range.Range;
    var Mode = function () {
        this.HighlightRules = GcodeHighlightRules;
        this.$behaviour = this.$defaultBehaviour;
    };
    oop.inherits(Mode, TextMode);
    (function () {
        this.$id = "ace/mode/gcode";
    }).call(Mode.prototype);
});
export { GcodeHighlightRules };
export { Mode };
