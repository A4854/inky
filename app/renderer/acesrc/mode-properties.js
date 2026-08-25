import oop from "../lib/oop";
import textHighlightRules from "./text_highlight_rules";
import text from "./text";
import propertiesHighlightRules from "./properties_highlight_rules";
define("ace/mode/properties_highlight_rules", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text_highlight_rules"], function (require, exports, module) {
    "use strict";
    var TextHighlightRules = textHighlightRules.TextHighlightRules;
    var PropertiesHighlightRules = function () {
        var escapeRe = /\\u[0-9a-fA-F]{4}|\\/;
        this.$rules = {
            "start": [
                {
                    token: "comment",
                    regex: /[!#].*$/
                }, {
                    token: "keyword",
                    regex: /[=:]$/
                }, {
                    token: "keyword",
                    regex: /[=:]/,
                    next: "value"
                }, {
                    token: "constant.language.escape",
                    regex: escapeRe
                }, {
                    defaultToken: "variable"
                }
            ],
            "value": [
                {
                    regex: /\\$/,
                    token: "string",
                    next: "value"
                }, {
                    regex: /$/,
                    token: "string",
                    next: "start"
                }, {
                    token: "constant.language.escape",
                    regex: escapeRe
                }, {
                    defaultToken: "string"
                }
            ]
        };
    };
    oop.inherits(PropertiesHighlightRules, TextHighlightRules);
});
define("ace/mode/properties", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/properties_highlight_rules"], function (require, exports, module) {
    "use strict";
    var oop = oop;
    var TextMode = text.Mode;
    var PropertiesHighlightRules = propertiesHighlightRules.PropertiesHighlightRules;
    var Mode = function () {
        this.HighlightRules = PropertiesHighlightRules;
        this.$behaviour = this.$defaultBehaviour;
    };
    oop.inherits(Mode, TextMode);
    (function () {
        this.$id = "ace/mode/properties";
    }).call(Mode.prototype);
});
export { PropertiesHighlightRules };
export { Mode };
