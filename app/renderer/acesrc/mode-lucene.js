import oop from "../lib/oop";
import lang from "../lib/lang";
import textHighlightRules from "./text_highlight_rules";
import text from "./text";
import luceneHighlightRules from "./lucene_highlight_rules";
define("ace/mode/lucene_highlight_rules", ["require", "exports", "module", "ace/lib/oop", "ace/lib/lang", "ace/mode/text_highlight_rules"], function (require, exports, module) {
    "use strict";
    var TextHighlightRules = textHighlightRules.TextHighlightRules;
    var LuceneHighlightRules = function () {
        this.$rules = {
            "start": [
                {
                    token: "constant.character.negation",
                    regex: "[\\-]"
                }, {
                    token: "constant.character.interro",
                    regex: "[\\?]"
                }, {
                    token: "constant.character.asterisk",
                    regex: "[\\*]"
                }, {
                    token: 'constant.character.proximity',
                    regex: '~[0-9]+\\b'
                }, {
                    token: 'keyword.operator',
                    regex: '(?:AND|OR|NOT)\\b'
                }, {
                    token: "paren.lparen",
                    regex: "[\\(]"
                }, {
                    token: "paren.rparen",
                    regex: "[\\)]"
                }, {
                    token: "keyword",
                    regex: "[\\S]+:"
                }, {
                    token: "string",
                    regex: '".*?"'
                }, {
                    token: "text",
                    regex: "\\s+"
                }
            ]
        };
    };
    oop.inherits(LuceneHighlightRules, TextHighlightRules);
});
define("ace/mode/lucene", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/lucene_highlight_rules"], function (require, exports, module) {
    'use strict';
    var oop = oop;
    var TextMode = text.Mode;
    var LuceneHighlightRules = luceneHighlightRules.LuceneHighlightRules;
    var Mode = function () {
        this.HighlightRules = LuceneHighlightRules;
        this.$behaviour = this.$defaultBehaviour;
    };
    oop.inherits(Mode, TextMode);
    (function () {
        this.$id = "ace/mode/lucene";
    }).call(Mode.prototype);
});
export { LuceneHighlightRules };
export { Mode };
